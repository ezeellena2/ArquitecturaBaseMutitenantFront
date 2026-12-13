import type { AssistantProposalValues } from "@/shared/assistant-actions";
import { settingsKeys, type SettingsKey } from "../settings/documentLimits";

export type ProposedSettings = Partial<Record<SettingsKey, number>>;

export function toProposedFileLimit(values: AssistantProposalValues): ProposedSettings | undefined {
  const value = values.fields.maxFileMiB?.value;
  return typeof value === "number" && Number.isInteger(value) ? { maxFileMiB: value } : undefined;
}

export function toProposedDocumentLimits(values: AssistantProposalValues): ProposedSettings | undefined {
  const proposal: ProposedSettings = {};
  for (const key of settingsKeys) {
    const value = values.fields[key]?.value;
    if (typeof value === "number" && Number.isInteger(value)) proposal[key] = value;
  }
  return Object.keys(proposal).length > 0 ? proposal : undefined;
}
