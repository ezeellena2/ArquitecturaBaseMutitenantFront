import type { TFunction } from "i18next";
import { describe, expect, it } from "vitest";
import type { FormQuestionResponse } from "../api/types";
import { createEmptyQuestion, draftFromFormDetail, toQuestionInput, validateFormDraft, type FormDraftState } from "./formDraft";
import { sameRecipientFilters, type RecipientFilterDraft } from "./recipientFilters";

const t = ((key: string) => key) as unknown as TFunction;
const k = "forms:formEditor.catalogQuestion.filters";

const filter = (extra: Partial<RecipientFilterDraft>): RecipientFilterDraft => ({
  localKey: "rf-1", mode: "recipient", fieldId: "f-zona", fieldName: "Zona", personDataId: "pd-zona", personDataName: "Zona",
  value: "", valueLabel: null, ...extra,
});

const draftWith = (filters: RecipientFilterDraft[]): FormDraftState => ({
  name: "Visita", prefix: "VIS", audience: "Employees", submitLabel: "Enviar",
  items: [{ itemKind: "question", question: { ...createEmptyQuestion("Catalog"), localKey: "q-1", catalogId: "cat-prov", recipientFilters: filters } }],
});

describe("filtros por destinatario en el borrador (E16 · F5)", () => {
  it("guardar un filtro sin completar marca solo lo que falta (O16)", () => {
    const { valid, errors } = validateFormDraft(draftWith([
      filter({ localKey: "rf-1", personDataId: null }),
      filter({ localKey: "rf-2", mode: "fixed", fieldId: null, personDataId: null, value: "  " }),
      filter({ localKey: "rf-3" }),
    ]), { isNew: false, prefixLocked: false }, t, String);

    expect(valid).toBe(false);
    expect(errors.byItemKey["q-1"]?.recipientFilters).toEqual({
      "rf-1": { field: undefined, personData: `${k}.personDataRequired`, value: undefined },
      "rf-2": { field: `${k}.fieldRequired`, personData: undefined, value: `${k}.valueRequired` },
    });
  });

  it("manda cada filtro con lo de su modo, y vuelve a leerlo con sus nombres", () => {
    const input = toQuestionInput({ ...createEmptyQuestion("Catalog"), catalogId: "cat-prov", recipientFilters: [
      filter({ personDataName: "Zona", value: "ignorado" }),
      filter({ localKey: "rf-2", mode: "fixed", fieldId: "f-rubro", personDataId: "pd-x", value: " r-frio " }),
    ] });
    expect(input.recipientFilters).toEqual([
      { fieldId: "f-zona", mode: "recipient", personDataId: "pd-zona", value: null },
      { fieldId: "f-rubro", mode: "fixed", personDataId: null, value: "r-frio" },
    ]);
    expect(toQuestionInput({ ...createEmptyQuestion("ShortText"), recipientFilters: [filter({})] }).recipientFilters).toBeNull();

    const saved: FormQuestionResponse = {
      fieldId: "q-f", type: "Choice", label: "Proveedor", required: true, options: [], catalogId: "cat-prov",
      recipientFilters: [{ fieldId: "f-rubro", fieldName: "Rubro", mode: "fixed", value: "r-frio", valueLabel: "Frío" }],
    } as FormQuestionResponse;
    const read = draftFromFormDetail({ name: "Visita", prefix: "VIS", audience: "Employees", submitLabel: "Enviar", questions: [saved], titles: [] } as never);
    const question = read.items[0]?.itemKind === "question" ? read.items[0].question : undefined;
    expect(question?.recipientFilters).toMatchObject([{ mode: "fixed", fieldId: "f-rubro", fieldName: "Rubro", value: "r-frio", valueLabel: "Frío" }]);
    expect(sameRecipientFilters(toQuestionInput(question!).recipientFilters, saved.recipientFilters)).toBe(true);
    expect(sameRecipientFilters([], undefined)).toBe(true);
    expect(sameRecipientFilters(input.recipientFilters, saved.recipientFilters)).toBe(false);
  });
});
