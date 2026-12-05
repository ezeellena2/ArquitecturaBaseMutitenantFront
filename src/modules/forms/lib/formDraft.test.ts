import { describe, expect, it } from "vitest";
import { applyQuestionKindChange, keepEditsMadeWhileSaving, type FormDraftState, type FormQuestionDraft } from "./formDraft";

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
