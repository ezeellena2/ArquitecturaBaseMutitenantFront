import type { FormEntryQuestion, FormRecordCorrection, FormRecordValueResponse, FormRecordVersionQuestionResponse } from "../api/types";
import { initialEntryRowDrafts, newEntryRow } from "./entryProjection";
import type { EntryDraft } from "./entrySubmission";
import { selectedEntryOptions, type EntryFiles, type EntryValue } from "./recordForm";

type RetainedFile = FormRecordCorrection["files"][number];
export interface CorrectionDraft extends EntryDraft {
  readonly retained: EntryFiles<RetainedFile>;
  readonly reason: string;
}

export function entryValueFromRecord(value: FormRecordValueResponse | null | undefined, question: Pick<FormEntryQuestion, "type">,
  previous: FormRecordVersionQuestionResponse | undefined, formatDecimal: (canonical: string) => string,
): EntryValue | undefined {
  if (!value || value.kind === "hidden") return undefined;
  if ("text" in value) return value.text;
  if ("number" in value) return { kind: "decimal", canonical: value.number, text: formatDecimal(value.number) };
  if ("date" in value) return value.date;
  if ("bool" in value) return value.bool;
  if (value.kind === "location") return {
    latitude: value.latitude, longitude: value.longitude, accuracyMeters: value.accuracyMeters ?? undefined,
  };
  if ("choices" in value) {
    const idsByKey = new Map(previous?.catalogFields?.map(({ id, key }) => [key, id]));
    const options = value.choices.map((choice) => ({
      id: choice.id, text: choice.label, detail: choice.detail,
      fields: Object.fromEntries(choice.fields.flatMap(({ key, value }) => {
        const id = idsByKey.get(key);
        return id && typeof value === "string" ? [[id, value]] : [];
      })),
    }));
    return question.type === "MultiChoice" ? options : options[0];
  }
}

/** La semilla viene del servidor en la versión activa. Los archivos conservan su identidad y los ítems reciben identidad local. */
export function initialCorrectionDraft(entry: FormRecordCorrection, original: readonly FormRecordVersionQuestionResponse[],
  formatDecimal: (canonical: string) => string,
): CorrectionDraft {
  const previous = new Map(original.map((question) => [question.fieldId, question]));
  const read = (questions: readonly FormEntryQuestion[], answers: Readonly<Record<string, FormRecordValueResponse | null>>) =>
    Object.fromEntries(questions.map((question) => [question.fieldId,
      entryValueFromRecord(answers[question.fieldId], question, previous.get(question.fieldId), formatDecimal)]));
  const block = entry.questions.find((question) => question.type === "Rows");
  const blockFields = block ? entry.questions.filter((question) => question.rowsOf === block.fieldId) : [];
  const rows = block ? { [block.fieldId]: entry.rows.toSorted((a, b) => a.position - b.position)
    .map((row) => ({ ...newEntryRow(), values: read(blockFields, row.values) })) } : {};
  const retained: Record<string, RetainedFile[]> = {};
  for (const file of entry.files) (retained[file.fieldId] ??= []).push(file);
  return { values: read(entry.questions.filter((question) => !question.rowsOf), entry.answers), files: {},
    rows: initialEntryRowDrafts(entry.questions, rows), retained, reason: "" };
}

function comparable(value: EntryValue | undefined) {
  if (value == null || value === "") return null;
  if (typeof value !== "object") return value;
  if ("kind" in value) return value.canonical;
  if ("latitude" in value) return [value.latitude, value.longitude];
  const choices = selectedEntryOptions(value).map(({ id }) => id);
  return choices.length ? choices : null;
}

export function originalCorrectionValue(question: FormEntryQuestion, current: EntryValue | undefined,
  original: FormRecordVersionQuestionResponse | undefined, answer: FormRecordValueResponse | null | undefined,
) {
  const before = entryValueFromRecord(answer, original ?? question, original, (raw) => raw);
  return JSON.stringify(comparable(before)) !== JSON.stringify(comparable(current)) ? (answer ?? null) : undefined;
}

export function correctionDefinitionChanged(entry: FormRecordCorrection, detail: { versionNumber: number; questions: readonly FormRecordVersionQuestionResponse[] }) {
  if (entry.versionNumber !== detail.versionNumber || entry.questions.length !== detail.questions.length) return true;
  const questions = new Map(detail.questions.map((question) => [question.fieldId, question]));
  return entry.questions.some(({ type, fieldId }) => questions.get(fieldId)?.type !== type);
}

/** Una opción de catálogo puede dejar de estar disponible sin publicar otra versión del formulario. */
export function correctionOptionsChanged(entry: FormRecordCorrection, previous: Readonly<Record<string, FormRecordValueResponse | null>>) {
  return entry.questions.some(({ fieldId }) => {
    const original = previous[fieldId];
    if (!original || !("choices" in original)) return false;
    const migrated = entry.answers[fieldId];
    const available = new Set(migrated && "choices" in migrated ? migrated.choices.map(({ id }) => id) : []);
    return original.choices.some(({ id }) => !available.has(id));
  });
}
