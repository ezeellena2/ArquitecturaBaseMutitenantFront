import assert from "node:assert/strict";
import { test } from "node:test";
import { partsAnswers, respuestasDefinitions, respuestasPhones } from "./recorrido-usuario-respuestas.mjs";
import {
  expectedCounts, respuestasDependencies, respuestasE2ECases, respuestasE2ESteps, runRespuestasRealE2E, validateRespuestasCases,
} from "./test-e2e-real-respuestas.mjs";

test("el E2E de Respuestas corre los pasos del recorrido y la lectura de la API, en orden, y un paso por caso", () => {
  assert.deepEqual(respuestasE2ECases.map(([id]) => id), [...respuestasDefinitions.map((step) => step.id), "RES-06"]);
  const titles = respuestasE2ECases.map(([, title]) => title).join(" ");
  // La sección de la verificación: respuestas del Meta simulado de la E14, un catálogo con campos, «elegir varias» y una
  // opcional vacía, de la lista al tablero.
  for (const text of ["Meta simulado de la E14", "la lista", "el tablero", "«elegir varias»", "una opcional vacía", "campo del catálogo",
    "importado", "Excel", "lo vacío al final"]) assert.ok(titles.includes(text), text);
  const steps = respuestasE2ESteps({ page: {}, platformPage: {}, env: {}, tag: "ab12" });
  assert.deepEqual(Object.keys(steps), respuestasE2ECases.map(([id]) => id));
  for (const step of Object.values(steps)) assert.equal(typeof step, "function");
  assert.match(respuestasPhones.e2e, /^\+54911345678\d{2}$/u);
});

test("cada caso corre después de los que arman lo que usa, en la misma corrida", () => {
  validateRespuestasCases(respuestasE2ECases.map(([id]) => id));
  validateRespuestasCases(["RES-01"]);
  validateRespuestasCases(["RES-01", "RES-02", "RES-03", "RES-06"]);
  validateRespuestasCases(["RES-01", "RES-02", "RES-03", "RES-05", "RES-04"]);
  for (const cases of [[], ["RES-09"], ["RES-01", "RES-01"], ["RES-02"], ["RES-01", "RES-03"], ["RES-01", "RES-02", "RES-06"]])
    assert.throws(() => validateRespuestasCases(cases), undefined, JSON.stringify(cases));
  for (const [id, needs] of Object.entries(respuestasDependencies))
    for (const needed of needs) assert.ok(respuestasE2ECases.findIndex(([known]) => known === needed) < respuestasE2ECases.findIndex(([known]) => known === id), id);
});

test("un caso que sigue a otro que no corrió dice cuál falta", async () => {
  const steps = respuestasE2ESteps({ page: {}, platformPage: {}, env: {}, tag: "ab12" });
  await assert.rejects(steps["RES-02"](), /Revisar las respuestas/u);
  await assert.rejects(steps["RES-04"](), /Del campo a la planilla/u);
  await assert.rejects(steps["RES-06"](), /RES-03/u);
});

test("lo que espera el tablero sale de las respuestas que manda el E2E", () => {
  assert.deepEqual(expectedCounts(partsAnswers, (answer) => answer.faults), { Ruido: 2, "Pérdida de agua": 2, "No enciende": 1 });
  assert.deepEqual(expectedCounts(partsAnswers, (answer) => answer.provider), { "Abrasivos del Sur": 2, "Aceros Rosario": 2 });
});

test("casos inválidos no levantan el entorno", async () => {
  await assert.rejects(runRespuestasRealE2E({ cases: ["RES-04"] }), /RES-03/u);
  await assert.rejects(runRespuestasRealE2E({ cases: [] }), /inválidos/u);
});
