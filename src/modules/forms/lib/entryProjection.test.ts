import { describe, expect, it } from "vitest";
import type { FormEntryQuestion } from "../api/types";
import { entryProjection, serializeEntry } from "./entryProjection";
import type { EntryValues } from "./recordForm";

const q = (fieldId: string, type: FormEntryQuestion["type"], extras: Partial<FormEntryQuestion> = {}): FormEntryQuestion => ({
  fieldId, type, label: fieldId, required: false, ...extras,
});
const when = [{ fieldId: "gate", operator: "in", values: ["true"] }] satisfies FormEntryQuestion["visibleIf"];
const price = q("price", "Choice", { catalogId: "catalog", visibleIf: when,
  options: { total: 1, single: { id: "one", text: "Caño", fields: { unit: "2.205" } } } });
const questions = [
  q("gate", "YesNo"), price, q("dependent", "Choice", { catalogId: "suppliers", dependsOnFieldId: "price" }),
  q("note", "ShortText", { visibleIf: when }), q("image", "Photo", { visibleIf: when }),
  q("total", "Calculation", { calculation: { currency: "ARS", decimals: 2, tokens: [{ kind: "catalogField", fieldId: "price", catalogFieldId: "unit" }] } }),
];

describe("proyección de una carga", () => {
  it("saca preguntas, listas y adjuntos ocultos del envío aunque el borrador los conserve", () => {
    const draft: EntryValues = { gate: false, note: "texto previo", dependent: { id: "f1", text: "Proveedor" } };
    const receipt = new File(["receipt"], "recibo.jpg");
    const files = { image: [receipt] };
    expect([...entryProjection(questions, draft, files).visible]).toEqual(["gate", "total"]);
    expect(serializeEntry(questions, draft, files)).toEqual({ answers: [{ fieldId: "gate", value: false }], files: [] });
    expect(draft.note).toBe("texto previo");

    expect(serializeEntry(questions, { ...draft, gate: true }, files)).toEqual({
      answers: [
        { fieldId: "gate", value: true }, { fieldId: "price", value: "one" },
        { fieldId: "dependent", value: "f1" }, { fieldId: "note", value: "texto previo" },
      ],
      files: [{ fieldId: "image", file: receipt }],
    });
  });

  it("redondea al par el valor sellado del catálogo, propaga el dato nulo y omite la fórmula en el envío", () => {
    expect(entryProjection(questions, { gate: true }).numbers.get("total")).toBe("2.20");
    expect(entryProjection(questions, { gate: false }).numbers.get("total")).toBeNull();
    const noValue: EntryValues = { gate: true, price: { id: "one", text: "Caño", fields: { unit: null } } };
    expect(entryProjection(questions, noValue).numbers.get("total")).toBeNull();
    expect(serializeEntry(questions, noValue).answers).not.toContainEqual(expect.objectContaining({ fieldId: "total" }));
  });

  it("suma un campo calculado de los ítems, conserva el ítem vacío y excluye sus cálculos del envío", () => {
    const rowQuestions = [q("rows", "Rows"), q("units", "Number", { rowsOf: "rows" }),
      q("net", "Calculation", { rowsOf: "rows", calculation: { decimals: 2, tokens: [
        { kind: "question", fieldId: "units" }, { kind: "op", op: "*" }, { kind: "number", value: "1.5" },
      ] } }),
      q("total", "Calculation", { calculation: { decimals: 2, tokens: [{ kind: "rowSum", fieldId: "net" }] } })];
    const rows = { rows: [{ units: { kind: "decimal", text: "2,5", canonical: "2.5" } as const }, {}] };
    expect(entryProjection(rowQuestions, {}, {}, rows).numbers.get("total")).toBe("3.75");
    expect(serializeEntry(rowQuestions, {}, {}, rows).answers).toEqual([
      { fieldId: "rows", rows: [[{ fieldId: "units", value: "2.5" }], []] },
    ]);
  });
});
