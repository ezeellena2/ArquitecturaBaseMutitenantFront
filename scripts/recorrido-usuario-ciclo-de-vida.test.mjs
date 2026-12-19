import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  channelCatalogName, channelClients, channelField, cicloDeVidaDefinitions, cicloDeVidaManualChecks, cicloDeVidaPhones, cicloDeVidaSteps, commercialForm,
  deactivatedBy, draftToRemove, fixedChannel, hasRecordsReason, openSendsText, publishedToRemove, questionShape, removeDescription, removeWhatsApp,
  openFormsList, runCicloDeVidaJourney, surveyAnswers, surveyForm, whatsAppLater,
} from "./recorrido-usuario-ciclo-de-vida.mjs";
import { clientsCatalogName, datosPersonasPhones, deliveryForm, zonesCatalogName } from "./recorrido-usuario-datos-personas.mjs";
import { fieldRoleLabels } from "./recorrido-usuario-forms.mjs";
import { audienceLabels, formulariosPhones, questionTypeLabels, visitForm } from "./recorrido-usuario-formularios.mjs";
import { partsForm, providersCatalogName, respuestasPhones } from "./recorrido-usuario-respuestas.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const forms = JSON.parse(readFileSync(path.join(root, "src", "modules", "forms", "locales", "es", "forms.json"), "utf8"));
const fill = (template, values) => Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{{${name}}}`, value), template);
const base = new URL("http://localtest.me:5192");

test("el ciclo de vida tiene los cinco pasos de la verificación de la E17, en orden, y su recorrido del lienzo existe", () => {
  assert.deepEqual(cicloDeVidaDefinitions.map((step) => step.id), ["CIC-01", "CIC-02", "CIC-03", "CIC-04", "CIC-05"]);
  for (const step of cicloDeVidaDefinitions) {
    assert.match(step.title, /^Ciclo de vida · /u);
    assert.ok(step.expected.length > 80, step.id);
  }
  // Los que usan el canal de prueba: mandar el formulario, responderlo y mandarlo otra vez después de reactivar.
  assert.deepEqual(cicloDeVidaDefinitions.filter((step) => step.controlled).map((step) => step.id), ["CIC-01", "CIC-02", "CIC-03"]);
  const text = cicloDeVidaDefinitions.map((step) => `${step.title} ${step.expected}`).join(" ");
  // La sección de la verificación: dar de baja con un envío abierto y responderlo; reactivar, con versión nueva y el número
  // siguiente; borrar un borrador y un publicado sin respuestas; copiar uno con un catálogo y un filtro, y publicar la copia.
  for (const piece of ["Dar de baja con un envío abierto", "responde", "«Reactivar con la versión 2»", "REL-000002", "Borrar un borrador y un publicado sin respuestas",
    "«Dados de baja»", "«Copiar»", "«Canal es Mayorista»", "publica su versión 1", "«Tiene respuestas y no se puede borrar.»"]) assert.ok(text.includes(piece), piece);
  const journey = path.join(root, "docs", "design", "recorridos", "dar-de-baja-y-reactivar.json");
  assert.ok(existsSync(journey), "El recorrido del lienzo existe.");
  const boards = JSON.parse(readFileSync(journey, "utf8")).pasos.map((step) => step.tablero);
  for (const board of ["FRM-Formularios-17", "FRM-Dar-De-Baja", "FRM-Editor-Baja", "FRM-Reactivar-Eliminar", "FRM-Copiar"]) assert.ok(boards.includes(board), board);
  assert.equal(cicloDeVidaManualChecks.length, 1);
  assert.match(cicloDeVidaManualChecks[0], /^Meta real \(I1 de la etapa 10\).*1 hora.*envío abierto.*deprecados.*reactivar.*borrar/u, "La prueba con Meta va a mano.");
});

test("el teléfono del cliente es de la fixture, uno por ancho y otro para el E2E, y no lo usa otro recorrido", () => {
  assert.deepEqual(Object.keys(cicloDeVidaPhones).sort(), ["1440", "390", "e2e"]);
  const others = [...Object.values(formulariosPhones), ...Object.values(respuestasPhones),
    ...Object.values(datosPersonasPhones).flatMap((pair) => [pair.owner, pair.juan])];
  for (const phone of Object.values(cicloDeVidaPhones)) {
    assert.match(phone, /^\+54911345678\d{2}$/u);
    assert.ok(!others.includes(phone), phone);
  }
  assert.equal(new Set(Object.values(cicloDeVidaPhones)).size, 3);
});

test("los formularios y el catálogo son los del recorrido, con prefijos y nombres que no chocan con los de otras etapas", () => {
  const all = [surveyForm, draftToRemove, publishedToRemove, commercialForm];
  for (const form of all) {
    assert.ok(form.questions.every((question) => question.type in questionTypeLabels), form.name);
    assert.ok(form.audience in audienceLabels, form.name);
    assert.match(form.prefix, /^[A-Z]{3}$/u);
  }
  // Corren detrás de Formularios, Respuestas y Datos de las personas en la misma organización: el prefijo es único.
  const taken = [visitForm.prefix, partsForm.prefix, deliveryForm.prefix];
  assert.equal(new Set([...all.map((form) => form.prefix), ...taken]).size, all.length + taken.length);
  assert.ok(![zonesCatalogName, clientsCatalogName, providersCatalogName, "Motivos de visita", "Zonas", "Proveedores"].includes(channelCatalogName));
  // «Relevamiento de obra» se le manda a un cliente: es para clientes.
  assert.notEqual(surveyForm.audience, "Employees");
  const [client] = commercialForm.questions;
  assert.deepEqual({ type: client.type, catalog: client.catalog }, { type: "Catalog", catalog: channelCatalogName });
  assert.ok("Filter" in fieldRoleLabels);
  assert.ok(channelClients.some((row) => row.channel === fixedChannel) && channelClients.some((row) => row.channel !== fixedChannel),
    "El filtro fijo deja algunos clientes y saca otros.");
  assert.equal(channelField, "Canal");
});

test("las respuestas de «Relevamiento de obra» van por la identidad de cada pregunta", () => {
  const questions = { Obra: { fieldId: "f-obra" }, "¿Hay demoras?": { fieldId: "f-demoras" } };
  assert.deepEqual(surveyAnswers(questions, "Torre Norte"), { "f-obra": "Torre Norte", "f-demoras": "false" });
  assert.deepEqual(surveyAnswers(questions, "Torre Sur", true), { "f-obra": "Torre Sur", "f-demoras": "true" });
  assert.throws(() => surveyAnswers({ Obra: { fieldId: "f-obra" } }, "Torre"), /«¿Hay demoras\?»/u);
});

test("la copia se compara por identidad, catálogo, presentación y filtros, sin lo que cambia con cada formulario", () => {
  const question = { fieldId: "f-1", type: "Choice", label: "Cliente", required: true, catalogId: "c-1", presentation: null, help: null,
    recipientFilters: [{ fieldId: "f-canal", fieldName: "Canal", mode: "fixed", personDataId: null, personDataName: null, value: "Mayorista", valueLabel: "Mayorista" }] };
  assert.deepEqual(questionShape(question), questionShape({ ...question, help: "Otra", recipientFilters: [{ ...question.recipientFilters[0], valueLabel: null }] }));
  assert.notDeepEqual(questionShape(question), questionShape({ ...question, fieldId: "f-2" }));
  assert.notDeepEqual(questionShape(question), questionShape({ ...question, catalogId: "c-2" }));
  assert.notDeepEqual(questionShape(question), questionShape({ ...question, recipientFilters: [] }));
  assert.deepEqual(questionShape({ ...question, recipientFilters: null }).filters, []);
});

test("los textos que espera el recorrido son los de la app, en español", () => {
  const lifecycle = forms.lifecycle;
  assert.equal(openSendsText(1), fill(lifecycle.deactivate.openSendsValue_one, { n: "1" }));
  assert.equal(openSendsText(2), fill(lifecycle.deactivate.openSendsValue_other, { n: "2" }));
  assert.match(fill(lifecycle.deactivate.whatsAppLater, { at: "25/10/2026, 18:40" }), whatsAppLater);
  assert.doesNotMatch(lifecycle.deactivate.whatsAppNow, whatsAppLater);
  assert.equal(removeDescription("ROB"), fill(lifecycle.remove.description, { prefix: "ROB" }));
  assert.equal(removeWhatsApp, lifecycle.remove.whatsApp);
  assert.equal(hasRecordsReason, forms.forms.reasons.hasRecords);
  assert.match(fill(forms.form.deactivation.by, { name: "Lucía Fernández", at: "09/10/2026, 10:12" }), deactivatedBy);
  for (const [key, label] of [["deactivate", "Dar de baja"], ["reactivate", "Reactivar"], ["copy", "Copiar"], ["remove", "Borrar"]])
    assert.equal(forms.forms.actions[key], label);
  assert.equal(forms.forms.filters.deactivated, "Dados de baja");
  assert.equal(forms.forms.status.deactivatedVersion, "De baja · versión {{n}}");
  assert.equal(forms.form.deactivation.details, "Quién lo dio de baja, cuándo y qué pasa en WhatsApp");
  assert.equal(forms.form.deactivation.title, "{{name}} · dado de baja");
  assert.equal(forms.form.deactivation.titlePhone, "De baja");
  assert.equal(forms.form.moreActions, "Acciones de {{name}}");
  assert.deepEqual([lifecycle.deactivate.title, lifecycle.deactivate.stops, lifecycle.deactivate.kept, lifecycle.deactivate.chatStops, lifecycle.deactivate.openSends,
    lifecycle.deactivate.confirm, lifecycle.deactivate.done], ["Dar de baja «{{name}}»", "Deja de pasar", "Se conserva", "No se manda más", "Envíos abiertos", "Dar de baja",
    "Dimos de baja «{{name}}»."]);
  assert.deepEqual([lifecycle.remove.title, lifecycle.remove.confirm, lifecycle.remove.done], ["¿Borrar «{{name}}»?", "Borrar", "Borramos «{{name}}»."]);
  assert.deepEqual([lifecycle.copy.title, lifecycle.copy.name, lifecycle.copy.prefix, lifecycle.copy.confirm], ["Copiar «{{name}}»", "Nombre", "Prefijo de numeración", "Copiar"]);
  const reactivate = forms.publishDialog.reactivate;
  assert.deepEqual([reactivate.title, reactivate.confirm, reactivate.nextRecord], ["Reactivar «{{name}}»", "Reactivar con la versión {{n}}", "Próxima respuesta"]);
  const filters = forms.formEditor.catalogQuestion.filters;
  assert.deepEqual([filters.expand, filters.add, filters.fixed, filters.field, filters.value],
    ["Expandir «Qué opciones ve cada persona»", "Agregar filtro", "Filtro fijo", "Campo", "Valor fijo"]);
});

test("cada paso es una función; uno que sigue a otro que no corrió dice cuál falta, sin tocar la pantalla", async () => {
  const ctx = { page: {}, platformPage: {}, width: 1440, env: {}, base, owner: "duena@example.test", organization: "Recorrido", operator: "operador@example.test" };
  const steps = cicloDeVidaSteps(ctx);
  assert.deepEqual(Object.keys(steps).filter((key) => /^\d{2}$/u.test(key)), cicloDeVidaDefinitions.map((step) => step.id.slice("CIC-".length)));
  assert.equal(steps.capture(), ctx.page);
  assert.equal(steps.state().survey, null);
  await assert.rejects(steps["02"](), /«Dar de baja con un envío abierto»/u);
  await assert.rejects(steps["03"](), /«Dar de baja con un envío abierto»/u);
  await assert.rejects(steps["04"](), /el formulario con respuestas/u);
  assert.throws(() => cicloDeVidaSteps({ ...ctx, width: 768 }), /teléfono para el cliente/u);
  assert.doesNotThrow(() => cicloDeVidaSteps({ ...ctx, width: 1440 }, { customer: cicloDeVidaPhones.e2e, scenario: "e17-e2e" }));
});

test("el ciclo de vida sigue al recorrido: sin el control de WhatsApp, un ancho o la sesión, no arranca", async () => {
  const ctx = { page: {}, platformPage: {}, width: 1440, base, env: { whatsapp: { begin: () => {} } }, record: () => {}, login: () => {}, signOut: () => {},
    owner: "duena@example.test", organization: "Recorrido", operator: "operador@example.test" };
  await assert.rejects(runCicloDeVidaJourney({ ...ctx, env: {} }), /control de WhatsApp/u);
  await assert.rejects(runCicloDeVidaJourney({ ...ctx, width: 1024 }), /1440 o a 390/u);
  await assert.rejects(runCicloDeVidaJourney({ ...ctx, operator: "" }), /sus sesiones/u);
  await assert.rejects(runCicloDeVidaJourney({ ...ctx, platformPage: undefined }), /pestaña de la organización/u);
});

test("la lista publicada admite el menú Nuevo formulario y exige que esté visible", async () => {
  const events = [];
  const add = { filter: () => add, first: () => add, waitFor: async () => events.push("visible"),
    or: () => add };
  const page = {
    goto: async () => {},
    waitForResponse: async () => ({ status: () => 200, json: async () => ({ items: [] }) }),
    getByRole: (role, options) => {
      assert.equal(options.name, "Nuevo formulario");
      return role === "button" ? add : { filter: () => { throw new Error("Solo se buscó el enlace viejo."); } };
    },
  };
  assert.deepEqual(await openFormsList(page, "https://localtest.me:5174", "Published"), { items: [] });
  assert.deepEqual(events, ["visible"]);
});
