import { describe, expect, it } from "vitest";
import type { FormLogicCondition } from "../api/types";
import { conditionMatches, evaluateVisibility, whatsappConditionReason } from "./conditions";
import { createEmptyQuestion, type FormQuestionDraft } from "./formDraft";
import { questionReferenceId } from "./formDraftLogic";

const question = (kind: FormQuestionDraft["kind"], fieldId: string): FormQuestionDraft => ({
  ...createEmptyQuestion(kind), fieldId, clientFieldId: undefined,
});

describe("Mostrar si", () => {
  const bool = question("YesNo", "bool");
  const number = question("Number", "number");
  const date = question("Date", "date");
  const photo = question("Photo", "photo");

  it("cuenta false y 0 como respondidos, compara decimales exactos y usa fechas civiles", () => {
    expect(conditionMatches({ fieldId: "bool", operator: "in", values: ["false"] }, bool, "false")).toBe(true);
    for (const empty of [undefined, "", []]) {
      expect(conditionMatches({ fieldId: "bool", operator: "unanswered", values: [] }, bool, empty)).toBe(true);
      expect(conditionMatches({ fieldId: "bool", operator: "answered", values: [] }, bool, empty)).toBe(false);
    }
    expect(conditionMatches({ fieldId: "number", operator: "answered", values: [] }, number, "0")).toBe(true);
    expect(conditionMatches({ fieldId: "number", operator: "equals", values: ["123456789012345.000001"] }, number, "123456789012345.000002")).toBe(false);
    expect(conditionMatches({ fieldId: "date", operator: "gte", values: ["2026-12-09"] }, date, "2026-12-10")).toBe(true);
  });

  it("ignora respuestas de preguntas ocultas y solo permite enlazar con preguntas anteriores", () => {
    const dependent = { ...number, visibleIf: [{ fieldId: "bool", operator: "in", values: ["true"] } satisfies FormLogicCondition] };
    const fallback = { ...question("ShortText", "fallback"), visibleIf: [{ fieldId: "number", operator: "unanswered", values: [] } satisfies FormLogicCondition] };
    const answers = new Map([["bool", "false"], ["number", "12"]]);
    expect([...evaluateVisibility([bool, dependent, fallback], answers)]).toEqual(["bool", "fallback"]);
    expect([...evaluateVisibility([bool, fallback, dependent], answers)]).toEqual(["bool"]);
  });

  it("identifica condiciones que el canal no puede aplicar sin acortar la gramática", () => {
    const text = question("LongText", "text");
    const conditional = { ...bool, visibleIf: [{ fieldId: "text", operator: "answered", values: [] } satisfies FormLogicCondition] };
    const multiple = question("MultiChoice", "multiple");
    const catalog = question("Catalog", "catalog");
    const sources = [number, date, photo, multiple, catalog, text, conditional];
    const reason = (source: FormQuestionDraft, operator: FormLogicCondition["operator"], values: string[] = []) => {
      const condition = { fieldId: questionReferenceId(source), operator, values };
      return whatsappConditionReason(source, condition, sources, 1);
    };
    expect(reason(number, "equals", ["0"])).toBe("number");
    expect(reason(number, "answered")).toBe("number");
    expect(reason(multiple, "unanswered")).toBe("multiple");
    expect(reason(date, "answered")).toBeNull();
    expect(reason(date, "lte", ["2026-12-10"])).toBe("date");
    expect(reason(photo, "answered")).toBe("file");
    expect(reason(multiple, "anyOf", ["a"])).toBe("multiple");
    expect(reason(catalog, "in", ["a", "b"])).toBe("catalogValues");
    expect(reason(conditional, "unanswered")).toBe("unansweredConditional");
    expect(whatsappConditionReason(conditional, { fieldId: "bool", operator: "answered", values: [] }, sources, 3)).toBe("chain");
  });

  it("compara el correo canónico en App, incluidos los dominios internacionalizados", () => {
    const email = question("Email", "email");
    const equals = { fieldId: "email", operator: "equals", values: ["  Cuenta@Ñandú.com.ar "] } satisfies FormLogicCondition;
    expect(conditionMatches(equals, email, "cuenta@xn--and-6ma2c.com.ar")).toBe(true);
    expect(conditionMatches(equals, email, "cuenta@ñandú.com.ar/cualquier-ruta")).toBe(false);
  });

  it("explica que WhatsApp admite presencia de correo pero no igualdad de direcciones", () => {
    const email = question("Email", "email");
    const equals = { fieldId: "email", operator: "equals", values: ["cuenta@ejemplo.com"] } satisfies FormLogicCondition;
    const answered = { fieldId: "email", operator: "answered", values: [] } satisfies FormLogicCondition;
    expect(whatsappConditionReason(email, equals, [email], 1)).toBe("email");
    expect(whatsappConditionReason(email, answered, [email], 1)).toBeNull();
  });
});
