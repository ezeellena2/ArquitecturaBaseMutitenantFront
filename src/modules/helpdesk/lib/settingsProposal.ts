// Traduce los topes de Soporte entre la acción del Asistente (MiB y minutos) y el formulario (bytes y segundos).
import type { AssistantProposalValues } from "@/shared/assistant-actions";
import type { HelpdeskSettingsResponse } from "../api/types";

/** Cada tope de `helpdesk.settings.edit@1` con su campo del formulario y cuántas unidades del contrato vale una de la pantalla. */
const limits = [
  ["requestsPerHour", "requestsPerHour", 1], ["dailyIncidentLimit", "dailyIncidentLimit", 1],
  ["maxCaptures", "maxCaptures", 1], ["maxCaptureMegabytes", "maxCaptureMegabytes", 1],
  ["videoMaxMegabytes", "videoMaxBytes", 1024 * 1024], ["videoMaxMinutes", "videoMaxDurationSeconds", 60],
  ["videoGrantsPerHour", "videoGrantsPerHour", 1], ["confirmationDays", "confirmationDays", 1],
  ["closedRetentionDays", "closedRetentionDays", 1], ["inactiveRetentionDays", "inactiveRetentionDays", 1],
] as const;
export type ProposedLimit = typeof limits[number][1];
export type ProposedLimits = Partial<Record<ProposedLimit, number>>;

/** Lo que la pantalla leyó, con los nombres y las unidades de la acción. */
export function supportLimitsBase(settings: HelpdeskSettingsResponse): AssistantProposalValues {
  return { lists: {}, rows: {}, fields: Object.fromEntries(limits.flatMap(([field, key, unit]) => {
    const value = settings[key];
    return value == null ? [] : [[field, { value: value / unit }]];
  })) };
}

/** Lo propuesto ya aplicado sobre lo leído, en las unidades del formulario; un valor que no es un entero rechaza la propuesta. */
export function toProposedSupportLimits(values: AssistantProposalValues): ProposedLimits | undefined {
  const proposal: ProposedLimits = {};
  for (const [field, key, unit] of limits) {
    const value = values.fields[field]?.value;
    if (value === undefined) continue;
    if (typeof value !== "number" || !Number.isInteger(value)) return undefined;
    proposal[key] = value * unit;
  }
  return Object.keys(proposal).length > 0 ? proposal : undefined;
}
