import type { FormEntry } from "../../api/types";
import { emptyEntryDraft, type EntryDraft } from "../../lib/entrySubmission";
import { entryValueFromRecord } from "../../lib/recordCorrection";
import type { EntryFiles } from "../../lib/recordForm";
import type { FormDocumentDetail, FormDocumentField } from "../types";

export function reviewedDocumentValue(field: FormDocumentField | undefined) {
  return field?.state === "Unread" ? field.current : field?.current ?? field?.proposed;
}

export function documentEntryDraft(detail: FormDocumentDetail, entry: FormEntry, formatDecimal: (canonical: string) => string): EntryDraft {
  const fields = new Map(detail.fields.map((field) => [field.fieldId, field]));
  return {
    ...emptyEntryDraft(entry),
    values: Object.fromEntries(entry.questions.filter((question) => !question.rowsOf).map((question) => {
      const source = fields.get(question.fieldId);
      return [question.fieldId, entryValueFromRecord(reviewedDocumentValue(source), question, undefined, formatDecimal)];
    })),
  };
}

export function retainedDocumentFile(detail: FormDocumentDetail): EntryFiles<{ id: string; name: string; size: number }> {
  if (!detail.attachmentFieldId || detail.attachmentBytes == null) return {};
  return { [detail.attachmentFieldId]: [{ id: detail.document.id, name: detail.document.fileName, size: detail.attachmentBytes }] };
}

export function documentEntryAvailable(detail: FormDocumentDetail) {
  return detail.document.canReview && detail.document.state === "Proposed" && !detail.isReading
    && !!detail.entry && !!detail.definitionId;
}
