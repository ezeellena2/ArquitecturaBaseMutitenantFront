import type { FormFieldError } from "../errors";
import { editorItemKey, type FormEditorItem, type QuestionLocalErrors } from "./formDraft";

type Translate = (key: string) => string;

export function itemDisplayName(item: FormEditorItem, t: Translate): string {
  if (item.itemKind === "title") return item.title.text.trim() || t("forms:formEditor.questions.untitledSection");
  return item.question.label.trim() || t("forms:formEditor.questions.untitled");
}

export interface QuestionListEntry {
  readonly item: FormEditorItem;
  readonly key: string;
  readonly listIndex: number;
  /** «3» o, dentro del bloque, «3.1»; un título no lleva número. */
  readonly number: string;
  readonly localErrors?: QuestionLocalErrors;
  readonly serverErrors: readonly FormFieldError[];
  readonly channelIssues: readonly string[];
}

/** Numera las preguntas (un bloque y las suyas, «3» y «3.1») y le junta a cada una sus errores. */
export function questionListEntries(
  items: readonly FormEditorItem[],
  localErrors: Readonly<Record<string, QuestionLocalErrors>>,
  serverErrors: readonly FormFieldError[],
  channelIssuesByItemKey: Readonly<Record<string, readonly string[]>>,
  formatInteger: (value: number) => string,
): QuestionListEntry[] {
  let questions = 0;
  let titles = 0;
  let main = 0;
  let child = 0;
  return items.map((item, listIndex) => {
    const key = editorItemKey(item);
    const base = { item, key, listIndex, channelIssues: channelIssuesByItemKey[key] ?? [] };
    if (item.itemKind === "title") {
      const index = titles++;
      return { ...base, number: "", serverErrors: serverErrors.filter((error) => error.list === "titles" && error.index === index) };
    }
    const index = questions++;
    if (item.question.rowsOf) child += 1;
    else { main += 1; child = 0; }
    return {
      ...base,
      number: child ? `${formatInteger(main)}.${formatInteger(child)}` : formatInteger(main),
      localErrors: localErrors[key],
      serverErrors: serverErrors.filter((error) => error.list === "questions" && error.index === index),
    };
  });
}
