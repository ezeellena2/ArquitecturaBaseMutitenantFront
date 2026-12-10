import { describe, expect, it } from "vitest";
import type { FormDetailResponse, FormQuestionResponse } from "../api/types";
import {
  applyDraftUpdated, applyQuestionKindChange, createEmptyQuestion, isDraftDirty, keepEditsMadeWhileSaving,
  matchesSavedContentIgnoringIds, splitEditorItems, toCreateFormRequest, toQuestionInput, toUpdateDraftRequest,
  type FormDraftState, type FormQuestionDraft,
} from "./formDraft";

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

describe("identidades del editor para la lógica del formulario", () => {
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
