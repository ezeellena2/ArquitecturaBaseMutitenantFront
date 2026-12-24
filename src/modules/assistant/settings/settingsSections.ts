import type { SettingsValues } from "./settingsForm";

/** Las secciones de Plataforma › Asistente › Configuración, en `?tab=`. */
export const platformSections = ["general", "allowed", "limits", "retention", "operations", "catalog"] as const;
export type PlatformSection = (typeof platformSections)[number];
/** Las que reparten el mismo formulario, con una sola versión y un solo guardado. */
export const formSections = ["general", "allowed", "limits", "retention"] as const;
export type FormSection = (typeof formSections)[number];

const isFormSection = (section: string): section is FormSection => (formSections as readonly string[]).includes(section);
export const sectionOf = (search: URLSearchParams): PlatformSection =>
  platformSections.find((section) => section === search.get("tab")) ?? "general";
/** Entre las secciones del formulario no se abandona nada; hacia Funcionamiento o Catálogo, sí. */
export const editorOf = (search: URLSearchParams) => { const section = sectionOf(search); return isFormSection(section) ? "form" : section; };
export const editorGroups = [editorOf] as const;

const platformFieldSections: Partial<Record<keyof SettingsValues, FormSection>> = {
  modelId: "allowed", effort: "allowed", allowedModelIds: "allowed",
  dailyMessageLimit: "limits", monthlyBudget: "limits", monthlyPersonalBudget: "limits", maxConcurrentTurnsPerOrganization: "limits", maxConcurrentPlatformKeyTurns: "limits",
  maxReplyLength: "retention", maxRepliesPerDay: "retention", maxFormOffersPerDay: "retention", personalEnabled: "retention", retentionDays: "retention",
};
/** Dónde mostrar lo que falta corregir: la sección abierta si tiene alguno; si no, la primera que tenga. */
export function sectionWithError(fields: readonly (keyof SettingsValues)[], current: FormSection): FormSection {
  const sections = new Set(fields.map((field) => platformFieldSections[field] ?? "general"));
  return sections.has(current) ? current : formSections.find((section) => sections.has(section)) ?? current;
}
