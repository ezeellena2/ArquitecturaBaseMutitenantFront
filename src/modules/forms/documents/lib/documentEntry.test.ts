import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import type { FormEntry } from "../../api/types";
import { emptyEntryDraft, validateEntryDraft } from "../../lib/entrySubmission";
import { serializeEntry } from "../../lib/entryProjection";
import type { FormDocumentDetail } from "../types";
import { documentEntryDraft, retainedDocumentFile } from "./documentEntry";

const attachmentId = "00000000-0000-4000-8000-000000000011";
const amountId = "00000000-0000-4000-8000-000000000012";
const entry: FormEntry = {
  versionId: "00000000-0000-4000-8000-000000000013", versionNumber: 7, name: "Formulario",
  submitLabel: "Enviar", maxFileBytes: 1048576, titles: [],
  questions: [{ fieldId: attachmentId, label: "Original", required: true, type: "Document", minFiles: 1, maxFiles: 1 },
    { fieldId: amountId, label: "Monto", required: true, type: "Number", decimals: 2 }],
};
const detail: FormDocumentDetail = {
  document: { id: "00000000-0000-4000-8000-000000000010", fileName: "original.pdf", mediaType: "application/pdf",
    state: "Proposed", version: 7, receivedAtUtc: "2026-12-10T13:45:00Z", canReview: true,
    sender: { kind: "Contact" } },
  fields: [{ fieldId: amountId, label: "Monto", current: { kind: "number", number: "50.20" }, state: "Read", validationCodes: [] }],
  candidateForms: [], entry, isReading: false, requiresEntry: true, attachmentFieldId: attachmentId, attachmentBytes: 8192,
};

describe("pasar un documento al formulario", () => {
  it("precarga lo leído y cuenta el original para el mínimo sin enviar otra copia", () => {
    const t = ((key: string) => key) as TFunction;
    const draft = documentEntryDraft(detail, entry, (number) => number.replace(".", ","));
    expect(draft.values[amountId]).toMatchObject({ canonical: "50.20", text: "50,20" });
    const retained = retainedDocumentFile(detail);
    const normalDraft = emptyEntryDraft(entry);
    expect(validateEntryDraft(entry, normalDraft, new Set(), t)).toHaveProperty(attachmentId);
    expect(validateEntryDraft(entry, draft, new Set(), t, retained)).toEqual({});
    expect(serializeEntry(entry.questions, draft.values, draft.files, {}, retained)).toEqual({
      answers: [{ fieldId: amountId, value: "50.20" }], files: [],
    });
  });

  it("no repone un valor leído que la persona borró durante la revisión", () => {
    const cleared: FormDocumentDetail = { ...detail, fields: [{ fieldId: amountId, label: "Monto", state: "Unread",
      proposed: { kind: "number", number: "50.20" }, current: null, validationCodes: [] }] };
    const draft = documentEntryDraft(cleared, entry, (number) => number.replace(".", ","));
    expect(serializeEntry(entry.questions, draft.values, draft.files, {}, retainedDocumentFile(cleared)).answers).toEqual([]);
  });
});
