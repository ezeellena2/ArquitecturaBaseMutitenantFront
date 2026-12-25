import { useQuery } from "@tanstack/react-query";
import { isNotFoundError } from "@/shared/api/errorMessage";
import type { FormatState } from "@/shared/format/useFormat";
import type { TFunction } from "i18next";
import { fetchFormApproval, fetchFormApprovalContinuation, formApprovalContinuationQueryKey, formApprovalQueryKey } from "../api/workflow";
import { retiresReading } from "./useRecordWorkflow";

const previous = { direction: "previous", limit: 1 } as const;
const next = { direction: "next", limit: 1 } as const;

/**
 * La vista rápida y la pantalla completa recorren tareas, con la posición que devuelve la misma cola.
 * - `task` sigue a la vista si una relectura falla por un momento; se retira cuando ya no está por aprobar o no se puede ver.
 * - `error` va al lado de ↑ ↓ y `retry` repite lo que falló. Un 404 no va ahí: esa tarea ya se resolvió.
 */
export function useFormApprovalReading(formId: string, taskId: string | null) {
  const enabled = Boolean(formId && taskId);
  const task = taskId ?? "";
  const detail = useQuery({
    queryKey: formApprovalQueryKey(formId, task),
    queryFn: ({ signal }) => fetchFormApproval(formId, task, signal),
    enabled, meta: { silent: true },
  });
  const before = useQuery({
    queryKey: formApprovalContinuationQueryKey(formId, task, previous),
    queryFn: ({ signal }) => fetchFormApprovalContinuation(formId, task, previous, signal),
    enabled, meta: { silent: true },
  });
  const after = useQuery({
    queryKey: formApprovalContinuationQueryKey(formId, task, next),
    queryFn: ({ signal }) => fetchFormApprovalContinuation(formId, task, next, signal),
    enabled, meta: { silent: true },
  });
  const position = after.data ?? before.data;
  const previousItem = before.data?.items[0];
  const nextItem = after.data?.items[0];
  const failure = after.error ?? before.error ?? detail.error;
  return {
    detail, position, previousItem, nextItem,
    task: retiresReading(detail.error) ? undefined : detail.data,
    error: isNotFoundError(failure) ? null : failure,
    retry: () => { for (const query of [detail, before, after]) if (query.error) void query.refetch(); },
  };
}

export function approvalPosition(
  position: { position: number; total: number } | undefined,
  format: Pick<FormatState, "formatInteger">,
  t: TFunction,
): string | undefined {
  if (!position) return undefined;
  return t("forms:approval.position", { position: format.formatInteger(position.position), total: format.formatInteger(position.total) });
}
