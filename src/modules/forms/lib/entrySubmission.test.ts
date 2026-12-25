import type { TFunction } from "i18next";
import { expect, it } from "vitest";
import type { FormEntryQuestion } from "../api/types";
import { emptyEntryDraft, validateEntryDraft } from "./entrySubmission";

const t = ((key: string, values?: { n?: string }) => values?.n ? `${key}:${values.n}` : key) as TFunction;

/** El error de una pregunta numérica con ese valor ya leído. */
function issueOf(canonical: string, decimals?: number) {
  const question: FormEntryQuestion = { fieldId: "cantidad", type: "Number", label: "Cantidad", required: true, decimals };
  const entry = { versionId: "v1", versionNumber: 1, name: "Pedido", submitLabel: "Enviar", maxFileBytes: 1, titles: [], questions: [question] };
  const draft = { ...emptyEntryDraft(entry), values: { cantidad: { kind: "decimal" as const, text: canonical, canonical } } };
  return validateEntryDraft(entry, draft, new Set(), t).cantidad;
}

it("dice en la pregunta que el número va sin decimales, con hasta cuántos, o que es demasiado grande", () => {
  expect(issueOf("2.5")).toBe("forms:recordEntry.numberWithoutDecimals");
  expect(issueOf("2.555", 2)).toBe("forms:formEditor.logic.decimals:2");
  expect(issueOf("12345678901234567890")).toBe("forms:recordEntry.numberTooLarge:15");
  expect(issueOf("-1234567890123456.5", 1)).toBe("forms:recordEntry.numberTooLarge:15");
});

it("acepta lo mismo que el servidor: quince enteros y los ceros de más después de la coma", () => {
  expect(issueOf("999999999999999")).toBeUndefined();
  expect(issueOf("2.0")).toBeUndefined();
  expect(issueOf("-2.500", 1)).toBeUndefined();
  expect(issueOf("0")).toBeUndefined();
});
