import { describe, expect, it } from "vitest";
import type { FormDetailResponse, FormQuestionResponse } from "../api/types";
import {
  applyDraftUpdated, applyQuestionKindChange, createEmptyQuestion, draftFromFormDetail, isDraftDirty, keepEditsMadeWhileSaving,
  matchesSavedContentIgnoringIds, reconcileDraftWithFresh, splitEditorItems, toCreateFormRequest, toQuestionInput, toUpdateDraftRequest,
  type FormDraftState, type FormQuestionDraft,
} from "./formDraft";
import { evaluateVisibility } from "./conditions";
import { questionReferenceId } from "./formDraftLogic";

const motivo: FormQuestionDraft = {
  localKey: "q1", fieldId: null, kind: "Choice", catalogMultiple: false, label: "Motivo", help: "", required: false,
  maxLength: "", decimals: "", minSelections: "", maxSelections: "", catalogId: null, catalogName: null, presentation: null,
  options: [{ localKey: "o1", choiceId: null, label: "Seguimiento" }],
};

const sent: FormDraftState = {
  name: "Visita",
  prefix: "VIS",
  audience: "Employees",
  submitLabel: "Enviar",
  items: [
    { itemKind: "question", question: motivo },
    { itemKind: "title", title: { localKey: "t1", titleId: null, text: "Resultado" } },
  ],
};

const saved: FormDraftState = {
  ...sent,
  items: [
    { itemKind: "question", question: { ...motivo, fieldId: "q-motivo", options: [{ localKey: "o1", choiceId: "c-seg", label: "Seguimiento" }] } },
    { itemKind: "title", title: { localKey: "t1", titleId: "t-res", text: "Resultado" } },
  ],
};

describe("keepEditsMadeWhileSaving", () => {
  it("sin cambios desde el clic queda lo guardado", () => {
    expect(keepEditsMadeWhileSaving(sent, sent, saved)).toBe(saved);
  });

  it("con cambios conserva lo escrito y toma las identidades por clave local, aunque se hayan movido o agregado", () => {
    const current: FormDraftState = {
      ...sent,
      name: "Visita técnica",
      items: [
        { itemKind: "title", title: { localKey: "t1", titleId: null, text: "Resultado" } },
        {
          itemKind: "question",
          question: {
            ...motivo,
            label: "Motivo de la visita",
            options: [...motivo.options, { localKey: "o2", choiceId: null, label: "Cobranza" }],
          },
        },
      ],
    };
    const kept = keepEditsMadeWhileSaving(current, sent, saved);
    expect(kept.name).toBe("Visita técnica");
    expect(kept.items[0]).toEqual({ itemKind: "title", title: { localKey: "t1", titleId: "t-res", text: "Resultado" } });
    const keptQuestion = kept.items[1];
    expect(keptQuestion?.itemKind === "question" && keptQuestion.question).toMatchObject({
      fieldId: "q-motivo",
      label: "Motivo de la visita",
      options: [{ localKey: "o1", choiceId: "c-seg" }, { localKey: "o2", choiceId: null, label: "Cobranza" }],
    });
  });

  it("si la pregunta cambió de tipo mientras se guardaba, es otra: no vuelve a tomar los ids de lo guardado", () => {
    const savedQuestion = saved.items[0]!.itemKind === "question" ? saved.items[0]!.question : motivo;
    const changedType = (sentDraft: FormDraftState, from: FormQuestionDraft): FormDraftState => ({
      ...sentDraft,
      items: [{ itemKind: "question", question: applyQuestionKindChange(from, "MultiChoice") }, sentDraft.items[1]!],
    });

    // Una pregunta nueva (viajó sin id) y una ya guardada (viajó con el suyo): las dos pasan a «Elegir varias».
    for (const [sentDraft, before] of [[sent, motivo], [saved, savedQuestion]] as const) {
      const kept = keepEditsMadeWhileSaving(changedType(sentDraft, before), sentDraft, saved);
      const keptQuestion = kept.items[0];
      expect(keptQuestion?.itemKind === "question" && keptQuestion.question).toMatchObject({
        kind: "MultiChoice",
        fieldId: null,
        options: [{ localKey: "o1", choiceId: null }],
      });
      expect(kept.items[1]).toEqual(saved.items[1]);
    }
  });
});

describe("preguntas de archivo", () => {
  it("envía el origen y el rango de fotos y deriva la obligatoriedad", () => {
    const photo = applyQuestionKindChange(motivo, "Photo");
    expect(toQuestionInput({ ...photo, photoSource: "CameraOnly", minFiles: "2", maxFiles: "4" })).toMatchObject({
      type: "Photo", photoSource: "CameraOnly", minFiles: 2, maxFiles: 4, required: true,
    });
    expect(toQuestionInput({ ...photo, minFiles: "0" }).required).toBe(false);
  });

  it("el documento tiene rango propio y no envía un origen de cámara", () => {
    const photo = { ...applyQuestionKindChange(motivo, "Photo"), photoSource: "CameraOnly" as const };
    expect(toQuestionInput(applyQuestionKindChange(photo, "Document"))).toMatchObject({
      type: "Document", minFiles: 0, maxFiles: 1, required: false,
    });
    expect(toQuestionInput(applyQuestionKindChange(photo, "Document")).photoSource).toBeUndefined();
  });
});

describe("visibilidad al convertir una pregunta a Cálculo", () => {
  it("quita solo la condición de la pregunta convertida al guardar y muestra su cálculo sin respuesta de origen", () => {
    const source = { ...createEmptyQuestion(), fieldId: "origen", clientFieldId: undefined };
    const visibleIf = [{ fieldId: source.fieldId, operator: "answered" as const, values: [] }];
    const original = { ...createEmptyQuestion(), fieldId: "original", visibleIf };
    const other = applyQuestionKindChange({ ...createEmptyQuestion(), visibleIf }, "LongText");
    const converted = { ...applyQuestionKindChange(original, "Calculation"), calculation: {
      decimals: 0, tokens: [{ kind: "number" as const, value: "42" }],
    } };
    const questions = [source, converted, other];
    const request = toUpdateDraftRequest({ ...sent, items: questions.map((question) => ({ itemKind: "question", question })) }, 1);
    expect.soft(request.questions?.[1]).toMatchObject({ type: "Calculation", calculation: converted.calculation });
    expect.soft(request.questions?.[1]?.visibleIf).toBeUndefined();
    expect.soft(request.questions?.[2]?.visibleIf).toEqual(visibleIf);
    expect.soft(evaluateVisibility(questions, new Map())).toEqual(new Set([source.fieldId, questionReferenceId(converted)]));
    expect(original.visibleIf).toEqual(visibleIf);
  });

  it("conserva una condición histórica de un cálculo al releer y guardar el borrador", () => {
    const visibleIf = [{ fieldId: "origen", operator: "answered" as const, values: [] }];
    const detail: FormDetailResponse = {
      ...sent, id: "form", titles: [], version: 2, prefixLocked: false, activeVersion: null,
      modifiedAtUtc: "2026-10-01T00:00:00Z", canManage: true, canPublish: true, hasConnectedNumber: true, hasRecords: false,
      questions: [
        { fieldId: "origen", type: "ShortText", label: "Origen", required: false, options: [] },
        { fieldId: "total", type: "Calculation", label: "Total", required: false, options: [], visibleIf,
          calculation: { decimals: 0, tokens: [{ kind: "number", value: "42" }] } },
      ],
    };
    const draft = draftFromFormDetail(detail);
    const questions = draft.items.flatMap((item) => item.itemKind === "question" ? [item.question] : []);
    expect(toUpdateDraftRequest(draft, detail.version).questions?.[1]?.visibleIf).toEqual(visibleIf);
    expect(evaluateVisibility(questions, new Map()).has("total")).toBe(false);
    expect(evaluateVisibility(questions, new Map([["origen", "Contestada"]])).has("total")).toBe(true);
  });
});

describe("identidades del editor para la lógica del formulario", () => {
  it("reasigna todas las referencias de las preguntas recreadas y conserva los alias al recibir otro 409", () => {
    const question = (fieldId: string, type: FormQuestionResponse["type"], extra: Partial<FormQuestionResponse> = {}): FormQuestionResponse => ({
      fieldId, type, label: fieldId, required: false, options: [], ...extra,
    });
    const choice = question("published-choice", "Choice", {
      options: [{ choiceId: "published-option", label: "Sí" }, { choiceId: "unused-option", label: "No" }],
    });
    const catalog = question("published-catalog", "Choice", { catalogId: "catalog" });
    const block = question("published-block", "Rows", { rows: { minRows: 0, maxRows: 3 } });
    const quantity = question("published-quantity", "Number", { rowsOf: block.fieldId });
    const fee = question("fee", "Number");
    const conditions = question("condition", "ShortText", { visibleIf: [
      { fieldId: choice.fieldId, operator: "in", values: ["published-option"] },
      { fieldId: catalog.fieldId, operator: "in", values: ["catalog-option"] },
    ] });
    const total = question("total", "Calculation", { calculation: { decimals: 0, tokens: [
      { kind: "rowSum", fieldId: quantity.fieldId }, { kind: "op", op: "+" },
      { kind: "catalogField", fieldId: catalog.fieldId, catalogFieldId: "catalog-amount" },
      { kind: "op", op: "+" }, { kind: "question", fieldId: fee.fieldId },
    ] } });
    const initial: FormDetailResponse = {
      ...sent, id: "form", questions: [choice, catalog, conditions, block, quantity, fee, total], titles: [], version: 1,
      prefixLocked: true, activeVersion: { id: "v1", number: 1, publishedAtUtc: "2026-10-01T00:00:00Z" },
      modifiedAtUtc: "2026-10-01T00:00:00Z", canManage: true, canPublish: true, hasConnectedNumber: true, hasRecords: false,
    };
    const fresh = { ...initial, questions: [conditions, fee, total], version: 2 };
    const draft = draftFromFormDetail(initial);
    const localNumber = createEmptyQuestion("Number");
    const localNote = { ...createEmptyQuestion(), visibleIf: [{ fieldId: localNumber.clientFieldId!, operator: "answered" as const, values: [] }] };
    const reconciled = reconcileDraftWithFresh({ ...draft, items: [
      ...draft.items, { itemKind: "question", question: localNumber }, { itemKind: "question", question: localNote },
    ] }, fresh);
    const request = toUpdateDraftRequest(reconciled, fresh.version);
    const [newChoice, newCatalog, keptConditions, newBlock, newQuantity, keptFee, keptTotal, newLocalNumber, newLocalNote] = request.questions!;
    const recreated = [newChoice!, newCatalog!, newBlock!, newQuantity!];
    expect(recreated.map((source) => source.fieldId)).toEqual([null, null, null, null]);
    for (const [index, source] of recreated.entries()) {
      expect(source.clientFieldId).toMatch(/^[a-f0-9-]{36}$/);
      expect(source.clientFieldId).not.toBe([choice, catalog, block, quantity][index]!.fieldId);
    }
    expect(new Set(recreated.map((source) => source.clientFieldId)).size).toBe(4);
    const option = newChoice!.options![0]!;
    expect(option).toMatchObject({ choiceId: null, clientChoiceId: expect.stringMatching(/^[a-f0-9-]{36}$/) });
    expect(option.clientChoiceId).not.toBe("published-option");
    expect(newChoice!.options?.[1]).toEqual({ choiceId: null, label: "No" });
    expect(keptConditions!.visibleIf).toEqual([
      { fieldId: newChoice!.clientFieldId, operator: "in", values: [option.clientChoiceId] },
      { fieldId: newCatalog!.clientFieldId, operator: "in", values: ["catalog-option"] },
    ]);
    expect(newQuantity!.rowsOf).toBe(newBlock!.clientFieldId);
    expect(keptTotal!.calculation!.tokens).toEqual([
      { kind: "rowSum", fieldId: newQuantity!.clientFieldId }, { kind: "op", op: "+" },
      { kind: "catalogField", fieldId: newCatalog!.clientFieldId, catalogFieldId: "catalog-amount" },
      { kind: "op", op: "+" }, { kind: "question", fieldId: fee.fieldId },
    ]);
    expect(keptConditions!.fieldId).toBe(conditions.fieldId);
    expect(keptFee).toMatchObject({ fieldId: fee.fieldId, label: fee.label });
    expect(keptTotal!.fieldId).toBe(total.fieldId);
    expect(newLocalNumber!.clientFieldId).toBe(localNumber.clientFieldId);
    expect(newLocalNote!.visibleIf).toEqual(localNote.visibleIf);
    const newest = { ...fresh, version: 3 };
    expect(toUpdateDraftRequest(reconcileDraftWithFresh(reconciled, newest), newest.version)).toEqual({ ...request, version: 3 });
  });

  it("manda solo los aliases necesarios y usa las identidades definitivas después de un guardado", () => {
    const choice = { ...createEmptyQuestion("Choice"), label: "Estado" };
    const note = { ...createEmptyQuestion(), label: "Detalle", visibleIf: [{ fieldId: choice.clientFieldId!, operator: "in" as const, values: [choice.options[0]!.clientChoiceId!] }] };
    const rows = { ...createEmptyQuestion("Rows"), label: "Productos", rows: { minRows: 0, maxRows: 10 } };
    const number = { ...createEmptyQuestion("Number"), label: "Unidades", rowsOf: rows.clientFieldId! };
    const calculation = { ...createEmptyQuestion("Calculation"), label: "Total", calculation: {
      decimals: 0, tokens: [
        { kind: "rowSum" as const, fieldId: number.clientFieldId! }, { kind: "op" as const, op: "+" as const },
        { kind: "number" as const, value: "2.50" },
      ],
    } };
    const questions = [choice, note, rows, number, calculation];
    const draft: FormDraftState = { ...sent, items: questions.map((question) => ({ itemKind: "question", question })) };
    const create = toCreateFormRequest(draft);
    const update = toUpdateDraftRequest(draft, 1);
    expect(update.questions).toEqual(create.questions);
    expect(update.questions?.map((question) => question.clientFieldId)).toEqual([
      choice.clientFieldId, undefined, rows.clientFieldId, number.clientFieldId, undefined,
    ]);
    expect(update.questions?.[0]?.options?.map((option) => option.clientChoiceId)).toEqual([choice.options[0]!.clientChoiceId, undefined]);
    expect(update.questions?.[1]?.visibleIf?.[0]).toMatchObject({ fieldId: choice.clientFieldId, values: [choice.options[0]!.clientChoiceId] });
    expect(update.questions?.[3]?.rowsOf).toBe(rows.clientFieldId);

    const result = update.questions!.map(({ clientFieldId: _alias, ...question }, index): FormQuestionResponse => ({
      ...question,
      fieldId: `field-${index}`,
      type: question.type!, label: question.label!, required: question.required!,
      presentation: null, recipientFilters: null,
      options: question.options!.map((option, i) => ({ choiceId: `choice-${i}`, label: option.label! })),
    }));
    result[1]!.visibleIf = [{ fieldId: "field-0", operator: "in", values: ["choice-0"] }];
    result[3]!.rowsOf = "field-2";
    result[4]!.calculation = { decimals: 0, tokens: [
      { kind: "rowSum", fieldId: "field-3" }, { kind: "op", op: "+" }, { kind: "number", value: "2.5" },
    ] };
    const fresh: FormDetailResponse = {
      id: "form", version: 2, name: draft.name, prefix: draft.prefix, audience: draft.audience, submitLabel: draft.submitLabel,
      questions: result, titles: [], prefixLocked: false, modifiedAtUtc: "2026-10-01T00:00:00Z", canManage: true,
      canPublish: true, hasConnectedNumber: true, hasRecords: false,
    };
    expect(matchesSavedContentIgnoringIds(update, fresh)).toBe(true);
    const different = { ...result[4]!, calculation: { ...result[4]!.calculation, tokens: [
      ...result[4]!.calculation.tokens.slice(0, 2), { kind: "number" as const, value: "2.51" },
    ] } };
    expect(matchesSavedContentIgnoringIds(update, { ...fresh, questions: [...result.slice(0, 4), different] })).toBe(false);
    const { nextDraft } = applyDraftUpdated(draft, fresh, update, fresh);
    expect(splitEditorItems(nextDraft.items).questions.map((question) => question.localKey)).toEqual(questions.map((question) => question.localKey));
    expect(isDraftDirty(nextDraft, fresh)).toBe(false);
    const nextRequest = toUpdateDraftRequest(nextDraft, fresh.version);
    expect(nextRequest.questions?.map((question) => question.clientFieldId)).toEqual([undefined, undefined, undefined, undefined, undefined]);
    expect(nextRequest.questions?.[1]?.visibleIf).toEqual(result[1]!.visibleIf);
    expect(nextRequest.questions?.[3]?.rowsOf).toBe(result[3]!.rowsOf);
    expect(nextRequest.questions?.[4]?.calculation).toEqual(result[4]!.calculation);

    const editedWhileSaving: FormDraftState = { ...draft, items: [...draft.items.slice(0, 1), { itemKind: "question", question: { ...note, label: "Detalle agregado durante el guardado" } }, ...draft.items.slice(2)] };
    const kept = toUpdateDraftRequest(keepEditsMadeWhileSaving(editedWhileSaving, draft, nextDraft), fresh.version);
    expect(kept.questions?.[1]).toMatchObject({ label: "Detalle agregado durante el guardado", visibleIf: result[1]!.visibleIf });
    expect(matchesSavedContentIgnoringIds(kept, fresh)).toBe(false);
  });
});

it("persiste la elección de canal del borrador y envía false al volver a WhatsApp", () => {
  const form: FormDetailResponse = {
    id: "f-visita", name: "Visita", prefix: "VIS", audience: "Employees", submitLabel: "Enviar",
    questions: [], titles: [], appOnly: true, version: 4, prefixLocked: false, canManage: true, canPublish: true,
    hasConnectedNumber: true, hasRecords: false, modifiedAtUtc: "2026-12-11T12:00:00Z",
  };
  const draft = draftFromFormDetail(form);
  expect(draft.appOnly).toBe(true);
  expect(toUpdateDraftRequest(draft, 4).appOnly).toBe(true);
  expect(toUpdateDraftRequest({ ...draft, appOnly: false }, 4).appOnly).toBe(false);
  expect(isDraftDirty({ ...draft, appOnly: false }, form)).toBe(true);
});
