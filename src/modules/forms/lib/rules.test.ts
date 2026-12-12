import { describe, expect, it } from "vitest";
import type { FormRule, FormRuleQuestion } from "../api/types";
import { conditionOperatorsForRule, fixRulePdfOrder, prepareRules, ruleMessageParts, ruleMessageQuestions } from "./rules";

const questions: FormRuleQuestion[] = [
  { fieldId: "alpha", type: "Rows", label: "Productos" },
  { fieldId: "beta", type: "YesNo", label: "¿Urgente?", rowsOf: "alpha" },
  { fieldId: "gamma", type: "Location", label: "Lugar de entrega" },
  { fieldId: "delta", type: "Photo", label: "Foto" },
];

describe("borrador de reglas", () => {
  it("usa condiciones de valor en el bloque y de presencia en Ubicación", () => {
    expect(conditionOperatorsForRule(questions[1])).toEqual(["equals"]);
    expect(conditionOperatorsForRule(questions[2])).toEqual(["answered", "unanswered", "notAsked"]);
    expect(ruleMessageQuestions(questions).map(({ fieldId }) => fieldId)).toEqual(["alpha", "gamma"]);
    expect(ruleMessageParts("Recibimos {number}. {alpha}")).toEqual([
      { text: "Recibimos " }, { key: "number" }, { text: ". " }, { key: "alpha" },
    ]);
  });

  it("arregla el orden del PDF sin desmarcar ni perder el mensaje", () => {
    const original: FormRule = { event: "Received", conditions: [], actions: [
      { kind: "NotifySubmitter", attachPdf: true, text: "Tu respuesta {number}" }, { kind: "BuildPdf" },
    ] };
    expect(prepareRules([original], questions).issues).toMatchObject([{ rule: 0, action: 0, code: "pdfBeforeAttachment" }]);
    const fixed = fixRulePdfOrder(original, 0);
    expect(fixed.actions).toEqual([original.actions[1], original.actions[0]]);
    expect(prepareRules([fixed], questions).issues).toEqual([]);
  });

  it("solo envía los datos del tipo elegido y omite las casillas de aprobación con valor por defecto", () => {
    const original: FormRule = { event: "Received", conditions: [], actions: [{ kind: "RequestApproval", roleId: "role1",
      text: "Texto de otra acción", userId: "member1", attachPdf: true, submitterMayDecide: false, rejectReasonRequired: true }] };
    const { rules, issues } = prepareRules([original], questions);
    expect(issues).toEqual([]);
    expect(rules[0].actions).toEqual([{ kind: "RequestApproval", roleId: "role1" }]);
    expect(original.actions[0].text).toBe("Texto de otra acción");
  });

  it("rechaza un dato inexistente y una pregunta de bloque como etiqueta del mensaje", () => {
    const original: FormRule = { event: "Approved", conditions: [], actions: [{ kind: "NotifySubmitter", text: "{beta}: {desconocida}" }] };
    expect(prepareRules([original], questions).issues).toMatchObject([{ rule: 0, action: 0, code: "missingQuestion" }]);
  });
});
