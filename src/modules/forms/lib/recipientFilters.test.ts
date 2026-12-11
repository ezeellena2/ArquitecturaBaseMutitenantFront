import type { TFunction } from "i18next";
import { describe, expect, it } from "vitest";
import { createFormatters } from "@/shared/format/formatters";
import type { FormatState } from "@/shared/format/useFormat";
import { referenceDataFixture } from "@/test/mocks/handlers";
import type { FormDetailResponse, FormQuestionResponse } from "../api/types";
import { createEmptyQuestion, draftFromFormDetail, isDraftDirty, toQuestionInput, toUpdateDraftRequest, validateFormDraft, type FormDraftState } from "./formDraft";
import { sameRecipientFilters, writtenRecipientFilterValue, type RecipientFilterDraft } from "./recipientFilters";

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

  it("un número con decimales guardado se ve y se manda como se escribe en español, y el borrador sigue sin cambios", () => {
    const format = (culture: string) => ({
      ...createFormatters({ referenceData: referenceDataFixture(culture), culture, timeZone: "UTC", translate: (key: string) => key }),
      isLoading: false,
    }) as unknown as FormatState;
    const es = format("es-AR");
    const fixed = (value: string, valueLabel: string | null) =>
      filter({ mode: "fixed", fieldId: "f-precio", personDataId: null, personDataName: null, value, valueLabel });

    // «2.125» canónico es «2,125» en español: un solo separador de miles, que el servidor rechaza por ambiguo, no se manda.
    expect(writtenRecipientFilterValue(fixed("2.125", "2,125"), es)).toBe("2,125");
    expect(writtenRecipientFilterValue(fixed("1500.5", "1.500,5"), es)).toBe("1500,5");
    expect(writtenRecipientFilterValue(fixed("1500", "1.500"), es)).toBe("1500");
    // Un texto se muestra igual que su canónico; una fecha, una opción o sí y no no tienen forma de número; lo escrito va tal cual.
    expect(writtenRecipientFilterValue(fixed("2.125", "2.125"), es)).toBe("2.125");
    expect(writtenRecipientFilterValue(fixed("2026-03-12", "12/03/2026"), es)).toBe("2026-03-12");
    expect(writtenRecipientFilterValue(fixed("r-frio", "Frío"), es)).toBe("r-frio");
    expect(writtenRecipientFilterValue(fixed("2.125", null), es)).toBe("2.125");
    expect(writtenRecipientFilterValue(fixed("2.125", "2.125"), format("en-US"))).toBe("2.125");

    const saved = {
      name: "Visita", prefix: "VIS", audience: "Employees", submitLabel: "Enviar", version: 7, prefixLocked: false, titles: [],
      questions: [{
        fieldId: "q-f", type: "Choice", label: "Proveedor", required: true, options: [], catalogId: "cat-prov",
        recipientFilters: [{ fieldId: "f-precio", fieldName: "Precio", mode: "fixed", value: "2.125", valueLabel: "2,125" }],
      }],
    } as unknown as FormDetailResponse;
    const read = draftFromFormDetail(saved);
    // Cambiar solo el nombre vuelve a mandar el filtro como lo lee el servidor; para comparar, sigue el canónico guardado.
    const renamed = { ...read, name: "Visita técnica" };
    expect(toUpdateDraftRequest(renamed, 7, undefined, es).questions?.[0]?.recipientFilters).toEqual([
      { fieldId: "f-precio", mode: "fixed", personDataId: null, value: "2,125" },
    ]);
    expect(toUpdateDraftRequest(renamed, 7).questions?.[0]?.recipientFilters?.[0]?.value).toBe("2.125");
    expect(isDraftDirty(read, saved)).toBe(false);
  });
});

it("valida y manda solo la referencia de la pregunta anterior en un filtro answer", () => {
  const incomplete = filter({ mode: "answer", value: "" });
  const { valid, errors } = validateFormDraft(draftWith([incomplete]), { isNew: false, prefixLocked: false }, t, String);
  expect(valid).toBe(false);
  expect(errors.byItemKey["q-1"]?.recipientFilters?.["rf-1"]?.sourceQuestion).toBe(`${k}.questionRequired`);
  const sent = toUpdateDraftRequest(draftWith([{ ...incomplete, sourceFieldId: "q-zona" }]), 4);
  expect(sent.questions?.[0]?.recipientFilters).toEqual([{ fieldId: "f-zona", mode: "answer", sourceFieldId: "q-zona" }]);
});

it("incluye el alias de una pregunta nueva si otro catálogo depende de su respuesta", () => {
  const base = draftWith([]);
  const origin = { ...createEmptyQuestion("Catalog"), label: "Zona", catalogId: "cat-zonas" };
  const dependent = { ...createEmptyQuestion("Catalog"), label: "Proveedor", catalogId: "cat-prov",
    recipientFilters: [filter({ mode: "answer", sourceFieldId: origin.clientFieldId })] };
  const request = toUpdateDraftRequest({ ...base, items: [
    { itemKind: "question", question: origin }, { itemKind: "question", question: dependent },
  ] }, 4);
  expect(request.questions?.[0]?.clientFieldId).toBe(origin.clientFieldId);
  expect(request.questions?.[1]?.recipientFilters?.[0]?.sourceFieldId).toBe(origin.clientFieldId);
});
