import { validationConstraints } from "@/shared/api/generated/validation";
import type { FormOrganizationSettingsResponse, FormPlatformSettingsResponse } from "../api/types";

export const documentLimitFields = {
  loadsPerSpreadsheet: "platformLoadsPerSpreadsheet",
  pdfPages: "platformPdfPages",
  rereadsPerPersonPerDay: "platformRereadsPerPersonPerDay",
  similarDocumentsToSuggest: "platformSimilarDocumentsToSuggest",
  proposedExpiryDays: "platformProposedExpiryDays",
  discardedRetentionDays: "platformDiscardedRetentionDays",
} as const;

export type DocumentLimitKey = keyof typeof documentLimitFields;
export const documentLimitKeys = Object.keys(documentLimitFields) as DocumentLimitKey[];
export const settingsKeys = ["maxFileMiB", ...documentLimitKeys] as const;
export type SettingsKey = (typeof settingsKeys)[number];
export type Settings = FormOrganizationSettingsResponse | FormPlatformSettingsResponse;
export type Values = { maxFileMiB: number | null } & Partial<Record<DocumentLimitKey, number | null>>;

export function toValues(settings: Settings): Values {
  const values: Values = { maxFileMiB: settings.maxFileMiB };
  for (const key of documentLimitKeys) {
    if (typeof settings[key] === "number") values[key] = settings[key];
  }
  return values;
}

export function getDocumentLimitRange(settings: Settings, key: DocumentLimitKey) {
  const { minimum, maximum } = validationConstraints.UpdateFormSettingsHttpRequest[key];
  const platformMaximum = "platformMaxFileMiB" in settings ? settings[documentLimitFields[key]] : undefined;
  return { minimum, maximum: Math.min(maximum, platformMaximum ?? maximum), hardMaximum: maximum };
}
