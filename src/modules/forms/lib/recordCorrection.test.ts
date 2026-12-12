import { describe, expect, it } from "vitest";
import type { FormRecordCorrection } from "../api/types";
import { initialCorrectionDraft } from "./recordCorrection";
import { entryRowValues, serializeEntry } from "./entryProjection";

describe("corrección de una respuesta", () => {
  it("recupera decimales, ítems y referencias a adjuntos sin volver a enviarlos como archivos", () => {
    const edit: FormRecordCorrection = {
      versionId: "v2", versionNumber: 2, version: 5, name: "Visita", submitLabel: "Enviar", maxFileBytes: 300,
      questions: [
        { fieldId: "monto", type: "Number", label: "Monto", required: true },
        { fieldId: "photo", type: "Photo", label: "Foto", required: true },
        { fieldId: "items", type: "Rows", label: "Ítems", rows: { minRows: 1, maxRows: 5 }, required: false },
        { fieldId: "cantidad", type: "Number", label: "Cantidad", rowsOf: "items", required: true },
      ],
      titles: [], answers: { monto: { kind: "number", number: "1250.5" } },
      files: [{ id: "retained", name: "foto.jpg", fieldId: "photo", kind: "Image", mediaType: "image/jpeg", size: 87, hasThumbnail: true }],
      rows: [{ position: 1, values: { cantidad: { kind: "number", number: "2" } } }],
    };
    const draft = initialCorrectionDraft(edit, [], (raw) => raw.replace(".", ","));
    expect(draft.values.monto).toEqual({ kind: "decimal", canonical: "1250.5", text: "1250,5" });
    expect(draft.retained.photo[0].id).toBe("retained");
    expect(serializeEntry(edit.questions, draft.values, draft.files, entryRowValues(draft.rows), draft.retained)).toEqual({
      answers: [{ fieldId: "monto", value: "1250.5" }, { fieldId: "items", rows: [[{ fieldId: "cantidad", value: "2" }]] }],
      files: [],
    });
  });
});
