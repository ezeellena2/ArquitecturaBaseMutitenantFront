import assert from "node:assert/strict";
import { assistantApi } from "./assistant-real-ui.mjs";
import { pickerButton, pickerSearch } from "./e2e-pieza.mjs";
import {
  act, addOptions, apiResponse, createCatalog, enableModule, formsModuleName, openCatalogs, pick, sessionOf, startCatalog, visitReasons,
} from "./recorrido-usuario-forms.mjs";

// Formularios en el recorrido de usuario (E14, verificación): `publicar-un-formulario`, `mandar-un-formulario` y
// `usar-un-catalogo`, los recorridos del lienzo (docs/design/recorridos). Siguen a Catálogos (recorrido-usuario-forms.mjs) en
// las mismas pestañas: arrancan y terminan con la Dueña afuera. Plataforma prende Formularios y WhatsApp, el control conecta
// un número sin Meta, y la Dueña arma «Visita a cliente», lo publica, se lo manda a un cliente que escribió y ve volver la
// respuesta; después le suma una pregunta de «Motivos de visita». Meta no se toca: el canal de prueba (RecorridoWhatsAppModule
// del back) publica con un cliente falso, entrega los envíos y responde los formularios con `orgDeliver` y `orgFormReply`, y la
// vista oficial se reemplaza por una página simulada. Las piezas de pantalla de acá las usa también el E2E real de la etapa
// (test-e2e-real-formularios.mjs).

const definition = (id, title, expected, extra = {}) => ({ id: `FOR-${id}`, title: `Formularios · ${title}`, expected, ...extra });
export const formulariosDefinitions = [
  definition("01", "Publicar un formulario", "Plataforma prende Formularios y WhatsApp, y el control conecta un número sin Meta. La Dueña arma «Visita a cliente» por la pantalla, con seis preguntas y «Fallas» de elegir hasta 2, y publica la versión 1. Lo abre, cambia «Fallas» a «Elegir varias, hasta 3», guarda y publica la versión 2: la banda dice «Publicando la versión 2» y después «Publicado · versión 2». «Ver vista oficial» abre «Vista oficial · versión 2» con la vista de WhatsApp (simulada, sin ir a Meta) y «Abrir en otra pestaña»."),
  definition("02", "Mandar un formulario y ver la respuesta", "Un cliente escribe al número. La Dueña toma el chat y, con «Enviar formulario», elige «Visita a cliente» con el mensaje que propone («Completá el formulario «Visita a cliente».»). El formulario sale por el canal de prueba y el cliente lo responde sin las observaciones: al recargar, la respuesta dice «Guardada como VIS-000001» y «Ver las 6 respuestas» muestra «Sin respuesta» en la que no contestó.", { controlled: true }),
  definition("03", "Usar un catálogo en un formulario", "La Dueña suma «Motivo», de elegir de «Motivos de visita» con «Permitir elegir varias» hasta 2 («Elegir de un catálogo, varias, hasta 2»), guarda y publica la versión 3. Se lo manda al mismo cliente, el diálogo dice cuántas opciones tiene, y la respuesta con dos motivos vuelve «Guardada como VIS-000002», con «Motivos de visita» debajo de lo que eligió.", { controlled: true }),
];

// Lo que el recorrido no puede hacer sin Meta ni un teléfono (I1 de la etapa 10).
export const formulariosManualChecks = [
  "Meta real (I1 de la etapa 10): publicar un formulario con el número de una organización contra la API de Flows, mandarlo y abrirlo en un Android y en un iPhone; la respuesta vuelve al chat guardada con su número.",
  "Vista oficial real: «Ver vista oficial» carga la vista de Meta y se recorre adentro del marco; el recorrido y el E2E la reemplazan por una página simulada.",
];

export const formsRoute = "/org/formularios";
export const formsApi = "/api/organization/forms";
export const customerChatsApi = "/api/organization/whatsapp/customers/conversations";
export const internalChatsApi = "/api/organization/whatsapp/internal/conversations";
/** La API de una bandeja: Clientes, la de siempre, o Internos, la de las personas de la organización (E16). */
export const chatsApiOf = (inbox = "customers") => {
  assert.ok(inbox === "customers" || inbox === "internal", "La bandeja es Clientes o Internos.");
  return inbox === "internal" ? internalChatsApi : customerChatsApi;
};
/** Los tipos de respuesta como los nombra «Tipo de respuesta» (enums FormQuestionType y el del catálogo). */
export const questionTypeLabels = { ShortText: "Texto corto", LongText: "Texto largo", Number: "Número", Date: "Fecha", YesNo: "Sí o no",
  Choice: "Elegir una", MultiChoice: "Elegir varias", Catalog: "Elegir de un catálogo" };
const editorQuestionTypeLabels = { ...questionTypeLabels, Photo: "Foto", Document: "Documento" };
export const audienceLabels = { Employees: "Empleados", Customers: "Clientes", Both: "Empleados y clientes" };
/** Los clientes que escriben: uno por ancho del recorrido y otro para el E2E, todos de la fixture y sin usar en otros pasos. */
export const formulariosPhones = { e2e: "+5491134567840", 1440: "+5491134567841", 390: "+5491134567842" };
export const officialPreviewText = "Vista oficial simulada del recorrido";

/** «Visita a cliente» del recorrido: seis preguntas, así «Ver las 6 respuestas» del lienzo. */
export const visitForm = Object.freeze({
  name: "Visita a cliente", submitLabel: "Enviar visita", prefix: "VIS", audience: "Both",
  questions: Object.freeze([
    { label: "Cliente", type: "ShortText", required: true, maxLength: "80" },
    { label: "Fallas", type: "MultiChoice", options: ["Pérdida de agua", "Ruido", "No enciende"], min: "1", max: "2" },
    { label: "Horas", type: "Number", decimals: "1", required: true },
    { label: "Fecha de la visita", type: "Date", required: true },
    { label: "Conforme", type: "YesNo", required: true },
    { label: "Observaciones", type: "LongText" },
  ]),
});

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
/** El nombre de un campo, con el asterisco de obligatorio o sin él. */
export const fieldName = (label) => new RegExp(`^${escapeRegExp(label)}(?: \\*)?$`, "u");
const visibleFirst = (locator) => locator.filter({ visible: true }).first();

/** La clave de una pregunta en lo que viaja a WhatsApp (`field_<id sin guiones>`), la de las opciones de un catálogo. */
export function flowKey(fieldId) {
  assert.match(String(fieldId ?? ""), /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu, "La pregunta es un id.");
  return `field_${fieldId.replaceAll("-", "").toLowerCase()}`;
}

/** Las preguntas de la ficha por su texto. */
export function questionsByLabel(detail) {
  assert.ok(Array.isArray(detail?.questions), "La ficha trae sus preguntas.");
  return Object.fromEntries(detail.questions.map((question) => [question.label, question]));
}

/** Los ids de las opciones propias de una pregunta, en el orden pedido. */
export function choiceIds(question, labels) {
  return labels.map((label) => {
    const option = question?.options?.find((item) => item.label === label);
    assert.ok(option, `«${label}» es una opción de «${question?.label}».`);
    return option.choiceId;
  });
}

/** Los ids que ofreció WhatsApp para un catálogo, por el título de cada opción. */
export function offeredIds(flow, fieldId, titles) {
  const offered = flow?.data?.[flowKey(fieldId)];
  assert.ok(Array.isArray(offered), "El formulario llevó las opciones del catálogo.");
  return titles.map((title) => {
    const option = offered.find((item) => item.title === title);
    assert.ok(option, `WhatsApp ofreció «${title}».`);
    return option.id;
  });
}

/** El número que sigue a los guardados: VIS-000001, VIS-000002… */
export const recordNumber = (prefix, count) => `${prefix}-${String(count).padStart(6, "0")}`;

async function waitValue(locator, expected, timeout = 10_000) {
  let value;
  for (const deadline = Date.now() + timeout; Date.now() < deadline; await pause(100)) {
    value = await locator.inputValue();
    if (value === expected) return;
  }
  assert.equal(value, expected, "El mensaje que propone el diálogo.");
}

// ── El editor ───────────────────────────────────────────────────────────────────────────────────────────────────────────
/** «Formularios» por su dirección; devuelve el listado. */
export function newFormControls(page) {
  return page.getByRole("button", { name: "Nuevo formulario", exact: true })
    .or(page.getByRole("link", { name: "Nuevo formulario", exact: true }));
}

export async function openForms(page, base) {
  const [list] = await Promise.all([page.waitForResponse(apiResponse("GET", formsApi)), page.goto(new URL(formsRoute, base).href)]);
  assert.equal(list.status(), 200, `El listado de formularios respondió ${list.status()}.`);
  await visibleFirst(newFormControls(page)).waitFor();
  return list.json();
}

/** La ficha de un formulario guardado (la pestaña «Diseño»); devuelve lo que leyó. */
export async function openForm(page, base, form) {
  const [detail] = await Promise.all([page.waitForResponse(apiResponse("GET", `${formsApi}/${form.id}`)), page.goto(new URL(`${formsRoute}/${form.id}`, base).href)]);
  assert.equal(detail.status(), 200, `La ficha respondió ${detail.status()}.`);
  await visibleFirst(page.getByRole("heading", { name: form.name, exact: true })).waitFor();
  await visibleFirst(questionsSection(page)).waitFor();
  return detail.json();
}

export async function formDetail(page, formId) {
  const read = await assistantApi(page, { route: `${formsApi}/${formId}` });
  assert.equal(read.status, 200, `La ficha respondió ${read.status}.`);
  return read.body;
}

/** «Nuevo formulario» desde el listado (en el teléfono, el «+») con sus datos; no lo crea. */
export async function startForm(page, base, { name, submitLabel, prefix, audience }) {
  assert.ok(name && (!audience || audience in audienceLabels), "Un formulario con su nombre y para quién es.");
  await openForms(page, base);
  const newForm = visibleFirst(newFormControls(page));
  const opensMenu = await newForm.evaluate((element) => element.tagName === "BUTTON");
  await newForm.click();
  if (opensMenu) await visibleFirst(page.getByRole("menuitem", { name: "Desde cero", exact: true })
    .or(page.getByRole("link", { name: "Desde cero", exact: true }))).click();
  await visibleFirst(page.getByRole("heading", { name: "Nuevo formulario", exact: true })).waitFor();
  await page.getByRole("textbox", { name: fieldName("Nombre") }).fill(name);
  if (submitLabel) await page.getByRole("textbox", { name: fieldName("Texto del botón final") }).fill(submitLabel);
  if (prefix) await page.getByRole("textbox", { name: fieldName("Prefijo de numeración") }).fill(prefix);
  if (audience) await pick(page, page, "Para quién es", audienceLabels[audience]);
}

const questionsSection = (page) => page.getByRole("region", { name: "Preguntas", exact: true });

/** Una parte de «Diseño» en un formulario guardado: «Diseño», «General», «Preguntas», «Canales» o «Lectura». */
export async function openDesignView(page, view) {
  await page.getByRole("group", { name: "Partes del diseño", exact: true }).getByRole("button", { name: view, exact: true }).click();
}

/** La pregunta o el título que se está editando: ocupa el lugar de la lista, en la compu y en el teléfono. */
export const questionPanel = (page) => page.locator("[data-slot=question-panel]");

/** «Editar <pregunta>», que es toda su fila. Devuelve la pregunta abierta. */
export async function openQuestion(page, label) {
  await visibleFirst(questionsSection(page).getByRole("button", { name: `Editar ${label}`, exact: true })).click();
  await questionPanel(page).waitFor();
  return questionPanel(page);
}

/** «Listo»: vuelve a la lista, con lo cargado en el borrador y sin guardar. */
export async function closeQuestion(page) {
  await questionPanel(page).getByRole("button", { name: "Listo", exact: true }).click();
  await questionPanel(page).waitFor({ state: "detached" });
}

/** Lo que dice la fila de una pregunta a la derecha: su tipo y, para el lector, si es obligatoria. */
export const questionSummary = (page, text) => visibleFirst(questionsSection(page).getByText(new RegExp(`^${escapeRegExp(text)}(?:, Obligatoria)?$`, "u")));

/** Carga lo que pide cada tipo: largo, decimales, opciones, catálogo, cuántas y si es obligatoria. */
async function fillQuestion(page, scope, question) {
  const box = (label) => scope.getByRole("textbox", { name: fieldName(label) });
  if (question.maxLength !== undefined) await box("Largo máximo").fill(question.maxLength);
  if (question.decimals !== undefined) await box("Decimales").fill(question.decimals);
  for (const [index, option] of (question.options ?? []).entries()) {
    // Una pregunta nueva de opciones trae dos vacías.
    if (index >= 2) await scope.getByRole("button", { name: "Agregar opción", exact: true }).click();
    await scope.getByRole("textbox", { name: `Opción ${index + 1}`, exact: true }).fill(option);
  }
  if (question.catalog) {
    // El combo (111): los catálogos vienen del servidor, así que se busca adentro de la lista, que tiene el foco.
    await pickerButton(scope, "Catálogo").click();
    await pickerSearch(page, "Catálogo").fill(question.catalog);
    await page.getByRole("option", { name: new RegExp(`^${escapeRegExp(question.catalog)}(?:\\s|$)`, "u") }).first().click();
    await page.getByRole("listbox").waitFor({ state: "hidden" });
    if (question.multiple) await scope.getByRole("checkbox", { name: "Permitir elegir varias", exact: true }).click();
  }
  if (question.min !== undefined) await box("Mínimo").fill(question.min);
  if (question.max !== undefined) await box("Máximo").fill(question.max);
  if (question.required !== undefined) {
    const required = scope.getByRole("checkbox", { name: "Obligatoria", exact: true });
    if (await required.isChecked() !== question.required) await required.click();
  }
}

/** «Agregar pregunta» con su texto, su tipo y lo que el tipo pide; «Listo» la deja en el borrador, sin guardar. */
export async function addQuestion(page, question) {
  assert.ok(question?.label && question.type in editorQuestionTypeLabels, "Una pregunta con su texto y un tipo de la pantalla.");
  await visibleFirst(questionsSection(page).getByRole("button", { name: "Agregar pregunta", exact: true })).click();
  const scope = questionPanel(page);
  await scope.getByRole("textbox", { name: fieldName("Pregunta") }).fill(question.label);
  if (question.type !== "ShortText") await pick(page, scope, "Tipo de respuesta", editorQuestionTypeLabels[question.type]);
  await fillQuestion(page, scope, question);
  await closeQuestion(page);
}

/** «Agregar título», del ⋮ «Más para agregar», con su texto. */
export async function addTitle(page, text) {
  await questionsSection(page).getByRole("button", { name: "Más para agregar", exact: true }).click();
  await page.getByRole("menuitem", { name: "Agregar título", exact: true }).click();
  await questionPanel(page).getByRole("textbox", { name: fieldName("Título") }).fill(text);
  await closeQuestion(page);
}

/** «Editar <pregunta>» y los cambios pedidos; «Listo», sin guardar. */
export async function editQuestion(page, label, changes, { then } = {}) {
  const scope = await openQuestion(page, label);
  await fillQuestion(page, scope, changes);
  // `then` sigue en la pregunta abierta (los filtros de la E16), antes de «Listo»; lo que devuelve, vuelve.
  const result = then ? await then(scope) : undefined;
  await closeQuestion(page);
  return result;
}

/** Arma un formulario nuevo por la pantalla: sus datos, un título si lo trae y sus preguntas. No lo crea. */
export async function draftForm(page, base, form, { title } = {}) {
  await startForm(page, base, form);
  if (title) await addTitle(page, title);
  for (const question of form.questions) await addQuestion(page, question);
}

/** «Guardar borrador»: el `POST` con su Idempotency-Key, 201, y la ficha del formulario creado. Devuelve la ficha. */
export async function createForm(page) {
  const response = await act(page, apiResponse("POST", formsApi),
    () => visibleFirst(page.getByRole("button", { name: "Guardar borrador", exact: true })).click(), { status: 201 });
  assert.ok(response.request().headers()["idempotency-key"], "Crear manda su Idempotency-Key.");
  const form = await response.json();
  await page.waitForURL((url) => url.pathname === `${formsRoute}/${form.id}`);
  await page.getByText("Creamos el formulario.", { exact: true }).first().waitFor();
  return form;
}

/** «Guardar cambios», el de la banda o el fijo del teléfono: el `PUT` del borrador y su aviso. */
export async function saveForm(page, form) {
  const response = await act(page, apiResponse("PUT", `${formsApi}/${form.id}/draft`),
    () => page.getByRole("button", { name: "Guardar cambios", exact: true }).filter({ visible: true }).last().click(), { status: 200 });
  await page.getByText(`Guardamos los cambios de ${form.name}.`, { exact: true }).first().waitFor();
  return response.json();
}

/**
 * «Publicar en WhatsApp»: la comprobación, el diálogo de la versión y «Publicar versión N» (202, con su Idempotency-Key). Con
 * `observePublishing`, la consulta del estado espera hasta ver «Publicando la versión N» en la banda: el trabajador de prueba
 * publica en milisegundos. Termina con «Publicamos la versión N.» y «Publicado · versión N».
 */
export async function publishForm(page, form, version, { observePublishing = false, warnings = [] } = {}) {
  const checked = await act(page, apiResponse("POST", `${formsApi}/${form.id}/publication-checks`),
    () => visibleFirst(page.getByRole("button", { name: "Publicar en WhatsApp", exact: true })).click(), { status: 200 });
  const check = await checked.json();
  assert.equal(check.canPublish, true, "El formulario se puede publicar.");
  assert.equal(check.nextVersionNumber, version, `Sale la versión ${version}.`);
  const dialog = page.getByRole("dialog", { name: new RegExp(`^Publicar la versión ${version}(?: en WhatsApp)?$`, "u") });
  await dialog.waitFor();
  // Los avisos (E16) no frenan: la zona «Avisos» y cada texto, y se publica igual.
  if (warnings.length > 0) await visibleFirst(dialog.getByText("Avisos", { exact: true })).waitFor();
  for (const text of warnings) await visibleFirst(dialog.getByText(text, { exact: true })).waitFor();
  let release = () => {};
  const held = new Promise((resolve) => { release = resolve; });
  const poll = (url) => new RegExp(`^${escapeRegExp(formsApi)}/${form.id}/publications/[0-9a-f-]{36}$`, "u").test(url.pathname);
  const hold = async (route) => { await held; await route.fallback(); };
  if (observePublishing) await page.route(poll, hold);
  let accepted;
  try {
    accepted = await act(page, apiResponse("POST", `${formsApi}/${form.id}/publications`),
      () => dialog.getByRole("button", { name: `Publicar versión ${version}`, exact: true }).click(), { status: 202 });
    await dialog.waitFor({ state: "hidden" });
    if (observePublishing) await visibleFirst(page.getByText(`Publicando la versión ${version}`, { exact: true })).waitFor();
  } finally {
    release();
    if (observePublishing) await page.unroute(poll, hold);
  }
  const key = accepted.request().headers()["idempotency-key"];
  assert.ok(key, "Publicar manda su Idempotency-Key.");
  const { publicationId } = await accepted.json();
  await page.getByText(`Publicamos la versión ${version}.`, { exact: true }).first().waitFor({ timeout: 60_000 });
  await visibleFirst(page.getByText(`Publicado · versión ${version}`, { exact: true })).waitFor();
  return { publicationId, key, check };
}

/** Lo que pide la vista oficial a Meta, que acá nunca sale: una página simulada en su lugar. */
const metaHost = (url) => url.hostname === "facebook.com" || url.hostname.endsWith(".facebook.com");

/**
 * «Ver vista oficial», en la banda en los dos anchos: la URL de la versión, el marco con la vista y «Abrir en otra
 * pestaña» a esa misma URL. El marco carga una página simulada: nada va a Meta. Cierra el diálogo y devuelve la URL.
 */
export async function openOfficialPreview(page, form, version, { phone = false } = {}) {
  const asked = [];
  const stub = async (route) => {
    asked.push(new URL(route.request().url()).hostname);
    await route.fulfill({ status: 200, contentType: "text/html; charset=utf-8",
      body: `<!doctype html><html lang="es"><meta charset="utf-8"><title>WhatsApp</title><main><h1>${officialPreviewText}</h1></main></html>` });
  };
  await page.route(metaHost, stub);
  try {
    const preview = new RegExp(`^${escapeRegExp(formsApi)}/${form.id}/versions/[0-9a-f-]{36}/preview$`, "u");
    const open = () => visibleFirst(page.getByRole("button", { name: "Ver vista oficial", exact: true })).click();
    const response = await act(page, (reply) => reply.request().method() === "GET" && preview.test(new URL(reply.url()).pathname), open, { status: 200 });
    const { url } = await response.json();
    assert.match(url, /^https:\/\/business\.facebook\.com\/wa\/manage\/flows\/flow-sim-/u, "La vista oficial es la de Meta (la del cliente de prueba).");
    const dialog = page.getByRole("dialog", { name: phone ? /^Vista oficial/u : `Vista oficial · versión ${version}` });
    await dialog.waitFor();
    if (phone) await dialog.getByText(`Versión ${version}`, { exact: true }).first().waitFor();
    const frameTitle = `Vista oficial de WhatsApp · versión ${version}`;
    const frame = dialog.locator(`iframe[title="${frameTitle}"]`);
    await frame.waitFor();
    assert.equal(await frame.getAttribute("src"), url, "El marco carga la URL de la versión.");
    await page.frameLocator(`iframe[title="${frameTitle}"]`).getByRole("heading", { name: officialPreviewText, exact: true }).waitFor();
    assert.equal(await dialog.getByRole("link", { name: "Abrir en otra pestaña", exact: true }).first().getAttribute("href"), url);
    assert.ok(asked.length > 0 && asked.every((host) => host === "business.facebook.com"), "Solo se pidió la vista, y la respondió la simulada.");
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    return url;
  } finally {
    await page.unroute(metaHost, stub);
  }
}

// ── Chats ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Un cliente escribe al número del control y el bot hace su parte: la bienvenida y, si tiene cuenta, «Vincular mi cuenta», que
 * toca. Después se entrega lo que contestó el bot, así nada queda «pendiente» y se puede mandar un formulario.
 */
export async function customerWrites(org, text) {
  assert.equal((await org("orgInbound", { text })).status, 200, "El mensaje entró al webhook.");
  let turn = await org("orgProcess");
  if (turn.buttons.some((button) => button.id === "bot.link")) {
    assert.equal((await org("orgInbound", { reply: { type: "button", id: "bot.link" } })).status, 200, "El botón entró al webhook.");
    turn = await org("orgProcess");
  }
  await org("orgDeliver");
  return turn;
}

/** La conversación de ese teléfono en la bandeja (Clientes, o Internos con `inbox: "internal"`), sin mostrarlo. */
export async function conversationOf(page, phone, { inbox = "customers" } = {}) {
  // El mensaje entra por la cola: con la máquina cargada, el chat puede tardar un momento en aparecer.
  for (const deadline = Date.now() + 15_000; ; await pause(300)) {
    const list = await assistantApi(page, { route: chatsApiOf(inbox) });
    assert.equal(list.status, 200, `La bandeja respondió ${list.status}.`);
    const conversation = list.body.conversations.items.find((item) => item.displayNumber === phone);
    if (conversation) return conversation;
    assert.ok(Date.now() < deadline, "La conversación de esa persona está en la bandeja.");
  }
}

/** El chat por su dirección (en Internos, con `?inbox=internal`): su detalle y los formularios que se le pueden mandar, como los lee la pantalla. */
export async function openChat(page, base, conversationId, { inbox = "customers" } = {}) {
  const detailPath = `${chatsApiOf(inbox)}/${conversationId}`;
  const route = `/org/whatsapp/chats/${conversationId}${inbox === "internal" ? "?inbox=internal" : ""}`;
  await page.goto(new URL(route, base).href);
  await chatLog(page).waitFor();
  // Un aviso en vivo puede haber solicitado los mismos recursos en el documento anterior.
  const [detail, forms] = await Promise.all([
    assistantApi(page, { route: detailPath }),
    assistantApi(page, { route: `${detailPath}/forms` }),
  ]);
  assert.equal(detail.status, 200, `El chat respondió ${detail.status}.`);
  assert.equal(forms.status, 200, `Los formularios del chat respondieron ${forms.status}.`);
  return { detail: detail.body, forms: forms.body };
}

export const chatLog = (page) => page.getByRole("log", { name: /^Mensajes con /u });

/** En el teléfono, lo que no está a la vista va en el ⋮ de la barra (moreActions de Page). Mientras una acción espera su respuesta («Tomar»), no se abre (115). */
async function barAction(page, label) {
  await visibleFirst(page.getByRole("button", { name: /^Acciones de /u }).and(page.locator(':not([aria-busy="true"])'))).click();
  await page.getByRole("menuitem", { name: label, exact: true }).click();
}

/** «Tomar» (en el teléfono, en el ⋮): el chat queda de quien tiene la sesión. */
export async function takeChat(page, conversationId, { phone = false, inbox = "customers" } = {}) {
  await act(page, apiResponse("POST", `${chatsApiOf(inbox)}/${conversationId}/take`),
    () => phone ? barAction(page, "Tomar") : page.getByRole("button", { name: "Tomar", exact: true }).click(), { status: 200 });
}

/**
 * «Enviar formulario» (en el teléfono, en el ⋮; con `resend`, el diálogo que ya abrió «Mandar de nuevo»): elige el
 * formulario y espera las opciones de esta persona. Devuelve el diálogo, sin mandar nada.
 */
export async function chooseChatForm(page, formName, { phone = false, resend = false } = {}) {
  if (!resend) {
    if (phone) await barAction(page, "Enviar formulario");
    else await visibleFirst(page.getByRole("button", { name: "Enviar formulario", exact: true })).click();
  }
  const dialog = page.getByRole("dialog", { name: /^Enviar un formulario/u });
  await dialog.waitFor();
  await pick(page, dialog, "Formulario", formName);
  await dialog.getByText("Preparando las opciones para esta persona…", { exact: true }).waitFor({ state: "hidden" });
  return dialog;
}

/**
 * «Enviar formulario» (o, con `resend`, el diálogo que ya abrió «Mandar de nuevo»): elige el formulario, espera las opciones
 * de esta persona y manda con el mensaje que propone (202). `expectedMessage` es ese mensaje; `optionsText`, lo que dice de
 * las opciones de un catálogo («3 opciones»).
 */
export async function sendFormFromChat(page, conversationId, formName, { phone = false, resend = false, expectedMessage, optionsText, inbox = "customers" } = {}) {
  const dialog = await chooseChatForm(page, formName, { phone, resend });
  if (optionsText) await dialog.getByText(optionsText, { exact: true }).first().waitFor();
  if (expectedMessage) await waitValue(dialog.getByRole("textbox", { name: /^Mensaje que lo acompaña/u }), expectedMessage);
  await act(page, apiResponse("POST", `${chatsApiOf(inbox)}/${conversationId}/forms`),
    () => dialog.getByRole("button", { name: "Enviar formulario", exact: true }).click(), { status: 202 });
  await dialog.waitFor({ state: "hidden" });
}

/** Entrega el formulario que salió y devuelve lo que llegó a WhatsApp, sin su flow_token. */
export async function deliverForm(org, expectedCount) {
  const delivered = await org("orgDeliver");
  assert.equal(delivered.flowsCount, expectedCount, "Salió un formulario más por WhatsApp.");
  const flow = delivered.lastFlow;
  assert.equal(flow?.screen, "FORM", "El formulario abre en su pantalla.");
  assert.equal(flow.index, expectedCount - 1);
  assert.ok(!Object.keys(flow).some((key) => /token/iu.test(key)), "El control no muestra el flow_token.");
  return flow;
}

/** La persona responde el formulario (el último que recibió, o el de `flowIndex`); se procesa y se entrega lo que salga. */
export async function answerForm(org, answers, flowIndex) {
  const reply = await org("orgFormReply", flowIndex === undefined ? { answers } : { answers, flowIndex });
  assert.equal(reply.status, 200, "La respuesta firmada entró al webhook.");
  await org("orgProcess");
  await org("orgDeliver");
}

/** Las respuestas de formulario que entraron al chat, como las lee la pantalla. */
export async function inboundForms(page, conversationId) {
  const read = await assistantApi(page, { route: `${customerChatsApi}/${conversationId}` });
  assert.equal(read.status, 200, `El chat respondió ${read.status}.`);
  return read.body.messages.items.filter((message) => message.kind === "Form" && message.direction === "Inbound").map((message) => message.form);
}

/** La respuesta guardada con ese número. */
export async function savedForm(page, conversationId, displayNumber) {
  const form = (await inboundForms(page, conversationId)).find((item) => item.displayNumber === displayNumber);
  assert.ok(form, `La respuesta ${displayNumber} entró al chat.`);
  assert.equal(form.state, "Saved", `La respuesta ${displayNumber} se guardó.`);
  return { ...form, byLabel: Object.fromEntries((form.values ?? []).map((value) => [value.label, value])) };
}

/**
 * La tarjeta de la respuesta, ya recargado el chat: «Guardada como …» y «Ver las N respuestas», que en la compu la despliega y
 * en el teléfono abre la hoja con el nombre del formulario. Devuelve dónde quedaron todas las respuestas.
 */
export async function openAnswers(page, { displayNumber, count, formName, phone = false }) {
  const log = chatLog(page);
  await log.getByText(`Guardada como ${displayNumber}`, { exact: true }).first().waitFor();
  await log.getByRole("button", { name: `Ver las ${count} respuestas`, exact: true }).last().click();
  if (!phone) return log;
  const sheet = page.getByRole("dialog", { name: formName, exact: true });
  await sheet.waitFor();
  return sheet;
}

/** «Motivos de visita» de Catálogos (E12) si ya está en la organización; si no, la arma a mano con sus tres motivos. */
export async function visitReasonsCatalog(page, base, { phone = false } = {}) {
  const list = await openCatalogs(page, base);
  const existing = list.items?.find((item) => item.name === "Motivos de visita");
  if (existing) return existing;
  await startCatalog(page, { name: "Motivos de visita", description: "Por qué se visita a un cliente." });
  await addOptions(page, visitReasons.map((text) => ({ text })), { phone });
  return createCatalog(page);
}

// ── El recorrido ────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Los tres pasos, con la pestaña de la organización (`page`), la de Plataforma (`platformPage`), el ancho, el entorno con su
 * control de WhatsApp (`env`), la base, las sesiones del recorrido (`login`, `signOut`), la Dueña, su organización y el
 * operador. Lo que arma un paso lo usa el siguiente.
 */
export function formulariosSteps(ctx) {
  const { page, platformPage, width, env, base, owner, organization } = ctx;
  const phone = width < 768;
  const customer = formulariosPhones[width];
  let org; let form; let conversationId; let flows = 0;

  const asOwner = async () => {
    await page.goto(new URL("/org", base).href);
    const loginBox = page.getByRole("textbox", { name: "Correo electrónico", exact: true }).or(page.getByRole("link", { name: "Ingresá", exact: true }));
    const inside = page.getByRole("button", { name: new RegExp(`, ${escapeRegExp(organization)}$`, "u") }).or(page.getByRole("navigation", { name: "Secciones", exact: true }));
    await loginBox.or(inside).filter({ visible: true }).first().waitFor({ timeout: 30_000 });
    if (await loginBox.filter({ visible: true }).count()) await ctx.login(owner, "business", page);
  };
  // Lo que usan los tres pasos: la Dueña adentro, Formularios y WhatsApp prendidos por Plataforma y el número conectado.
  const prepared = async () => {
    if (org) return;
    await asOwner();
    const { tenantId } = await sessionOf(page);
    await enableModule(platformPage, base, tenantId, formsModuleName, `Recorrido de Formularios a ${width}.`, ctx.operator);
    await enableModule(platformPage, base, tenantId, "WhatsApp", `Recorrido de Formularios a ${width}: el número de prueba.`, ctx.operator);
    org = await env.whatsapp.begin(`walkthrough-e14-${width}`, customer);
    assert.equal(typeof (await org("orgNumber", { tenantId })).numberId, "string", "El control conectó el número.");
  };
  const published = () => {
    assert.ok(form && org, "Mandar y usar un catálogo siguen a «Publicar un formulario», que arma «Visita a cliente».");
    return form;
  };
  const chat = () => {
    assert.ok(conversationId, "Usar un catálogo sigue a «Mandar un formulario», que abre el chat con el cliente.");
    return conversationId;
  };

  return {
    "01": async () => {
      await prepared();
      await draftForm(page, base, visitForm);
      form = await createForm(page);
      assert.deepEqual(form.questions.map((question) => question.type), ["ShortText", "MultiChoice", "Number", "Date", "YesNo", "LongText"]);
      await publishForm(page, form, 1);
      // El recorrido del lienzo: desde «Formularios», «Fallas» pasa a hasta 3, se guarda y sale la versión 2.
      await openForms(page, base);
      await visibleFirst(page.getByText("Versión 1", { exact: true })).waitFor();
      await openForm(page, base, form);
      await editQuestion(page, "Fallas", { max: "3" });
      await questionSummary(page, "Elegir varias, hasta 3").waitFor();
      await saveForm(page, form);
      await publishForm(page, form, 2, { observePublishing: true });
      await openOfficialPreview(page, form, 2, { phone });
      return "«Visita a cliente» armado por la pantalla y publicado; «Fallas» pasó a hasta 3, se guardó y la versión 2 pasó por «Publicando la versión 2» a «Publicado · versión 2». La vista oficial abrió su URL en el marco (simulada) con «Abrir en otra pestaña».";
    },
    "02": async () => {
      const current = published();
      await customerWrites(org, "Hola, quiero coordinar la visita.");
      conversationId = (await conversationOf(page, customer)).id;
      await openChat(page, base, conversationId);
      await takeChat(page, conversationId, { phone });
      const { forms } = await openChat(page, base, conversationId);
      assert.equal(forms.available, true, "Tomado y sin envíos pendientes, se le puede mandar un formulario.");
      await sendFormFromChat(page, conversationId, current.name, { phone, expectedMessage: `Completá el formulario «${current.name}».` });
      const flow = await deliverForm(org, ++flows);
      assert.equal(flow.body, `Completá el formulario «${current.name}».`);
      const questions = questionsByLabel(await formDetail(page, current.id));
      await answerForm(org, {
        [questions.Cliente.fieldId]: "Metalúrgica Sur",
        [questions.Fallas.fieldId]: choiceIds(questions.Fallas, ["Ruido"]),
        [questions.Horas.fieldId]: "3,5",
        [questions["Fecha de la visita"].fieldId]: "2026-12-03",
        [questions.Conforme.fieldId]: "true",
      });
      const saved = await savedForm(page, conversationId, "VIS-000001");
      assert.equal(saved.byLabel.Horas.value, "3,5");
      assert.equal(saved.byLabel.Observaciones?.value ?? null, null, "Las observaciones quedaron sin respuesta.");
      await openChat(page, base, conversationId);
      const answers = await openAnswers(page, { displayNumber: "VIS-000001", count: 6, formName: current.name, phone });
      await answers.getByText("Sin respuesta", { exact: true }).first().waitFor();
      await answers.getByText("Metalúrgica Sur", { exact: true }).first().waitFor();
      if (phone) await page.keyboard.press("Escape");
      return "El cliente escribió y la Dueña tomó el chat; «Enviar formulario» propuso «Completá el formulario «Visita a cliente».», salió por el canal de prueba y la respuesta, al recargar, dijo «Guardada como VIS-000001»; «Ver las 6 respuestas» mostró «Sin respuesta» en las observaciones.";
    },
    "03": async () => {
      const current = published();
      const id = chat();
      const catalog = await visitReasonsCatalog(page, base, { phone });
      await openForm(page, base, current);
      await addQuestion(page, { label: "Motivo", type: "Catalog", catalog: catalog.name, multiple: true, max: "2" });
      await questionSummary(page, "Elegir de un catálogo, varias, hasta 2").waitFor();
      await saveForm(page, current);
      await publishForm(page, current, 3);
      await openChat(page, base, id);
      await sendFormFromChat(page, id, current.name, { phone, optionsText: /^\d+ opciones$/u });
      const flow = await deliverForm(org, ++flows);
      const questions = questionsByLabel(await formDetail(page, current.id));
      const reasons = [visitReasons[0], visitReasons[2]];
      await answerForm(org, {
        [questions.Cliente.fieldId]: "Metalúrgica Sur",
        [questions.Fallas.fieldId]: choiceIds(questions.Fallas, ["Pérdida de agua", "No enciende"]),
        [questions.Horas.fieldId]: "2",
        [questions["Fecha de la visita"].fieldId]: "2026-12-04",
        [questions.Conforme.fieldId]: "false",
        [questions.Motivo.fieldId]: offeredIds(flow, questions.Motivo.fieldId, reasons),
      });
      const saved = await savedForm(page, id, "VIS-000002");
      assert.equal(saved.byLabel.Motivo.catalogName, catalog.name, "La respuesta dice de qué catálogo salió.");
      assert.deepEqual([...saved.byLabel.Motivo.value].sort(), [...reasons].sort());
      await openChat(page, base, id);
      const answers = await openAnswers(page, { displayNumber: "VIS-000002", count: 7, formName: current.name, phone });
      await answers.getByText(catalog.name, { exact: true }).first().waitFor();
      if (phone) await page.keyboard.press("Escape");
      await signOutOwner(ctx);
      return `«Motivo» de «Motivos de visita» (varias, hasta 2) se guardó y salió en la versión 3; el diálogo dijo sus opciones y la respuesta con «${reasons.join("» y «")}» volvió «Guardada como VIS-000002», con el catálogo debajo.`;
    },
  };
}

/**
 * Inicio de la organización. En el teléfono espera la barra «Secciones», que se dibuja después de la carga: `signOutMobile`
 * mira si está «Más» sin esperarla, y si todavía no la ve busca «Volver a Más», que en Inicio no existe (CIC-05 a 390).
 */
async function openOrganizationHome({ page, base, width }) {
  await page.goto(new URL("/org", base).href);
  if (width < 768) await page.getByRole("navigation", { name: "Secciones", exact: true }).waitFor();
}

/**
 * La Dueña sale. En el teléfono, un chat esconde la barra «Secciones» y su flecha vuelve a la lista de chats, así que no
 * están ni «Más» ni «Volver a Más»: primero vuelve a Inicio de la organización, que tiene la barra.
 */
export async function signOutOwner(ctx) {
  if (ctx.width < 768 && /^\/org\/whatsapp\/chats\/[^/]+/u.test(new URL(ctx.page.url()).pathname)) await openOrganizationHome(ctx);
  await ctx.signOut(ctx.page, ctx.organization);
}

/**
 * La Dueña sale desde Inicio de la organización, al terminar un recorrido o cuando falla un paso: deja atrás cualquier
 * pantalla, también un chat o una respuesta, que esconden la barra «Secciones» en el teléfono.
 */
export async function signOutOwnerFromHome(ctx) {
  await openOrganizationHome(ctx);
  await ctx.signOut(ctx.page, ctx.organization);
}

/**
 * Sigue a Catálogos en las mismas pestañas; arranca y termina con la Dueña afuera, también si un paso falla. Si falla, sale
 * después de la captura del paso, así la captura muestra la pantalla donde quedó y no la portada.
 */
export async function runFormulariosJourney(ctx) {
  assert.ok(ctx?.platformPage && ctx.page && typeof ctx.base === "object", "Formularios necesita la pestaña de la organización y la de Plataforma.");
  assert.equal(typeof ctx.env?.whatsapp?.begin, "function", "Formularios necesita el control de WhatsApp del entorno.");
  assert.ok(ctx.width in formulariosPhones, "Formularios corre a 1440 o a 390.");
  assert.ok([ctx.record, ctx.login, ctx.signOut].every((value) => typeof value === "function")
    && [ctx.owner, ctx.organization, ctx.operator].every((value) => typeof value === "string" && value.length > 0),
    "Formularios sigue al recorrido: necesita sus sesiones, la Dueña, su organización y el operador.");
  const steps = formulariosSteps(ctx);
  for (const { id } of formulariosDefinitions) {
    const key = id.slice("FOR-".length);
    try {
      await ctx.record(id, ctx.width, () => ctx.page, steps[key],
        (error) => `Ruta ${new URL(ctx.page.url()).pathname}; ${error.name}. Los teléfonos, los códigos y los enlaces se omiten.`);
    } catch (error) {
      await signOutOwner(ctx).catch(() => {});
      throw error;
    }
  }
}
