import type { FormEntryQuestion } from "../api/types";
import { selectedEntryOptions, type EntryValue, type EntryValues } from "./recordForm";

/** La única opción preseleccionada por el servidor también es parte de la respuesta a enviar. */
export function entryValuesWithDefaults(questions: readonly FormEntryQuestion[], values: EntryValues): EntryValues {
  const defaults = questions.flatMap((question) => {
    const single = question.options?.single;
    if (!single || question.rowsOf || values[question.fieldId] !== undefined) return [];
    return [[question.fieldId, question.type === "MultiChoice" ? [single] : single] as const];
  });
  return defaults.length ? { ...values, ...Object.fromEntries(defaults) } : values;
}

/** Cambiar el origen limpia las selecciones que dependían de él en la misma edición. */
export function changeEntryValue(questions: readonly FormEntryQuestion[], values: EntryValues, fieldId: string, value: EntryValue | undefined) {
  const next = { ...values, [fieldId]: value };
  const cleared: string[] = [];
  if (selectedEntryOptions(values[fieldId])[0]?.id === selectedEntryOptions(value)[0]?.id) return { next, cleared };

  const changed = new Set([fieldId]);
  for (const question of questions) {
    if (!question.dependsOnFieldId || !changed.has(question.dependsOnFieldId)) continue;
    if (selectedEntryOptions(next[question.fieldId]).length > 0) cleared.push(question.fieldId);
    delete next[question.fieldId];
    changed.add(question.fieldId);
  }
  return { next, cleared };
}
