import { useQuery, type QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/shared/api/ApiError";
import { formsDefinitionsQueryRoot } from "../api/forms";
import { formRecordsByFormQueryRoot } from "../api/records";
import type { FormApprovalDetail } from "../api/types";
import { fetchFormApproval, fetchFormRecordWorkflow, formApprovalQueryKey, formApprovalsQueryRoot, formRecordWorkflowQueryKey } from "../api/workflow";

export function refreshRecordWorkflow(client: QueryClient, formId: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: formApprovalsQueryRoot }),
    client.invalidateQueries({ queryKey: formsDefinitionsQueryRoot }),
    client.invalidateQueries({ queryKey: formRecordsByFormQueryRoot(formId) }),
  ]);
}

/** Una tarea de la cola ya autorizó la acción. Fuera de la cola decide sólo el `canDecide` del circuito. */
export function useRecordWorkflow(formId: string, recordId: string, canRead: boolean, queued?: FormApprovalDetail | null) {
  const query = useQuery({
    queryKey: formRecordWorkflowQueryKey(formId, recordId),
    queryFn: ({ signal }) => fetchFormRecordWorkflow(formId, recordId, signal),
    enabled: canRead && Boolean(formId && recordId), meta: { silent: true, blocksView: true },
  });
  const workflow = canRead && !query.error ? query.data : undefined;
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
  return { workflow, task, forbidden };
}
