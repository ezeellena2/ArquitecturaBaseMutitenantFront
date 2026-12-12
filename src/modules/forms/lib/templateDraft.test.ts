import { expect, it } from "vitest";
import type { PlatformTemplate } from "../api/platformTemplates";
import { createEmptyChoice, createEmptyQuestion } from "./formDraft";
import { fillTemplateIds, templateDraftBody, templateEditorValues } from "./templateDraft";

it("conserva las identidades locales que referencian condiciones y el PDF al guardar el borrador", () => {
  const seed: PlatformTemplate = { id: "20000000-0000-4000-8000-000000000002", category: { id: "20000000-0000-4000-8000-000000000003", name: "Ventas" },
    state: "Draft", hasUnpublishedChanges: true, usedByCount: 0, version: 3,
    draft: { format: 1, audience: "Employees", questions: [], titles: [], catalogs: [], rules: [] } };
  const values = templateEditorValues(seed);
  const items = fillTemplateIds([{ itemKind: "question", question: { ...createEmptyQuestion("Choice"), label: "Motivo",
    options: [{ ...createEmptyChoice(), label: "Reclamo" }] } }]);
  if (items[0]?.itemKind !== "question") throw new Error("Falta la pregunta");
  const question = items[0].question;
  const fieldId = question.fieldId!;
  const choiceId = question.options[0].choiceId!;
  values.draft.rules = [{ event: "Received", conditions: [{ fieldId, operator: "in", values: [choiceId] }],
    actions: [{ kind: "BuildPdf" }] }];
  values.draft.pdfDesign = { name: "Comprobante", style: "Classic", includeOrganizationHeader: true,
    includeApprover: false, includePhotos: false, signatures: [], sections: [{ title: "Motivo", fieldIds: [fieldId] }] };
  const saved = templateDraftBody({ ...values, items });
  expect(saved.questions[0].fieldId).toBe(fieldId);
  expect(saved.questions[0].options?.[0].choiceId).toBe(choiceId);
  expect(templateDraftBody(templateEditorValues({ ...seed, draft: saved }))).toEqual(saved);
});
