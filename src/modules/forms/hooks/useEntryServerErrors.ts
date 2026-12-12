import { useMemo, useState } from "react";
import type { ApiError } from "@/shared/api/ApiError";
import type { EntryQuestionErrors } from "../lib/recordForm";

const questionPath = /^(?:questions|answers)\./;
const none: ReadonlySet<string> = new Set();

/** La pregunta de una ruta de error del servidor: `questions.<id>` o, en un bloque, `questions.<bloque>.<n>.<campo>`. */
function questionOf(path: string) {
  return path.replace(questionPath, "").split(".")[0];
}

/** Las preguntas cuyo valor cambió entre dos estados de la carga (valores, archivos o ítems, todos por pregunta). */
export function changedEntryQuestions(before: object | undefined, next: object | undefined): string[] {
  const previous = (before ?? {}) as Record<string, unknown>;
  const current = (next ?? {}) as Record<string, unknown>;
  return [...new Set([...Object.keys(previous), ...Object.keys(current)])].filter((key) => previous[key] !== current[key]);
}

/**
 * Los errores por pregunta de una respuesta del servidor. Cada uno se va solo cuando cambia su pregunta (o su bloque),
 * no al tocar cualquier otra, porque la validación local no los conoce y reenviar los repetiría.
 */
export function useEntryServerErrors(error: ApiError | null) {
  const [cleared, setCleared] = useState<{ error: ApiError | null; ids: ReadonlySet<string> }>({ error: null, ids: none });
  const ids = cleared.error === error ? cleared.ids : none;
  const all = useMemo<EntryQuestionErrors>(() => Object.fromEntries(Object.entries(error?.errors ?? {})
    .filter(([field, messages]) => questionPath.test(field) && messages[0])
    .map(([field, messages]) => [field, messages[0]])), [error]);
  const errors = useMemo<EntryQuestionErrors>(() => Object.fromEntries(Object.entries(all)
    .filter(([field]) => !ids.has(questionOf(field)))), [all, ids]);

  /** Saca los errores de esas preguntas; devuelve si no queda ninguno por pregunta. */
  function clear(questions: readonly string[]): boolean {
    const touched = questions.filter((id) => !ids.has(id) && Object.keys(all).some((field) => questionOf(field) === id));
    const next = touched.length ? new Set([...ids, ...touched]) : ids;
    if (touched.length) setCleared({ error, ids: next });
    return Object.keys(all).every((field) => next.has(questionOf(field)));
  }

  return { errors, hasErrors: Object.keys(errors).length > 0, clear };
}
