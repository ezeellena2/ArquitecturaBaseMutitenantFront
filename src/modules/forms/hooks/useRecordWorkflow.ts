import { useQuery, type QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/shared/api/ApiError";
import { homeQueryKey, notificationsQueryKey } from "@/shared/api/queryKeys";
import { useCursorList } from "@/shared/hooks/useCursorList";
import { formsDefinitionsQueryRoot } from "../api/forms";
import { formRecordsByFormQueryRoot } from "../api/records";
import type { FormApprovalDetail } from "../api/types";
import { fetchFormApproval, fetchFormRecordWorkflow, formApprovalQueryKey, formApprovalsQueryRoot, formRecordWorkflowQueryKey } from "../api/workflow";

/** Decidir, corregir o anular cambia los números de la lista, de Inicio («Para resolver») y de la campana. */
export function refreshRecordWorkflow(client: QueryClient, formId: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: formApprovalsQueryRoot }),
    client.invalidateQueries({ queryKey: formsDefinitionsQueryRoot }),
    client.invalidateQueries({ queryKey: formRecordsByFormQueryRoot(formId) }),
    client.invalidateQueries({ queryKey: homeQueryKey }),
    client.invalidateQueries({ queryKey: notificationsQueryKey }),
  ]);
}

/** Una tarea de la cola ya autorizó la acción. Fuera de la cola decide sólo el `canDecide` del circuito. */
export function useRecordWorkflow(formId: string, recordId: string, canRead: boolean, queued?: FormApprovalDetail | null) {
  const query = useCursorList(formRecordWorkflowQueryKey(formId, recordId), async (after, signal) => {
    const workflow = await fetchFormRecordWorkflow(formId, recordId, after === null ? undefined : { deliveryAfter: after }, signal);
    const history = workflow.deliveryHistory;
    return { workflow, items: history?.items ?? [], nextCursor: history?.nextCursor, hasMore: history?.hasMore ?? false };
  }, { enabled: canRead && Boolean(formId && recordId), retainPreviousData: false, meta: { silent: true, blocksView: true } });
  const denied = query.error instanceof ApiError && [401, 403, 404].includes(query.error.status);
  const visible = canRead && !denied && (!query.error || query.isFetchNextPageError);
  const workflow = visible ? query.data?.pages[0]?.workflow : undefined;
  const approval = workflow?.approval;
  const taskId = approval?.canDecide && approval.state === "Open" ? approval.taskId : null;
  const taskQuery = useQuery({
    queryKey: formApprovalQueryKey(formId, taskId ?? ""),
    queryFn: ({ signal }) => fetchFormApproval(formId, taskId ?? "", signal),
    enabled: queued === undefined && Boolean(taskId), meta: { silent: true },
  });
  const candidate = queued === undefined ? (taskId && !taskQuery.error ? taskQuery.data : undefined)
    : (!approval || approval.canDecide && approval.state === "Open") ? queued : undefined;
  const task = candidate?.recordId.toLowerCase() === recordId.toLowerCase() ? candidate : undefined;
  const forbidden = canRead && query.error instanceof ApiError && query.error.status === 403;
  const deliveryHistory = workflow ? {
    items: query.items, hasMore: query.hasNextPage, isLoading: query.isFetching,
    error: query.isFetchNextPageError ? query.error : null,
    loadMore: () => { if (!query.isFetching && query.hasNextPage) void query.fetchNextPage(); },
  } : undefined;
  return { workflow, task, forbidden, deliveryHistory };
}

export type RecordDeliveryHistory = NonNullable<ReturnType<typeof useRecordWorkflow>["deliveryHistory"]>;
