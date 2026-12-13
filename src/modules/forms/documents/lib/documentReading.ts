import type { FormQuestionType } from "../../api/types";
import type { FormQuestionDraft, FormQuestionKind } from "../../lib/formDraft";
import type { FormReading, FormReadingInput, FormReadingValidation } from "../types";

const chatPrefillData = ["locationAddress", "contactName", "contactPhone"] as const;

export const readingData = ["originBank", "originAccount", "originHolder", "originTaxId", "destinationBank", "destinationAccount",
  "destinationHolder", "destinationTaxId", "amount", "currency", "date", "time", "operationNumber", "concept", ...chatPrefillData] as const;

export function isChatPrefillData(data: string) {
  return chatPrefillData.some((source) => source === data);
}

export function acceptsReadingData(data: string, type: FormQuestionKind) {
  return !isChatPrefillData(data) || type === "ShortText" || type === "LongText";
}

export function readingQuestionId(question: Pick<FormQuestionDraft, "fieldId" | "clientFieldId">) {
  return question.fieldId ?? question.clientFieldId ?? "";
}

const extractionTypes: ReadonlySet<FormQuestionType> = new Set(["ShortText", "LongText", "Number", "Date", "YesNo", "Email", "Choice"]);

export function canReadQuestion(question: FormQuestionDraft) {
  return !question.rowsOf && !question.visibleIf?.length && !question.recipientFilters?.some(({ mode }) => mode === "answer") && (question.kind === "Catalog" ? !question.catalogMultiple : extractionTypes.has(question.kind));
}

export function canAttachOriginal(question: FormQuestionDraft) {
  return !question.rowsOf && !question.visibleIf?.length && !question.recipientFilters?.some(({ mode }) => mode === "answer")
    && (question.kind === "Document" || question.kind === "Photo");
}

export function validationsFor(type: FormQuestionType): readonly FormReadingValidation[] {
  switch (type) {
    case "ShortText":
    case "LongText": return ["CbuCvu", "TaxId", "BankFromAccount"];
    case "Choice": return ["BankFromAccount"];
    case "Number": return ["Amount"];
    case "Date": return ["Date"];
    default: return [];
  }
}

export function emptyDocumentReading(): FormReading {
  return { recognition: "", writtenByAi: false, fields: [], duplicateFieldIds: [] };
}

export function readingWithoutRemovedQuestions(reading: FormReading, questions: readonly FormQuestionDraft[]): FormReading {
  const types = new Map(questions.filter(canReadQuestion).map((question) => [readingQuestionId(question), question.kind]));
  const fields = reading.fields.filter(({ fieldId, data }) => {
    const type = types.get(fieldId);
    return type !== undefined && acceptsReadingData(data, type);
  });
  const mappedIds = new Set(fields.map(({ fieldId }) => fieldId));
  return { ...reading, recognition: reading.recognition.trim(), fields,
    duplicateFieldIds: reading.duplicateFieldIds.filter((id) => mappedIds.has(id)),
    attachmentFieldId: questions.some((question) => canAttachOriginal(question) && readingQuestionId(question) === reading.attachmentFieldId)
      ? reading.attachmentFieldId : null };
}

export function readingRequest(reading: FormReading | null, questions: readonly FormQuestionDraft[]): FormReadingInput | null {
  if (!reading) return null;
  const { recognition, fields, duplicateFieldIds, attachmentFieldId } = readingWithoutRemovedQuestions(reading, questions);
  return { recognition, duplicateFieldIds, attachmentFieldId,
    fields: fields.map(({ fieldId, data, validations, catalogMatch }) => ({ fieldId, data, validations, ...(catalogMatch && { catalogMatch }) })) };
}

export function unavailableAutoLoad(questions: readonly FormQuestionDraft[], reading: FormReading) {
  const mapped = new Set(reading.fields.filter(({ data }) => !isChatPrefillData(data)).map(({ fieldId }) => fieldId));
  return questions.some((question) => {
    if (question.rowsOf || question.kind === "Calculation") return false;
    if (question.kind === "Rows") return (question.rows?.minRows ?? 0) > 0;
    const minimumFiles = Number(question.minFiles ?? 0);
    if (minimumFiles > 1) return true;
    if (question.required || minimumFiles > 0) {
      const id = readingQuestionId(question);
      return !mapped.has(id) && reading.attachmentFieldId !== id;
    }
    return false;
  });
}
