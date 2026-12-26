import { queryOptions, useQuery, type DefaultError, type FetchQueryOptions, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError } from "@/shared/api/ApiError";
import { homeQueryKey, notificationsQueryKey } from "@/shared/api/queryKeys";
import { useCursorList } from "@/shared/hooks/useCursorList";
import { formFoldersQueryRoot } from "../api/folders";
import { formsDefinitionsQueryRoot } from "../api/forms";
import { fetchFormRecord, formRecordDetailQueryKey, formRecordsByFormQueryRoot, type FormRecordScope } from "../api/records";
import type { FormApprovalDetail, PagedFormRecordHistory } from "../api/types";
import {
  fetchFormApproval, fetchFormRecordHistory, fetchFormRecordWorkflow, formApprovalQueryKey, formApprovalsQueryRoot, formRecordWorkflowQueryKey,
} from "../api/workflow";

/**
 * Decidir, corregir o anular cambia los números de la lista, de Inicio («Para resolver») y de la campana. También el menú de carpetas: a
 * quien solo aprueba le muestra las que tienen algo que le toca decidir.
 */
export function refreshRecordWorkflow(client: QueryClient, formId: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: formApprovalsQueryRoot }),
    client.invalidateQueries({ queryKey: formsDefinitionsQueryRoot }),
    client.invalidateQueries({ queryKey: formFoldersQueryRoot }),
    client.invalidateQueries({ queryKey: formRecordsByFormQueryRoot(formId) }),
    client.invalidateQueries({ queryKey: homeQueryKey }),
    client.invalidateQueries({ queryKey: notificationsQueryKey }),
  ]);
}

const historyPage = { page: 1, pageSize: 10 } as const;

/** Las correcciones de una respuesta, de la última a la primera. */
export const formRecordHistoryOptions = (formId: string, recordId: string, scope: FormRecordScope) => queryOptions({
  queryKey: [...formRecordsByFormQueryRoot(formId, scope), "history", recordId, historyPage],
  queryFn: ({ signal }) => fetchFormRecordHistory(formId, recordId, historyPage, signal, scope),
  meta: { silent: true },
});

/** La corrección vigente según el historial o, si no lo dice, la que reemplazó a la respuesta. */
export function currentRevision<T extends string | null | undefined>(history: PagedFormRecordHistory | undefined, supersededBy: T): string | T {
  return history?.items.find(({ superseded }) => !superseded)?.id ?? supersededBy;
}

/**
 * Lee ahora mismo. Sin conexión falla enseguida: en pausa, quien espera quedaría con el diálogo trabado hasta que vuelva,
 * también si ya había una lectura en pausa.
 */
async function readNow<T, K extends QueryKey>(client: QueryClient, options: FetchQueryOptions<T, DefaultError, T, K>): Promise<T> {
  await client.cancelQueries({ queryKey: options.queryKey, exact: true });
  return client.fetchQuery({ ...options, staleTime: 0, networkMode: "always" });
}

/** Vuelve a leer una respuesta y dice cuál está vigente: ella misma o la corrección que la reemplazó. */
export async function readCurrentRecordId(client: QueryClient, formId: string, recordId: string, scope: FormRecordScope): Promise<string> {
  const { supersededBy } = await readNow(client, {
    queryKey: formRecordDetailQueryKey(formId, recordId, scope),
    queryFn: ({ signal }) => fetchFormRecord(formId, recordId, signal, scope),
    meta: { silent: true },
  });
  if (!supersededBy) return recordId;
  // Sin el historial, la que la reemplazó también dice si hay otra posterior.
  const history = await readNow(client, formRecordHistoryOptions(formId, recordId, scope)).catch(() => undefined);
  return currentRevision(history, supersededBy);
}

/**
 * Un envío sin respuesta (decidir, corregir o anular) pudo haberse guardado: lo que se relee después puede ser de esta misma
 * persona, y repetirlo con la misma clave lo dice.
 */
export function unansweredSend(error: ApiError | null): boolean {
  return error !== null && (error.isNetworkError || error.status >= 500 || error.code === "Request.InProgress");
}

/** Un 401, un 403 o un 404 retira lo leído. Otra falla al releer (la red, un 5xx, un 429) lo deja a la vista. */
export function retiresReading(error: unknown): boolean {
  return error instanceof ApiError && [401, 403, 404].includes(error.status);
}

/**
 * Una tarea de la cola ya autorizó la acción. Fuera de la cola decide sólo el `canDecide` del circuito.
 * Con la confirmación abierta (`setDeciding`), la tarea que se decide sigue aunque una relectura la retire: no se lleva el
 * motivo escrito, y qué pasó lo dice la respuesta al confirmar.
 */
export function useRecordWorkflow(formId: string, recordId: string, canRead: boolean, queued?: FormApprovalDetail | null) {
  const query = useCursorList(formRecordWorkflowQueryKey(formId, recordId), async (after, signal) => {
    const workflow = await fetchFormRecordWorkflow(formId, recordId, after === null ? undefined : { deliveryAfter: after }, signal);
    const history = workflow.deliveryHistory;
    return { workflow, items: history?.items ?? [], nextCursor: history?.nextCursor, hasMore: history?.hasMore ?? false };
  }, { enabled: canRead && Boolean(formId && recordId), retainPreviousData: false, meta: { silent: true, blocksView: true } });
  const [attempt, setDeciding] = useState<FormApprovalDetail | null>(null);
  const ofThisRecord = (item: FormApprovalDetail | null | undefined) => item?.recordId.toLowerCase() === recordId.toLowerCase() ? item : undefined;
  // Al pasar a otra respuesta, lo que se estaba decidiendo era de la anterior.
  const deciding = ofThisRecord(attempt) ?? null;
  const workflow = canRead && !retiresReading(query.error) ? query.data?.pages[0]?.workflow : undefined;
  const approval = workflow?.approval;
  const taskId = approval?.canDecide && approval.state === "Open" ? approval.taskId : null;
  const taskQuery = useQuery({
    queryKey: formApprovalQueryKey(formId, taskId ?? ""),
    queryFn: ({ signal }) => fetchFormApproval(formId, taskId ?? "", signal),
    enabled: queued === undefined && Boolean(taskId), meta: { silent: true },
  });
  const candidate = queued === undefined ? (taskId && !retiresReading(taskQuery.error) ? taskQuery.data : undefined)
    : (!approval || approval.canDecide && approval.state === "Open") ? queued : undefined;
  const task = deciding ?? ofThisRecord(candidate);
  const forbidden = canRead && query.error instanceof ApiError && query.error.status === 403;
  const deliveryHistory = workflow ? {
    items: query.items, hasMore: query.hasNextPage, isLoading: query.isFetching,
    error: query.isFetchNextPageError ? query.error : null,
    loadMore: () => { if (!query.isFetching && query.hasNextPage) void query.fetchNextPage(); },
  } : undefined;
  return { workflow, task, deciding, setDeciding, forbidden, deliveryHistory };
}

export type RecordDeliveryHistory = NonNullable<ReturnType<typeof useRecordWorkflow>["deliveryHistory"]>;
