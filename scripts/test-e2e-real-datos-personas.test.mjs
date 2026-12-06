import assert from "node:assert/strict";
import { test } from "node:test";
import { datosPersonasDefinitions, datosPersonasPhones } from "./recorrido-usuario-datos-personas.mjs";
import {
  datosPersonasDependencies, datosPersonasE2ECases, datosPersonasE2EOrganization, datosPersonasE2ESteps, expectedWarnings, runDatosPersonasRealE2E,
  validateDatosPersonasCases,
} from "./test-e2e-real-datos-personas.mjs";

test("el E2E de Datos de las personas corre los pasos del recorrido y la lectura de la API, en orden, y un paso por caso", () => {
  assert.deepEqual(datosPersonasE2ECases.map(([id]) => id), [...datosPersonasDefinitions.map((step) => step.id), "DAT-08"]);
  const titles = datosPersonasE2ECases.map(([, title]) => title).join(" ");
  // La sección de la verificación: definir «Zona», cargarla, armar el filtro, publicar con avisos y mandar a quien tiene el
  // dato y a quien no; más sacar a una persona y revocar la invitación de otra, con sus valores borrados.
  for (const text of ["Definir «Zona»", "Cargarle «Zona»", "campo de filtro", "«según quien lo recibe»", "Publicar con el aviso",
    "no se le manda", "solo los clientes de Centro", "Sacar a Juan y revocar a Ana", "borra sus valores"]) assert.ok(titles.includes(text), text);
  const steps = datosPersonasE2ESteps({ page: {}, platformPage: {}, env: {}, tag: "ab12" });
  assert.deepEqual(Object.keys(steps).filter((key) => key.startsWith("DAT-")), datosPersonasE2ECases.map(([id]) => id));
  for (const step of Object.values(steps)) assert.equal(typeof step, "function");
  assert.equal(datosPersonasE2EOrganization, "Empresa E2E");
  for (const phone of Object.values(datosPersonasPhones.e2e)) assert.match(phone, /^\+54911345678\d{2}$/u);
});

test("cada caso corre después de los que arman lo que usa, en la misma corrida", () => {
  validateDatosPersonasCases(datosPersonasE2ECases.map(([id]) => id));
  validateDatosPersonasCases(["DAT-01"]);
  validateDatosPersonasCases(["DAT-01", "DAT-02", "DAT-07"]);
  validateDatosPersonasCases(["DAT-01", "DAT-03", "DAT-02", "DAT-04", "DAT-05"]);
  for (const cases of [[], ["DAT-09"], ["DAT-01", "DAT-01"], ["DAT-02"], ["DAT-01", "DAT-02", "DAT-04"], ["DAT-01", "DAT-02", "DAT-07", "DAT-08"]])
    assert.throws(() => validateDatosPersonasCases(cases), undefined, JSON.stringify(cases));
  for (const [id, needs] of Object.entries(datosPersonasDependencies))
    for (const needed of needs) assert.ok(datosPersonasE2ECases.findIndex(([known]) => known === needed) < datosPersonasE2ECases.findIndex(([known]) => known === id), id);
});

test("un caso que sigue a otro que no corrió dice cuál falta", async () => {
  const steps = datosPersonasE2ESteps({ page: {}, platformPage: {}, env: {}, tag: "ab12" });
  await assert.rejects(steps["DAT-02"](), /Define «Zona»/u);
  await assert.rejects(steps["DAT-06"](), /Publica con avisos/u);
  await assert.rejects(steps["DAT-08"](), /DAT-06 y DAT-07/u);
  await steps.close();
});

test("los avisos que espera DAT-08: nadie ve ninguna opción y las personas sin el dato, en el orden de la spec", () => {
  assert.deepEqual(expectedWarnings(1, "Zona"), [
    { code: "NoOptionsForRecipients", max: 0, people: null, dataName: null },
    { code: "PeopleWithoutData", max: null, people: 1, dataName: "Zona" },
  ]);
  assert.throws(() => expectedWarnings(0, "Zona"), /Al menos una persona/u);
  assert.throws(() => expectedWarnings(null, "Zona"), /Al menos una persona/u);
});

test("casos inválidos no levantan el entorno", async () => {
  await assert.rejects(runDatosPersonasRealE2E({ cases: ["DAT-04"] }), /DAT-02/u);
  await assert.rejects(runDatosPersonasRealE2E({ cases: [] }), /inválidos/u);
});
