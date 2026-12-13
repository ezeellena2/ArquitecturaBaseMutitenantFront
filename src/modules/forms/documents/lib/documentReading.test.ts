import { describe, expect, it } from "vitest";
import { createEmptyQuestion } from "../../lib/formDraft";
import { acceptsReadingData, canReadQuestion, readingRequest, readingWithoutRemovedQuestions, unavailableAutoLoad } from "./documentReading";
import type { FormReading } from "../types";

const amount = { ...createEmptyQuestion("Number"), fieldId: "amount", required: true };
const account = { ...createEmptyQuestion("ShortText"), fieldId: "account", required: true };
const photo = { ...createEmptyQuestion("Document"), fieldId: "photo", required: true };
const reading: FormReading = {
  recognition: " Un comprobante de transferencia ", writtenByAi: true, duplicateFieldIds: ["amount", "account"], attachmentFieldId: "photo",
  fields: [{ fieldId: "amount", data: "amount", validations: ["Amount"] },
    { fieldId: "account", data: "originAccount", validations: ["CbuCvu"], lockedValidations: ["CbuCvu"] }],
};

describe("configuración de lectura", () => {
  it("envía los datos y reglas elegidas sin reenviar la procedencia de IA ni metadatos de candado", () => {
    const request = readingRequest(reading, [amount, account, photo]);
    expect(request).toEqual({ recognition: "Un comprobante de transferencia", duplicateFieldIds: ["amount", "account"], attachmentFieldId: "photo",
      fields: [{ fieldId: "amount", data: "amount", validations: ["Amount"] },
        { fieldId: "account", data: "originAccount", validations: ["CbuCvu"] }] });
    expect(readingWithoutRemovedQuestions(reading, [amount, account, photo]).fields[1]?.lockedValidations).toEqual(["CbuCvu"]);
  });

  it("deja de mapear lo eliminado, las preguntas del bloque, las multiselecciones y las listas dependientes", () => {
    expect(canReadQuestion({ ...account, rowsOf: "rows" })).toBe(false);
    expect(canReadQuestion({ ...account, kind: "MultiChoice" })).toBe(false);
    expect(canReadQuestion({ ...account, recipientFilters: [{ localKey: "filter", mode: "answer", fieldId: "catalogField", fieldName: null,
      personDataId: null, personDataName: null, sourceFieldId: "other", value: "", valueLabel: null }] })).toBe(false);
    expect(readingRequest(reading, [amount])).toMatchObject({ duplicateFieldIds: ["amount"], attachmentFieldId: null,
      fields: [{ fieldId: "amount", data: "amount", validations: ["Amount"] }] });
  });

  it("bloquea la carga automática ante un bloque con mínimo o un dato obligatorio sin asociación", () => {
    const block = { ...createEmptyQuestion("Rows"), rows: { minRows: 1, maxRows: 2 } };
    expect(unavailableAutoLoad([amount, account, photo], reading)).toBe(false);
    expect(unavailableAutoLoad([amount, account, photo, block], reading)).toBe(true);
    expect(unavailableAutoLoad([amount, account, { ...photo, minFiles: "2" }], reading)).toBe(true);
    expect(unavailableAutoLoad([amount, account, photo, { ...account, fieldId: "another" }], reading)).toBe(true);
  });

  it.each(["locationAddress", "contactName", "contactPhone"])("asigna %s a texto y espera el dato por chat", (data) => {
    const fields = [{ fieldId: "account", data, validations: [] }];
    const fromChat = { ...reading, fields };
    expect(acceptsReadingData(data, "ShortText")).toBe(true);
    expect(acceptsReadingData(data, "Number")).toBe(false);
    expect(readingRequest(fromChat, [account])?.fields).toEqual(fields);
    expect(readingRequest(fromChat, [{ ...account, kind: "Number" }])?.fields).toEqual([]);
    expect(unavailableAutoLoad([account], fromChat)).toBe(true);
  });
});
