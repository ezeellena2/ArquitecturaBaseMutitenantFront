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

const platformFields = { maxFileMiB: "platformMaxFileMiB", ...documentLimitFields } as const;

export type SettingsTab = "all" | "files" | "documents" | "reading" | "periods";
const files: readonly SettingsKey[] = ["maxFileMiB"];
const periods: readonly SettingsKey[] = ["proposedExpiryDays", "discardedRetentionDays"];

/** Cómo se reparten los límites en pestañas. Un límite que la API todavía no manda no se muestra. */
export function getSettingsTabs(settings: Settings, platform: boolean): { value: SettingsTab; keys: SettingsKey[] }[] {
  const groups: [SettingsTab, readonly SettingsKey[]][] = platform
    ? [["files", files], ["reading", documentLimitKeys.filter((key) => !periods.includes(key))], ["periods", periods]]
    : [["all", settingsKeys], ["files", files], ["documents", documentLimitKeys]];
  return groups.map(([value, keys]) => ({ value, keys: keys.filter((key) => typeof settings[key] === "number") }))
    .filter(({ value, keys }) => keys.length > (value === "all" ? 1 : 0));
}

/** Rige el menor entre lo que eligió la organización y el máximo de Plataforma. */
export function effectiveLimit(value: number | null | undefined, configured: number, maximum: number) {
  return Math.min(value ?? configured, maximum);
}

export function getLimitRange(settings: Settings, key: SettingsKey) {
  const { minimum, maximum } = validationConstraints.UpdateFormSettingsHttpRequest[key];
  const platformMaximum = "platformMaxFileMiB" in settings ? (settings as Partial<Record<(typeof platformFields)[SettingsKey], number>>)[platformFields[key]] : undefined;
  return { minimum, maximum: Math.min(maximum, platformMaximum ?? maximum), hardMaximum: maximum };
}
