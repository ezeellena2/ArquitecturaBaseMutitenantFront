import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { bibliotecaDefinitions } from "./recorrido-usuario-biblioteca.mjs";
import { supervisorName, visitTemplateDraft } from "./test-e2e-real-biblioteca.mjs";

test("los pasos de Biblioteca conservan el orden y los títulos de los dos recorridos aprobados", async () => {
  for (const id of ["armar-una-plantilla", "usar-una-plantilla"]) {
    const design = JSON.parse(await readFile(new URL(`../docs/design/recorridos/${id}.json`, import.meta.url), "utf8"));
    const steps = bibliotecaDefinitions.filter(({ recorrido }) => recorrido === id);
    assert.deepEqual(steps.map(({ title }) => title), design.pasos.map(({ titulo }) => titulo));
  }
});

test("la plantilla de prueba enlaza catálogo y PDF por sus referencias y solo sugiere un rol", () => {
  const draft = visitTemplateDraft({ name: "Visita a cliente", titles: [] });
  const [question] = draft.questions;
  const [catalog] = draft.catalogs;
  assert.equal(draft.name, "Visita a cliente");
  assert.equal(draft.format, 1);
  assert.equal(question.catalogRef, catalog.catalogRef);
  assert.equal(catalog.items[0].fields[catalog.fields[0].id], "Centro");
  assert.deepEqual(draft.pdfDesign.sections[0].fieldIds, [question.fieldId]);
  assert.deepEqual(draft.rules[0].actions, [{ kind: "RequestApproval", roleHint: supervisorName }]);
});
