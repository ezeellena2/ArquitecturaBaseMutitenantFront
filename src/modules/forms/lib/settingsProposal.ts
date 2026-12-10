import type { AssistantProposalValues } from "@/shared/assistant-actions";

export function toProposedFileLimit(values: AssistantProposalValues): number | undefined {
  const value = values.fields.maxFileMiB?.value;
  return typeof value === "number" && Number.isInteger(value) ? value : undefined;
}
