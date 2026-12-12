import type { AssistantActionAdapter, AssistantProposalValues } from "@/shared/assistant-actions";

export const recordVoidAction = "formrecords.void@1";
const guid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu;

function isRecordIdentifier(value: unknown): value is string {
  return typeof value === "string" && guid.test(value);
}

export function proposedVoidTarget(proposal: Parameters<AssistantActionAdapter["href"]>[0]) {
  const formId = proposal.values?.find(({ field }) => field === "formId")?.value;
  const recordId = proposal.target?.id;
  return isRecordIdentifier(formId) && isRecordIdentifier(recordId) ? { formId, recordId } : null;
}

export function proposedVoidFields({ fields }: AssistantProposalValues) {
  const formId = fields.formId?.value;
  const reason = fields.reason?.value;
  return isRecordIdentifier(formId) && typeof reason === "string" && reason.trim() !== "" ? { formId, reason } : undefined;
}
