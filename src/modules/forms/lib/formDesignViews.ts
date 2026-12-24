import { formErrorField, formFieldErrors } from "../errors";
import { splitEditorItems, type FormEditorItem } from "./formDraft";

export type FormDesignView = "design" | "general" | "questions" | "channels" | "reading";

const fieldViews: Readonly<Record<string, FormDesignView>> = {
  name: "general", prefix: "general", submitLabel: "general", audience: "general", appOnly: "channels", offerWhen: "channels",
};

/** Dónde está el campo que rechazó el servidor. Una pregunta o un título se abren aparte (`openRequest`). */
export function serverErrorView(error: unknown): FormDesignView | null {
  for (const { list, field } of formFieldErrors(error)) {
    const view = list === null ? fieldViews[field] : undefined;
    if (view) return view;
  }
  const field = formErrorField(error);
  return field ? fieldViews[field] ?? null : null;
}

/** La pregunta que rechazó el servidor, para abrirla con su error. */
export function rejectedQuestionKey(error: unknown, items: readonly FormEditorItem[]): string | null {
  const rejected = formFieldErrors(error).find(({ list, index }) => list === "questions" && index !== null);
  return rejected?.index == null ? null : splitEditorItems(items).questions[rejected.index]?.localKey ?? null;
}
