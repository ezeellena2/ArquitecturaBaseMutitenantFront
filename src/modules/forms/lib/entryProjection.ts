import { createRequestUuid } from "@/shared/api/requestUuid";
import type { FormEntryAnswer, FormEntryQuestion } from "../api/types";
import { conditionMatches, type ConditionAnswer } from "./conditions";
import { entryValuesWithDefaults } from "./entryDraft";
import { evaluateFormula, type FormulaData } from "./formula";
import { isEntryAnswered, selectedEntryOptions, withRetainedEntryFiles, type EntryFiles, type EntryValue, type EntryValues } from "./recordForm";
import { isFileQuestion } from "./values";

export type EntryRows = Readonly<Record<string, readonly EntryValues[]>>;
export interface EntryRowDraft {
  readonly id: string;
  readonly values: EntryValues;
}
export type EntryRowDrafts = Readonly<Record<string, readonly EntryRowDraft[]>>;

export function newEntryRow(): EntryRowDraft {
  return { id: createRequestUuid(), values: {} };
}

/** Conserva los IDs al mantener lo escrito y completa el mínimo de cada bloque al abrir. */
export function initialEntryRowDrafts(questions: readonly FormEntryQuestion[], previous: EntryRowDrafts = {}): EntryRowDrafts {
  return Object.fromEntries(questions.filter(({ type }) => type === "Rows").map(({ fieldId, rows }) => {
    const restored = previous[fieldId] ?? [];
    return [fieldId, [...restored, ...Array.from({ length: Math.max(0, (rows?.minRows ?? 0) - restored.length) }, newEntryRow)]];
  }));
}

export function entryRowValues(drafts: EntryRowDrafts): EntryRows {
  return Object.fromEntries(Object.entries(drafts).map(([key, items]) => [key, items.map(({ values }) => values)]));
}

type ItemAnswer = Extract<FormEntryAnswer, { rows: unknown }>["rows"][number][number];

function canonicalNumber(value: EntryValue | undefined): string | null {
  if (value && typeof value === "object" && "kind" in value) return value.canonical;
  return typeof value === "string" && value.trim() ? value : null;
}

function itemAnswer(question: FormEntryQuestion, value: EntryValue | undefined): ItemAnswer["value"] {
  switch (question.type) {
    case "Number": return canonicalNumber(value);
    case "YesNo": return typeof value === "boolean" ? value : null;
    case "Choice": return selectedEntryOptions(value)[0]?.id ?? null;
    case "MultiChoice": {
      const selected = selectedEntryOptions(value).map(({ id }) => id);
      return selected.length ? selected : null;
    }
    case "ShortText":
    case "LongText":
    case "Email":
    case "Date": return typeof value === "string" && value.trim() ? value : null;
    default: return null;
  }
}

function conditionAnswer(question: FormEntryQuestion, values: EntryValues, files: EntryFiles<unknown>): ConditionAnswer | undefined {
  if (isFileQuestion(question.type)) return files[question.fieldId]?.length ? "true" : undefined;
  const value = itemAnswer(question, values[question.fieldId]);
  return typeof value === "boolean" ? String(value) : value ?? undefined;
}

function visibleTopQuestions(questions: readonly FormEntryQuestion[], values: EntryValues, files: EntryFiles<unknown>) {
  const previous = new Map<string, FormEntryQuestion>();
  const visible = new Set<string>();
  for (const question of questions) {
    if ((!question.dependsOnFieldId || visible.has(question.dependsOnFieldId)) && (question.visibleIf ?? []).every((condition) => {
      const source = previous.get(condition.fieldId);
      return source && conditionMatches(condition, { kind: source.type },
        visible.has(source.fieldId) ? conditionAnswer(source, values, files) : undefined);
    })) visible.add(question.fieldId);
    previous.set(question.fieldId, question);
  }
  return visible;
}

function computeNumbers(questions: readonly FormEntryQuestion[], values: EntryValues, rowSum: FormulaData["rowSum"] = () => []) {
  const numbers = new Map<string, string | null>();
  const data: FormulaData = {
    question: (fieldId) => numbers.get(fieldId) ?? null,
    catalogField: (fieldId, catalogFieldId) => selectedEntryOptions(values[fieldId])[0]?.fields?.[catalogFieldId] ?? null,
    rowSum,
  };
  for (const { fieldId, type, calculation } of questions) {
    if (type === "Number") numbers.set(fieldId, canonicalNumber(values[fieldId]));
    if (type === "Calculation") numbers.set(fieldId, calculation ? evaluateFormula(calculation, data) : null);
  }
  return numbers;
}

export function entryProjection(questions: readonly FormEntryQuestion[], values: EntryValues, files: EntryFiles<unknown> = {}, rows: EntryRows = {}) {
  const top = questions.filter((question) => !question.rowsOf);
  const answered = entryValuesWithDefaults(top, values);
  const visible = visibleTopQuestions(top, answered, files);
  const shown = top.filter((question) => visible.has(question.fieldId));
  const visibleValues: EntryValues = Object.fromEntries([...visible].map((id) => [id, answered[id]] as const));
  const blocks = new Map(shown.filter((question) => question.type === "Rows").map(({ fieldId }) => {
    const fields = questions.filter((question) => question.rowsOf === fieldId);
    const items = (rows[fieldId] ?? []).map((row) => {
      const rowValues = entryValuesWithDefaults(fields, row);
      return { values: rowValues, numbers: computeNumbers(fields, rowValues) };
    });
    return [fieldId, { fields, items }];
  }));
  const rowOf = new Map(questions.map((question) => [question.fieldId, question.rowsOf]));
  const numbers = computeNumbers(shown, visibleValues, (fieldId) => {
    const parent = rowOf.get(fieldId);
    return parent ? blocks.get(parent)?.items.map((item) => item.numbers.get(fieldId) ?? null) ?? [] : [];
  });
  const answeredFields = new Set(shown.filter(({ fieldId, type }) => {
    if (isFileQuestion(type)) return (files[fieldId]?.length ?? 0) > 0;
    if (type === "Rows") {
      const block = blocks.get(fieldId);
      return block?.items.some((item) => block.fields.some((field) => isEntryAnswered(item.values[field.fieldId])));
    }
    if (type === "Calculation") return numbers.get(fieldId) != null;
    return isEntryAnswered(visibleValues[fieldId]);
  }).map(({ fieldId }) => fieldId));
  return { visible, shown, values: visibleValues, draft: answered, answeredFields, numbers, blocks };
}

/** El envío sale de la misma proyección que ve la persona, con opciones únicas incluidas y sin los cálculos del cliente. */
export function serializeEntry(questions: readonly FormEntryQuestion[], values: EntryValues, files: EntryFiles = {}, rows: EntryRows = {},
  retained?: EntryFiles<{ size: number }>,
) {
  const projection = entryProjection(questions, values, withRetainedEntryFiles(files, retained), rows);
  const answers: FormEntryAnswer[] = [];
  const visibleFiles: { fieldId: string; file: File }[] = [];
  for (const question of projection.shown) {
    const { fieldId, type } = question;
    const value = projection.values[fieldId];
    if (isFileQuestion(type)) {
      visibleFiles.push(...(files[fieldId] ?? []).map((file) => ({ fieldId, file })));
    } else if (type === "Rows") {
      const block = projection.blocks.get(fieldId);
      if (block) answers.push({ fieldId, rows: block.items.map((item) => block.fields.flatMap((field): ItemAnswer[] => {
        const scalar = itemAnswer(field, item.values[field.fieldId]);
        return scalar === null ? [] : [{ fieldId: field.fieldId, value: scalar }];
      })) });
    } else if (type === "Location" && value && typeof value === "object" && "latitude" in value) {
      answers.push({ fieldId, value });
    } else {
      const scalar = itemAnswer(question, value);
      if (scalar !== null) answers.push({ fieldId, value: scalar });
    }
  }
  return { answers, files: visibleFiles };
}
