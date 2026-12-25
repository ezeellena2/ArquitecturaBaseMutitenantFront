import type { TFunction } from "i18next";
import { z } from "zod";
import type { FormEntry, FormEntryQuestion } from "../api/types";
import { entryProjection, entryRowValues, initialEntryRowDrafts, type EntryRowDrafts } from "./entryProjection";
import { isEntryAnswered, selectedEntryOptions, withRetainedEntryFiles, type EntryFiles, type EntryValues } from "./recordForm";
import { maxNumberIntegerDigits } from "./formula";
import { isFileQuestion } from "./values";

export interface EntryDraft {
  readonly values: EntryValues;
  readonly files: EntryFiles;
  readonly rows: EntryRowDrafts;
}

const entryEmail = z.string().trim().toLowerCase().email({ pattern: z.regexes.unicodeEmail });

export function emptyEntryDraft(entry: FormEntry): EntryDraft {
  return { values: {}, files: {}, rows: initialEntryRowDrafts(entry.questions) };
}

/** Las preguntas de la versión nueva que guardan lo que se cargó en la anterior: mismo tipo, bloque, catálogo y dependencia. */
export function acceptedEntryFields(before: Pick<FormEntry, "questions">, next: Pick<FormEntry, "questions">): ReadonlySet<string> {
  const former = new Map(before.questions.map((question) => [question.fieldId, question]));
  return new Set(next.questions.filter((question) => {
    const old = former.get(question.fieldId);
    return old?.type === question.type && old?.rowsOf === question.rowsOf
      && old?.catalogId === question.catalogId && old?.dependsOnFieldId === question.dependsOnFieldId;
  }).map((question) => question.fieldId));
}

export function reconcileEntryDraft(before: Pick<FormEntry, "questions">, next: Pick<FormEntry, "questions">, draft: EntryDraft): EntryDraft {
  const accepted = acceptedEntryFields(before, next);
  const keep = <T,>(items: Readonly<Record<string, T>>) => Object.fromEntries(Object.entries(items).filter(([id]) => accepted.has(id)));
  const rows = Object.fromEntries(Object.entries(keep(draft.rows)).map(([id, items]) =>
    [id, items.map((item) => ({ ...item, values: keep(item.values) }))]));
  return { values: keep(draft.values), files: keep(draft.files), rows: initialEntryRowDrafts(next.questions, rows) };
}

/** Los decimales de la pregunta y el tope de enteros, como los cuenta el servidor: sin los ceros de los extremos. */
function numberIssue(question: FormEntryQuestion, canonical: string, t: TFunction) {
  const [whole, fraction = ""] = canonical.replace(/^-/, "").split(".");
  const decimals = question.decimals ?? 0;
  if (whole.replace(/^0+/, "").length > maxNumberIntegerDigits) return t("forms:recordEntry.numberTooLarge", { n: String(maxNumberIntegerDigits) });
  if (fraction.replace(/0+$/, "").length > decimals) {
    return decimals ? t("forms:formEditor.logic.decimals", { count: decimals, n: String(decimals) }) : t("forms:recordEntry.numberWithoutDecimals");
  }
}

function answerIssue(question: FormEntryQuestion, values: EntryValues, invalid: boolean, t: TFunction) {
  const value = values[question.fieldId];
  if (value && typeof value === "object" && "kind" in value && value.problem) {
    return t(`common:fields.${value.problem}`);
  }
  if (invalid) return t("forms:recordEntry.correctAnswer");
  const answered = isEntryAnswered(value);
  if (!answered && question.required) return t("forms:recordEntry.requiredAnswer");
  if (question.type === "Number" && value && typeof value === "object" && "kind" in value && value.canonical) {
    return numberIssue(question, value.canonical, t);
  }
  if (answered && question.type === "Email" && !entryEmail.safeParse(value).success) return t("forms:recordEntry.emailInvalid");
  if (answered && question.type === "MultiChoice" && selectedEntryOptions(value).length < (question.minSelections ?? 0)) {
    return t("forms:recordEntry.correctAnswer");
  }
}

export function validateEntryDraft(entry: Pick<FormEntry, "questions" | "maxFileBytes">, draft: EntryDraft, invalid: ReadonlySet<string>, t: TFunction,
  retained?: EntryFiles<{ size: number }>,
) {
  const attachments = withRetainedEntryFiles(draft.files, retained);
  const projection = entryProjection(entry.questions, draft.values, attachments, entryRowValues(draft.rows));
  const errors: Record<string, string> = {};
  for (const question of projection.shown) {
    const id = question.fieldId;
    const block = projection.blocks.get(id);
    if (block) {
      if (block.items.length < (question.rows?.minRows ?? 0) || block.items.length > (question.rows?.maxRows ?? Infinity)) {
        errors[id] = t("forms:recordEntry.correctRows");
      }
      block.items.forEach((item, index) => {
        for (const field of block.fields) {
          const localId = draft.rows[id][index].id;
          const issue = answerIssue(field, item.values, invalid.has(`${id}.${localId}.${field.fieldId}`), t);
          if (issue) errors[`${id}.${index}.${field.fieldId}`] = issue;
        }
      });
    } else if (isFileQuestion(question.type)) {
      const files = attachments[id] ?? [];
      const minimum = Math.max(question.required ? 1 : 0, question.minFiles ?? 0);
      if (files.length < minimum) errors[id] = t("forms:recordEntry.requiredAnswer");
      else if (files.length > (question.maxFiles ?? 1) || draft.files[id]?.some((file) => file.size > entry.maxFileBytes)) {
        errors[id] = t("forms:recordEntry.correctFiles");
      }
    } else if (question.type !== "Calculation") {
      const issue = answerIssue(question, projection.values, invalid.has(id), t);
      if (issue) errors[id] = issue;
    }
  }
  return errors;
}
