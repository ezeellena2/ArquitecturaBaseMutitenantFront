import assert from "node:assert/strict";
import { test } from "node:test";
import { formulariosPhones, questionTypeLabels } from "./recorrido-usuario-formularios.mjs";
import {
  e2eForm, englishFlowTexts, flowIdentifiesForm, formulariosDependencies, formulariosE2ECases, formulariosE2ESteps, runFormulariosRealE2E,
  validateFormulariosCases,
} from "./test-e2e-real-formularios.mjs";

// §6.4: con el id de Meta el formulario sale por flow_id y sin nombre (el canal de prueba siempre devuelve un id); sin id, por
// el nombre de la publicación. FOR-02 leía flowName como si siempre viniera.
test("el formulario que sale se reconoce por su id de Meta sin nombre o, sin id, por el nombre publicado", () => {
  assert.equal(flowIdentifiesForm({ flowId: "1234567890", flowName: null }, "Visita a cliente"), true);
  assert.equal(flowIdentifiesForm({ flowId: null, flowName: "Visita a cliente · v1 · ab63a1f9" }, "Visita a cliente"), true);
  assert.equal(flowIdentifiesForm({ flowId: "1234567890", flowName: "Visita a cliente · v1" }, "Visita a cliente"), false);
  assert.equal(flowIdentifiesForm({ flowId: null, flowName: "Otro · v1" }, "Visita a cliente"), false);
  assert.equal(flowIdentifiesForm({ flowId: "", flowName: null }, "Visita a cliente"), false);
});

test("el E2E de Formularios tiene los casos de la fila «E2E real y recorrido» de la §10 de la E14, en orden, y un paso por caso", () => {
  assert.deepEqual(formulariosE2ECases.map(([id]) => id), ["FOR-01", "FOR-02", "FOR-03", "FOR-04", "FOR-05", "FOR-06", "FOR-07"]);
  const titles = formulariosE2ECases.map(([, title]) => title).join(" ");
  // La fila: los siete tipos, publicar contra el canal de prueba, una cuenta en inglés, responder y recargar, un catálogo en
  // «elegir varias», una opción dada de baja antes de responder, la red cortada al publicar y la vista oficial.
  for (const text of ["siete tipos", "publicarlo en el canal de prueba", "cuenta en inglés", "como está escrito", "textos del sistema, en inglés",
    "tras recargar", "catálogo", "«elegir varias»", "dada de baja antes de responder", "Mandar de nuevo", "Cortar la red al publicar",
    "la pantalla relee", "«Repetir el mismo intento» publica una sola versión", "vista oficial", "sin ir a Meta"]) assert.ok(titles.includes(text), text);
  const steps = formulariosE2ESteps({ page: {}, browser: {}, env: {}, org: async () => ({}), tag: "ab12" });
  assert.deepEqual(Object.keys(steps), formulariosE2ECases.map(([id]) => id));
  for (const step of Object.values(steps)) assert.equal(typeof step, "function");
});

test("cada caso corre después de los que arman lo que usa, en la misma corrida", () => {
  validateFormulariosCases(formulariosE2ECases.map(([id]) => id));
  validateFormulariosCases(["FOR-01"]);
  validateFormulariosCases(["FOR-01", "FOR-06", "FOR-07"]);
  validateFormulariosCases(["FOR-01", "FOR-02", "FOR-04", "FOR-05"]);
  for (const cases of [[], ["FOR-09"], ["FOR-01", "FOR-01"], ["FOR-03"], ["FOR-02", "FOR-01"], ["FOR-01", "FOR-05"], ["FOR-07"]])
    assert.throws(() => validateFormulariosCases(cases), undefined, JSON.stringify(cases));
  for (const [id, needs] of Object.entries(formulariosDependencies))
    for (const needed of needs) assert.ok(formulariosE2ECases.findIndex(([known]) => known === needed) < formulariosE2ECases.findIndex(([known]) => known === id), id);
});

test("un caso que sigue a otro que no corrió dice cuál falta", async () => {
  const steps = formulariosE2ESteps({ page: {}, browser: {}, env: {}, org: async () => ({}), tag: "ab12" });
  await assert.rejects(steps["FOR-02"](), /FOR-01/u);
  await assert.rejects(steps["FOR-06"](), /FOR-01/u);
  await assert.rejects(steps["FOR-07"](), /FOR-01/u);
});

test("el formulario del E2E tiene los siete tipos una vez cada uno, un título y lo que piden los textos en inglés", () => {
  assert.deepEqual(e2eForm.questions.map((question) => question.type).sort(), Object.keys(questionTypeLabels).filter((type) => type !== "Catalog").sort());
  assert.equal(e2eForm.questions.length, 7, "«Ver las 7 respuestas»; con «Motivo», 8.");
  assert.ok(e2eForm.title.length > 0);
  assert.equal(e2eForm.audience, "Both", "Se manda a un cliente.");
  assert.equal(e2eForm.questions.find((question) => question.type === "Number").decimals, "2", "Lo que dice «up to 2 decimals».");
  assert.equal(e2eForm.questions.find((question) => question.type === "MultiChoice").max, "2", "Lo que dice «Choose up to 2».");
  // Sin ayuda: con ayuda, WhatsApp no lleva la del sistema (sys_num, sys_multi).
  assert.ok(e2eForm.questions.every((question) => question.help === undefined));
  assert.ok(e2eForm.questions.some((question) => question.type === "LongText" && question.required === undefined), "Una queda «Sin respuesta».");
});

test("los textos del sistema en inglés son los de WhatsAppTexts.en y el teléfono es de la fixture", () => {
  assert.equal(englishFlowTexts.message("Visita a cliente"), "Complete the form “Visita a cliente”.");
  assert.equal(englishFlowTexts.cta, "Open form");
  assert.equal(englishFlowTexts.numberHelp, "No thousands separator; up to 2 decimals with a dot");
  assert.equal(englishFlowTexts.chooseUpTo(2), "Choose up to 2");
  assert.deepEqual(englishFlowTexts.yesNo, [{ id: "true", title: "Yes" }, { id: "false", title: "No" }]);
  assert.match(formulariosPhones.e2e, /^\+54911345678\d{2}$/u);
});

test("casos inválidos no levantan el entorno", async () => {
  await assert.rejects(runFormulariosRealE2E({ cases: ["FOR-04"] }), /FOR-02/u);
  await assert.rejects(runFormulariosRealE2E({ cases: [] }), /inválidos/u);
});
