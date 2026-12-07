import assert from "node:assert/strict";
import { test } from "node:test";
import {
  answerForm, audienceLabels, choiceIds, customerWrites, deliverForm, fieldName, flowKey, formulariosDefinitions, formulariosManualChecks,
  formulariosPhones, formulariosSteps, offeredIds, questionsByLabel, questionTypeLabels, recordNumber, runFormulariosJourney, signOutOwner,
  signOutOwnerFromHome, visitForm,
} from "./recorrido-usuario-formularios.mjs";

const base = new URL("https://localtest.me:5174/");
const fieldId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

test("Formularios tiene los tres recorridos del lienzo de la E14, en orden, y Meta queda para probar a mano", () => {
  assert.deepEqual(formulariosDefinitions.map((step) => step.id), ["FOR-01", "FOR-02", "FOR-03"]);
  for (const step of formulariosDefinitions) assert.ok(step.title.startsWith("Formularios · ") && step.expected.length > 80, step.id);
  assert.deepEqual(formulariosDefinitions.map((step) => step.title),
    ["Formularios · Publicar un formulario", "Formularios · Mandar un formulario y ver la respuesta", "Formularios · Usar un catálogo en un formulario"]);
  const [publish, send, catalog] = formulariosDefinitions.map((step) => step.expected);
  for (const text of ["Elegir varias, hasta 3", "Publicando la versión 2", "Publicado · versión 2", "Ver vista oficial", "Abrir en otra pestaña", "sin ir a Meta"])
    assert.ok(publish.includes(text), text);
  for (const text of ["Enviar formulario", "Completá el formulario «Visita a cliente».", "Guardada como VIS-000001", "Ver las 6 respuestas", "Sin respuesta"])
    assert.ok(send.includes(text), text);
  for (const text of ["Motivos de visita", "Permitir elegir varias", "Elegir de un catálogo, varias, hasta 2", "Guardada como VIS-000002"])
    assert.ok(catalog.includes(text), text);
  // Los pasos que mueve el control de WhatsApp lo dicen.
  assert.deepEqual(formulariosDefinitions.map((step) => step.controlled === true), [false, true, true]);
  assert.equal(formulariosManualChecks.length, 2);
  assert.ok(formulariosManualChecks[0].includes("I1 de la etapa 10") && /Android/u.test(formulariosManualChecks[0]) && /iPhone/u.test(formulariosManualChecks[0]));
  assert.ok(formulariosManualChecks[1].includes("Vista oficial real"));
});

test("«Visita a cliente» tiene las seis respuestas del lienzo, y cada tipo y destinatario es uno de la pantalla", () => {
  assert.equal(visitForm.questions.length, 6, "«Ver las 6 respuestas».");
  assert.match(visitForm.prefix, /^[A-Z][A-Z0-9]*$/u);
  assert.ok(visitForm.audience in audienceLabels && visitForm.audience === "Both", "Para mandarse a un cliente.");
  for (const question of visitForm.questions) assert.ok(question.type in questionTypeLabels, question.label);
  const fallas = visitForm.questions.find((question) => question.label === "Fallas");
  assert.equal(fallas.max, "2", "Arranca en hasta 2 y el recorrido la pasa a hasta 3.");
  assert.equal(visitForm.questions.find((question) => question.label === "Observaciones").required, undefined, "La que queda «Sin respuesta» es opcional.");
  assert.deepEqual(Object.values(questionTypeLabels), ["Texto corto", "Texto largo", "Número", "Fecha", "Sí o no", "Elegir una", "Elegir varias", "Elegir de un catálogo"]);
});

test("los clientes que escriben son de la fixture, uno por ancho y otro para el E2E", () => {
  const phones = Object.values(formulariosPhones);
  assert.equal(new Set(phones).size, phones.length);
  for (const phone of phones) assert.match(phone, /^\+54911345678\d{2}$/u);
  assert.deepEqual(Object.keys(formulariosPhones).sort(), ["1440", "390", "e2e"]);
});

test("los nombres de los campos admiten el asterisco de obligatorio y no otro campo que empieza igual", () => {
  assert.ok(fieldName("Nombre").test("Nombre"));
  assert.ok(fieldName("Nombre").test("Nombre *"));
  assert.ok(!fieldName("Nombre").test("Nombre del catálogo"));
  assert.ok(fieldName("Texto del botón final").test("Texto del botón final"));
  assert.ok(!fieldName("Máximo").test("Mínimo"));
});

test("las respuestas van por la clave de cada pregunta y con los ids que ofreció WhatsApp", () => {
  assert.equal(flowKey(fieldId), "field_aaaaaaaabbbbccccddddeeeeeeeeeeee");
  assert.equal(flowKey(fieldId.toUpperCase()), "field_aaaaaaaabbbbccccddddeeeeeeeeeeee");
  assert.throws(() => flowKey("cliente"), /un id/u);
  const detail = { questions: [{ label: "Fallas", fieldId, options: [{ choiceId: "c-1", label: "Ruido" }, { choiceId: "c-2", label: "No enciende" }] }] };
  const questions = questionsByLabel(detail);
  assert.deepEqual(choiceIds(questions.Fallas, ["No enciende", "Ruido"]), ["c-2", "c-1"]);
  assert.throws(() => choiceIds(questions.Fallas, ["Otra"]), /«Otra»/u);
  assert.throws(() => questionsByLabel({}), /preguntas/u);
  const flow = { data: { [flowKey(fieldId)]: [{ id: "o-1", title: "Seguimiento" }, { id: "o-3", title: "Reclamo" }] } };
  assert.deepEqual(offeredIds(flow, fieldId, ["Reclamo", "Seguimiento"]), ["o-3", "o-1"]);
  assert.throws(() => offeredIds(flow, fieldId, ["Venta nueva"]), /«Venta nueva»/u);
  assert.throws(() => offeredIds({ data: {} }, fieldId, ["Reclamo"]), /opciones del catálogo/u);
  assert.equal(recordNumber("VIS", 1), "VIS-000001");
  assert.equal(recordNumber("VIS", 12), "VIS-000012");
});

test("el cliente escribe, el bot hace su parte, vincula si se lo ofrece y lo que contestó se entrega", async () => {
  const calls = [];
  const org = (buttons) => async (kind, extra = {}) => {
    calls.push([kind, extra]);
    if (kind === "orgInbound") return { status: 200 };
    if (kind === "orgProcess") return { text: "Hola", list: [], buttons: calls.filter(([item]) => item === "orgProcess").length === 1 ? buttons : [] };
    return { delivered: 1, flowsCount: 0, lastFlow: null };
  };
  await customerWrites(org([{ id: "bot.link", title: "Vincular" }]), "Hi");
  assert.deepEqual(calls.map(([kind, extra]) => [kind, extra]), [["orgInbound", { text: "Hi" }], ["orgProcess", {}],
    ["orgInbound", { reply: { type: "button", id: "bot.link" } }], ["orgProcess", {}], ["orgDeliver", {}]]);
  calls.length = 0;
  await customerWrites(org([]), "Hola");
  assert.deepEqual(calls.map(([kind]) => kind), ["orgInbound", "orgProcess", "orgDeliver"]);
});

test("lo que sale es un formulario más, sin su flow_token, y la respuesta se procesa y se entrega", async () => {
  const flow = { index: 1, screen: "FORM", body: "Complete", flowCta: "Open form", flowId: "f", flowName: "Visita", data: {} };
  assert.equal(await deliverForm(async () => ({ delivered: 1, flowsCount: 2, lastFlow: flow }), 2), flow);
  await assert.rejects(deliverForm(async () => ({ delivered: 0, flowsCount: 1, lastFlow: { ...flow, index: 0 } }), 2), /un formulario más/u);
  await assert.rejects(deliverForm(async () => ({ delivered: 1, flowsCount: 2, lastFlow: { ...flow, flowToken: "x" } }), 2), /flow_token/u);
  const calls = [];
  const org = async (kind, extra = {}) => { calls.push([kind, extra]); return kind === "orgFormReply" ? { status: 200 } : {}; };
  await answerForm(org, { [fieldId]: "Ana" });
  await answerForm(org, { [fieldId]: "Ana" }, 0);
  assert.deepEqual(calls, [["orgFormReply", { answers: { [fieldId]: "Ana" } }], ["orgProcess", {}], ["orgDeliver", {}],
    ["orgFormReply", { answers: { [fieldId]: "Ana" }, flowIndex: 0 }], ["orgProcess", {}], ["orgDeliver", {}]]);
  await assert.rejects(answerForm(async () => ({ status: 401 }), {}), /webhook/u);
});

test("Formularios sigue al recorrido con sus sesiones, el control de WhatsApp y un ancho del recorrido", async () => {
  const journey = { page: {}, platformPage: {}, width: 1440, env: { whatsapp: { begin: async () => {} } }, base, record: async () => {},
    login: async () => {}, signOut: async () => {}, owner: "duena@example.test", organization: "Recorrido 1440", operator: "operador@example.test" };
  await assert.rejects(runFormulariosJourney({ ...journey, platformPage: undefined }), /Plataforma/u);
  await assert.rejects(runFormulariosJourney({ ...journey, env: {} }), /control de WhatsApp/u);
  await assert.rejects(runFormulariosJourney({ ...journey, width: 320 }), /1440 o a 390/u);
  await assert.rejects(runFormulariosJourney({ ...journey, operator: undefined }), /operador/u);
  await assert.rejects(runFormulariosJourney({ ...journey, login: undefined }), /sesiones/u);
  const steps = formulariosSteps(journey);
  assert.deepEqual(Object.keys(steps), ["01", "02", "03"]);
  await assert.rejects(steps["02"](), /sigue/u);
});

// FOR-03 a 390 terminaba en un chat: ahí no hay ni «Más» ni «Volver a Más», y salir esperaba 30 s y vencía.
test("en el teléfono, la Dueña sale de un chat por Inicio de la organización; en la compu o fuera de un chat, sale directo", async () => {
  const calls = [];
  const pageAt = (pathname) => ({
    url: () => new URL(pathname, base).href,
    goto: async (url) => { calls.push(["goto", new URL(url).pathname]); },
    getByRole: (role, { name }) => ({ waitFor: async () => { calls.push(["espera", role, name]); } }),
  });
  const ctx = (width, pathname) => ({ page: pageAt(pathname), base, width, organization: "Recorrido",
    signOut: async (page, organization) => { calls.push(["sale", organization]); } });

  await signOutOwner(ctx(390, "/org/whatsapp/chats/01a24796-32b3-772f-800b-6c0227dafe23"));
  assert.deepEqual(calls.splice(0), [["goto", "/org"], ["espera", "navigation", "Secciones"], ["sale", "Recorrido"]]);
  await signOutOwner(ctx(390, "/org/whatsapp/chats"));
  await signOutOwner(ctx(390, "/org/formularios"));
  await signOutOwner(ctx(1440, "/org/whatsapp/chats/01a24796-32b3-772f-800b-6c0227dafe23"));
  assert.deepEqual(calls.splice(0), [["sale", "Recorrido"], ["sale", "Recorrido"], ["sale", "Recorrido"]]);

  // CIC-05 a 390: al cerrar, la salida desde Inicio miraba «Más» antes de que se dibujara la barra «Secciones», buscaba
  // «Volver a Más», que en Inicio no está, y vencía a los 30 s. En el teléfono espera la barra; en la compu, no hace falta.
  await signOutOwnerFromHome(ctx(390, "/org/formularios"));
  assert.deepEqual(calls.splice(0), [["goto", "/org"], ["espera", "navigation", "Secciones"], ["sale", "Recorrido"]]);
  await signOutOwnerFromHome(ctx(1440, "/org/formularios/f-visita"));
  assert.deepEqual(calls, [["goto", "/org"], ["sale", "Recorrido"]]);
});

test("si un paso falla, la captura sale antes de que la Dueña salga, y el informe dice dónde quedó, sin seguir con los otros", async () => {
  const recorded = []; const events = []; let diagnostic;
  const page = { goto: async () => { throw new Error("sin red"); }, url: () => "https://localtest.me:5174/org/formularios" };
  const journey = { page, platformPage: {}, width: 390, env: { whatsapp: { begin: async () => {} } }, base, login: async () => {},
    signOut: async () => { events.push("sale"); }, owner: "duena@example.test", organization: "Recorrido 390", operator: "operador@example.test",
    // Como recordedStep: el diagnóstico y la captura van después de la acción que falló, antes de devolver el fallo.
    record: async (id, width, getPage, action, describe) => {
      recorded.push([id, width]);
      try { return await action(); } catch (error) { diagnostic = describe(error); events.push("captura"); throw error; }
    } };
  await assert.rejects(runFormulariosJourney(journey), /sin red/u);
  assert.deepEqual(recorded, [["FOR-01", 390]]);
  assert.deepEqual(events, ["captura", "sale"]);
  assert.equal(diagnostic, "Ruta /org/formularios; Error. Los teléfonos, los códigos y los enlaces se omiten.");
});
