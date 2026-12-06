import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  clientsCatalogName, clientsOf, dataMissingPreview, dataMissingProblem, datosPersonasDefinitions, datosPersonasManualChecks, datosPersonasPhones,
  datosPersonasSteps, deliveryClients, deliveryForm, juanPermissions, largestZone, maxFitsText, optionsText, peopleSummary, peopleText, peopleWithoutText,
  peopleWithoutWarning, personDataApi, personDataRoute, runDatosPersonasJourney, valuesSaved, zoneData, zoneOf, zoneOptions, zonesCatalogName,
} from "./recorrido-usuario-datos-personas.mjs";
import { fieldRoleLabels } from "./recorrido-usuario-forms.mjs";
import { audienceLabels, formulariosPhones, questionTypeLabels } from "./recorrido-usuario-formularios.mjs";
import { respuestasPhones } from "./recorrido-usuario-respuestas.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const json = (...parts) => JSON.parse(readFileSync(path.join(root, ...parts), "utf8"));
const forms = json("src", "modules", "forms", "locales", "es", "forms.json");
const chats = json("src", "modules", "whatsapp", "locales", "es", "chats.json");
const plural = (texts, key, count, values) => Object.entries({ n: String(count), ...values })
  .reduce((text, [name, value]) => text.replaceAll(`{{${name}}}`, value), texts[`${key}_${count === 1 ? "one" : "other"}`]);
const base = new URL("http://localtest.me:5192");

test("Datos de las personas tiene los siete pasos de la verificación de la E16, en orden, y su recorrido del lienzo existe", () => {
  assert.deepEqual(datosPersonasDefinitions.map((step) => step.id), ["DAT-01", "DAT-02", "DAT-03", "DAT-04", "DAT-05", "DAT-06", "DAT-07"]);
  for (const step of datosPersonasDefinitions) {
    assert.match(step.title, /^Datos de las personas · /u);
    assert.ok(step.expected.length > 80, step.id);
  }
  // Los que usan el control de WhatsApp del entorno: conectar los números, sumar los WhatsApp y mandar el formulario.
  assert.deepEqual(datosPersonasDefinitions.filter((step) => step.controlled).map((step) => step.id), ["DAT-01", "DAT-02", "DAT-06"]);
  const text = datosPersonasDefinitions.map((step) => `${step.title} ${step.expected}`).join(" ");
  // La sección de la verificación: `una-zona-para-cada-persona`, más sacar a una persona y revocar la invitación de otra.
  for (const piece of ["«Agregar dato»", "«De un catálogo»", "pestaña «Datos»", "«Papel» › «Filtro»", "«Qué opciones ve cada persona»",
    "«Según quien lo recibe»", "«Como si lo recibiera»", "«Avisos»", "le falta el dato «Zona»", "saca a Juan", "revoca la invitación de Ana",
    "«Borró los datos de una persona»"]) assert.ok(text.includes(piece), piece);
  const journey = path.join(root, "docs", "design", "recorridos", "una-zona-para-cada-persona.json");
  assert.ok(existsSync(journey), "El recorrido del lienzo existe.");
  const boards = JSON.parse(readFileSync(journey, "utf8")).pasos.map((step) => step.tablero);
  for (const board of ["FRM-Datos-Personas", "FRM-Usuario-Datos", "FRM-Catalogo-16", "FRM-Editor-16", "FRM-Publicar-16", "WA-Chats-Formulario-16"])
    assert.ok(boards.includes(board), board);
  assert.equal(datosPersonasManualChecks.length, 1);
  assert.match(datosPersonasManualChecks[0], /^Meta real \(I1 de la etapa 10\).*dos zonas.*sin el dato.*dos organizaciones/u, "La prueba con Meta va a mano.");
});

test("los WhatsApp de la Dueña y de Juan son de la fixture, distintos y no los usan Formularios ni Respuestas", () => {
  assert.deepEqual(Object.keys(datosPersonasPhones).sort(), ["1440", "390", "e2e"]);
  const all = Object.values(datosPersonasPhones).flatMap((pair) => [pair.owner, pair.juan]);
  for (const phone of all) {
    assert.match(phone, /^\+54911345678\d{2}$/u);
    assert.ok(![...Object.values(formulariosPhones), ...Object.values(respuestasPhones)].includes(phone), phone);
  }
  assert.equal(new Set(all).size, 6);
});

test("las zonas, los clientes y el formulario son los del recorrido: Centro es la combinación más grande", () => {
  assert.deepEqual(largestZone(), { label: "Centro", max: 2 });
  const zones = new Set(zoneOptions.map((zone) => zone.text));
  assert.ok(deliveryClients.every((client) => zones.has(client.zone)), "Cada cliente es de una zona del catálogo.");
  assert.deepEqual(clientsOf(zoneOf.juan), ["Almacén Don Pedro", "Kiosco La Esquina"]);
  assert.deepEqual(clientsOf(zoneOf.ana), ["Ferretería del Norte"]);
  assert.ok(zones.has(zoneOf.juan) && zones.has(zoneOf.ana));
  assert.deepEqual(zoneData, { name: "Zona", key: "zona" });
  assert.deepEqual(juanPermissions, ["formrecords.create"], "Juan cuenta entre quienes reciben: carga respuestas.");
  const [client, comment] = deliveryForm.questions;
  assert.ok(deliveryForm.questions.every((question) => question.type in questionTypeLabels));
  assert.deepEqual({ type: client.type, catalog: client.catalog, required: client.required }, { type: "Catalog", catalog: clientsCatalogName, required: true });
  assert.equal(comment.type, "ShortText");
  assert.equal(deliveryForm.audience, "Employees", "Un formulario con filtros por dato de la persona no se manda a clientes.");
  assert.ok(deliveryForm.audience in audienceLabels);
  assert.notEqual(zonesCatalogName, "Zonas", "No choca con las «Zonas» de Catálogos (E12/E13), que corren antes en la misma organización.");
  assert.ok("Filter" in fieldRoleLabels);
});

test("los textos que espera el recorrido son los de la app, en español", () => {
  const filters = forms.formEditor.catalogQuestion.filters;
  const warnings = forms.publishDialog.warnings;
  const personData = forms.personData;
  assert.equal(maxFitsText({ max: 2, label: "Centro" }), filters.maxFits.replace("{{max}}", "2").replace("{{label}}", "Centro").replace("{{limit}}", "200"));
  for (const count of [1, 3]) {
    assert.equal(peopleWithoutText(count, "Zona"), plural(filters, "peopleWithout", count, { name: "Zona" }));
    assert.equal(peopleWithoutWarning(count, "Zona"), plural(warnings, "peopleWithoutData", count, { name: "Zona" }));
    assert.equal(optionsText(count), plural(filters, "options", count));
    assert.equal(peopleText(count), plural(personData, "peopleCount", count));
  }
  assert.equal(warnings.zone, "Avisos");
  assert.equal(dataMissingPreview, filters.dataMissing);
  assert.equal(valuesSaved, forms.memberData.saved);
  assert.equal(forms.memberData.tab, "Datos");
  assert.equal(forms.memberData.save, "Guardar cambios");
  assert.equal(personData.add, "Agregar dato");
  assert.equal(personData.dialog.addTitle, "Agregar dato");
  assert.equal(filters.recipient, "Según quien lo recibe");
  assert.equal(filters.expand, "Expandir «Qué opciones ve cada persona»");
  assert.equal(filters.sample, "Como si lo recibiera");
  assert.equal(filters.personData, "Dato de la persona");
  const missing = chats.sendForm.problems.recipientDataMissing.replace("{{name}}", "Lucía Fernández").replace("{{data}}", "Zona");
  assert.match(missing, dataMissingProblem("Zona"));
  assert.doesNotMatch(missing, dataMissingProblem("Legajo"));
  assert.equal(personDataApi, "/api/organization/forms/person-data");
  assert.match(readFileSync(path.join(root, "src", "modules", "forms", "registration.ts"), "utf8"), new RegExp(`personDataPath = "${personDataRoute}"`, "u"));
});

test("el resumen de «Personas» se reconoce con otros datos al lado, pero no con otra cuenta", () => {
  const summary = (total, missing) => [personData(total), `${missing} sin Zona`];
  function personData(total) { return plural(forms.personData, "peopleCount", total); }
  const pattern = peopleSummary(6, 2, "Zona");
  assert.match(summary(6, 2).join(" · "), pattern);
  assert.match(`${personData(6)} · 1 sin Legajo · 2 sin Zona`, pattern);
  assert.match(`${personData(6)} · 2 sin Zona · 4 sin Turno`, pattern);
  assert.doesNotMatch(summary(6, 3).join(" · "), pattern);
  assert.doesNotMatch(summary(16, 2).join(" · "), pattern);
  assert.doesNotMatch(`${personData(6)} · 2 sin Zonas`, pattern);
  assert.match(`${personData(1)} · 1 sin Zona`, peopleSummary(1, 1, "Zona"));
});

test("un paso que sigue a otro que no corrió dice cuál falta", async () => {
  const steps = datosPersonasSteps({ page: {}, platformPage: {}, width: 1440, env: {}, base, organization: "Org" });
  assert.deepEqual(Object.keys(steps).filter((key) => /^\d{2}$/u.test(key)), datosPersonasDefinitions.map((step) => step.id.slice("DAT-".length)));
  await assert.rejects(steps["02"](), /Define «Zona»/u);
  await assert.rejects(steps["03"](), /Define «Zona»/u);
  await assert.rejects(steps["04"](), /Se la carga a cada persona/u);
  await assert.rejects(steps["05"](), /Arma el filtro en la pregunta/u);
  await assert.rejects(steps["06"](), /Publica con avisos/u);
  await assert.rejects(steps["07"](), /Se la carga a cada persona/u);
  await steps.close();
});

test("los teléfonos salen del ancho, y un ancho sin teléfonos no arranca", () => {
  assert.throws(() => datosPersonasSteps({ page: {}, platformPage: {}, width: 768, env: {}, base, organization: "Org" }), /WhatsApp para la Dueña/u);
  const e2e = datosPersonasSteps({ page: {}, platformPage: {}, width: 1440, env: {}, base, organization: "Org" }, { phones: datosPersonasPhones.e2e, tag: "abc123" });
  const { phones, people } = e2e.state();
  assert.deepEqual(phones, datosPersonasPhones.e2e);
  assert.deepEqual(people, { juan: "e2e-dat-juan-1440-abc123@example.test", ana: "e2e-dat-ana-1440-abc123@example.test" });
});

test("Datos de las personas no arranca sin el control de WhatsApp, el correo aislado o las sesiones del recorrido", async () => {
  const session = { record: () => {}, login: () => {}, signOut: () => {}, owner: "duena@example.test", organization: "Org", operator: "op@example.test" };
  const env = { whatsapp: { begin: () => {} }, files: () => {}, messages: () => {} };
  await assert.rejects(runDatosPersonasJourney({ page: {}, platformPage: {}, base, width: 1440, env: {}, ...session }), /control de WhatsApp/u);
  await assert.rejects(runDatosPersonasJourney({ page: {}, platformPage: {}, base, width: 1440, env: { whatsapp: env.whatsapp }, ...session }), /correo aislado/u);
  await assert.rejects(runDatosPersonasJourney({ page: {}, platformPage: {}, base, width: 768, env, ...session }), /1440 o a 390/u);
  await assert.rejects(runDatosPersonasJourney({ page: {}, platformPage: {}, base, width: 1440, env, ...session, operator: "" }), /operador/u);
});

/** Una pestaña de mentira que anota qué se hizo: entrar a /org, esperar la pantalla y pedir la API. */
function recordingPage({ outside = false } = {}) {
  const calls = [];
  const locator = () => ({ or: locator, filter: locator, first: locator, count: async () => (outside ? 1 : 0),
    waitFor: async () => { calls.push("espera la pantalla"); } });
  const page = { goto: async () => { calls.push("entra a /org"); }, getByRole: locator,
    evaluate: async () => { calls.push("pide /api/me"); return { status: 401, body: {} }; } };
  return { page, calls };
}

test("sin `login` (el E2E entra antes), el primer paso espera la pantalla privada antes de pedir /api/me", async () => {
  const { page, calls } = recordingPage();
  const steps = datosPersonasSteps({ page, platformPage: {}, width: 1440, env: {}, base, organization: "Empresa E2E" });
  await assert.rejects(steps["01"](), /La sesión lee \/api\/me/u);
  assert.deepEqual(calls, ["entra a /org", "espera la pantalla", "pide /api/me"]);
  const outside = recordingPage({ outside: true });
  const again = datosPersonasSteps({ page: outside.page, platformPage: {}, width: 1440, env: {}, base, organization: "Empresa E2E" });
  await assert.rejects(again["01"](), /no sabe volver a entrar/u);
  assert.deepEqual(outside.calls, ["entra a /org", "espera la pantalla"]);
});

test("el recorrido corre los siete pasos en orden y, si uno falla, sale después de su captura sin seguir", async () => {
  const recorded = [];
  const page = { url: () => "http://localtest.me:5192/org", goto: async () => {} };
  const ctx = { page, platformPage: {}, base, width: 390, env: { whatsapp: { begin: () => {} }, files: () => {}, messages: () => {} },
    owner: "duena@example.test", organization: "Org", operator: "op@example.test", login: () => {}, signOut: () => {},
    record: async (id, width, capture, step) => {
      recorded.push([id, width, capture() === page]);
      if (id === "DAT-01") throw new Error("falló");
      await step();
    } };
  await assert.rejects(runDatosPersonasJourney(ctx), /falló/u);
  assert.deepEqual(recorded, [["DAT-01", 390, true]]);
});
