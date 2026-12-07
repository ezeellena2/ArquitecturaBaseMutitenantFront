import assert from "node:assert/strict";
import { test } from "node:test";
import { cicloDeVidaDefinitions, cicloDeVidaPhones } from "./recorrido-usuario-ciclo-de-vida.mjs";
import {
  cicloDeVidaDependencies, cicloDeVidaE2ECases, cicloDeVidaE2EOrganization, cicloDeVidaE2ESteps, expectedReactivatedRow, reactivatedRow,
  runCicloDeVidaRealE2E, validateCicloDeVidaCases,
} from "./test-e2e-real-ciclo-de-vida.mjs";

test("el E2E del ciclo de vida corre los pasos del recorrido y la lectura de la API, en orden, y un paso por caso", () => {
  assert.deepEqual(cicloDeVidaE2ECases.map(([id]) => id), [...cicloDeVidaDefinitions.map((step) => step.id), "CIC-06"]);
  const titles = cicloDeVidaE2ECases.map(([, title]) => title).join(" ");
  // La sección de la verificación: dar de baja con un envío abierto y responderlo; reactivar, con versión nueva y la
  // numeración siguiente; borrar un borrador y un publicado sin respuestas; copiar uno con catálogo y filtro, y publicar la copia.
  for (const text of ["Dar de baja", "con un envío abierto", "Responder el envío abierto", "Reactivar con la versión 2", "numeración siguiente",
    "Borrar un borrador y un publicado sin respuestas", "Copiar", "un catálogo y un filtro", "publicar la copia", "prefijo queda reservado"])
    assert.ok(titles.includes(text), text);
  const steps = cicloDeVidaE2ESteps({ page: {}, platformPage: {}, env: {}, tag: "ab12" });
  assert.deepEqual(Object.keys(steps).filter((key) => key.startsWith("CIC-")), cicloDeVidaE2ECases.map(([id]) => id));
  for (const step of Object.values(steps)) assert.equal(typeof step, "function");
  assert.equal(cicloDeVidaE2EOrganization, "Empresa E2E");
  assert.match(cicloDeVidaPhones.e2e, /^\+54911345678\d{2}$/u);
  assert.notEqual(cicloDeVidaPhones.e2e, cicloDeVidaPhones[1440]);
  assert.notEqual(cicloDeVidaPhones.e2e, cicloDeVidaPhones[390]);
});

test("cada caso corre después de los que arman lo que usa, en la misma corrida", () => {
  validateCicloDeVidaCases(cicloDeVidaE2ECases.map(([id]) => id));
  validateCicloDeVidaCases(["CIC-01"]);
  validateCicloDeVidaCases(["CIC-05"]);
  validateCicloDeVidaCases(["CIC-01", "CIC-02"]);
  validateCicloDeVidaCases(["CIC-05", "CIC-01", "CIC-02", "CIC-03", "CIC-04", "CIC-06"]);
  for (const cases of [[], ["CIC-07"], ["CIC-01", "CIC-01"], ["CIC-02"], ["CIC-01", "CIC-03"], ["CIC-01", "CIC-02", "CIC-04"],
    ["CIC-01", "CIC-02", "CIC-03", "CIC-04", "CIC-06"], ["CIC-05", "CIC-06"]])
    assert.throws(() => validateCicloDeVidaCases(cases), undefined, JSON.stringify(cases));
  for (const [id, needs] of Object.entries(cicloDeVidaDependencies))
    for (const needed of needs) assert.ok(cicloDeVidaE2ECases.findIndex(([known]) => known === needed) < cicloDeVidaE2ECases.findIndex(([known]) => known === id), id);
});

test("un caso que sigue a otro que no corrió dice cuál falta", async () => {
  const steps = cicloDeVidaE2ESteps({ page: {}, platformPage: {}, env: {}, tag: "ab12" });
  await assert.rejects(steps["CIC-02"](), /Dar de baja con un envío abierto/u);
  await assert.rejects(steps["CIC-03"](), /Dar de baja con un envío abierto/u);
  await assert.rejects(steps["CIC-04"](), /el formulario con respuestas/u);
  await assert.rejects(steps["CIC-06"](), /CIC-03, CIC-04 y CIC-05/u);
});

test("la fila que espera CIC-06 del reactivado: activo, con la versión 2 y la segunda respuesta", () => {
  assert.deepEqual(expectedReactivatedRow, { version: 2, status: "Published", deactivated: null, last: "REL-000002", records: true });
  assert.deepEqual(reactivatedRow({ activeVersionNumber: 2, status: "Published", deactivatedAtUtc: null, lastRecord: { displayNumber: "REL-000002" }, hasRecords: true }),
    expectedReactivatedRow);
  // Sigue de baja, o sin la numeración siguiente: no es lo esperado.
  assert.notDeepEqual(reactivatedRow({ activeVersionNumber: 1, status: "Published", deactivatedAtUtc: "2026-12-07T12:00:00Z",
    lastRecord: { displayNumber: "REL-000001" }, hasRecords: true }), expectedReactivatedRow);
  assert.deepEqual(reactivatedRow(undefined), { version: null, status: null, deactivated: null, last: null, records: null });
});

test("casos inválidos no levantan el entorno", async () => {
  await assert.rejects(runCicloDeVidaRealE2E({ cases: ["CIC-03"] }), /CIC-02/u);
  await assert.rejects(runCicloDeVidaRealE2E({ cases: [] }), /inválidos/u);
});
