import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
import { assistantApi } from "./assistant-real-ui.mjs";
import { chooseBarAction } from "./e2e-completo-menu-barra.mjs";
import { pickerButton, pickerSearch } from "./e2e-pieza.mjs";
import { createActionRoles } from "./recorrido-usuario-acciones.mjs";
import { nationalPhone } from "./recorrido-usuario-e11.mjs";
import {
  act, addFields, addOptions, apiResponse, catalogsApi, createCatalog, enableModule, ensureDisplayName, formsModuleName, openCatalog, openCatalogs,
  pick, saveCatalog, sessionOf, setOptionFields, startCatalog,
} from "./recorrido-usuario-forms.mjs";
import {
  chooseChatForm, conversationOf, createForm, customerWrites, deliverForm, draftForm, editQuestion, fieldName, flowKey, formDetail, internalChatsApi,
  openChat, openForm, publishForm, questionsByLabel, saveForm, sendFormFromChat, signOutOwner, takeChat,
} from "./recorrido-usuario-formularios.mjs";
import { sendWithCooldown } from "./recorrido-usuario-whatsapp.mjs";
import { plainTextBody } from "./test-e2e-real-mail.mjs";
import { fillOtp } from "./test-e2e-real-ui.mjs";

// Datos de las personas en el recorrido de usuario (E16, verificación): `una-zona-para-cada-persona`, el recorrido del lienzo
// (docs/design/recorridos), más sacar a una persona y revocar la invitación de otra con «Zona» cargada, con sus valores
// borrados. Arma lo suyo sin depender de otras etapas: «Zonas de reparto» (Centro, Norte y Sur), «Clientes de reparto» (dos de
// Centro, uno de Norte y uno de Sur), el dato «Zona», a Juan (acepta su invitación en otro navegador, con un rol que carga
// respuestas, y suma su WhatsApp) y a Ana (invitada, sin entrar). La Dueña también suma su WhatsApp y queda sin «Zona»: es a
// quien no se le manda. Cada uno escribe al número de prueba de su escenario (el control de WhatsApp del entorno, sin Meta),
// así su chat entra a Internos; el formulario sale por el canal de prueba (`orgDeliver`). Las piezas de acá las usa también el
// E2E real de la etapa (test-e2e-real-datos-personas.mjs).

const definition = (id, title, expected, extra = {}) => ({ id: `DAT-${id}`, title: `Datos de las personas · ${title}`, expected, ...extra });
export const datosPersonasDefinitions = [
  definition("01", "Define «Zona»", "Plataforma prende Formularios y WhatsApp, y el control conecta dos números sin Meta. La Dueña arma «Zonas de reparto» (Centro, Norte y Sur) y «Clientes de reparto», y en «Datos de las personas» «Agregar dato» define «Zona»: la clave nace del nombre («zona»), «Tipo» › «De un catálogo» y «Catálogo» › «Zonas de reparto» en el mismo combo de los campos; «Guardar» la deja en la tabla, activa.", { controlled: true }),
  definition("02", "Se la carga a cada persona", "Juan acepta su invitación en otro navegador, con un rol que carga respuestas, y suma su WhatsApp; Ana queda invitada; la Dueña suma el suyo. En la ficha de Juan, la pestaña «Datos» guarda «Zona: Centro» aparte del acceso («Guardamos los datos de la persona.»), y en la de Ana, «Norte». «Personas» dice cuántas son y cuántas no tienen «Zona», entre ellas la Dueña.", { controlled: true }),
  definition("03", "La marca como filtro", "En «Clientes de reparto», «Campos» suma «Zona», de «Zonas de reparto», con «Papel» › «Filtro»; guardado, se carga la zona de cada cliente: dos de Centro, uno de Norte y uno de Sur."),
  definition("04", "Arma el filtro en la pregunta", "«Visita de reparto», para empleados, con «Cliente» de «Clientes de reparto». En la pregunta, «Qué opciones ve cada persona» arranca plegada; abierta, «Agregar filtro» › «Según quien lo recibe» pone solo el campo «Zona» y se elige el dato «Zona». Dice «Como mucho 2 por persona (Centro, la más grande): entra en el desplegable (200).» y cuántas personas no tienen «Zona»; «Como si lo recibiera» con Juan dice «2 opciones» y con la Dueña, que no se le puede mandar. Guardado, el filtro queda en el borrador."),
  definition("05", "Publica con avisos", "«Publicar en WhatsApp» abre la versión 1 con la zona «Avisos»: las personas sin «Zona» («No se le va a poder mandar hasta que tenga el dato.»). Los avisos no frenan: «Publicar versión 1» la publica."),
  definition("06", "A quien no tiene el dato no se le manda", "La Dueña y Juan escriben al número y sus chats entran a Internos. Al chat de la Dueña, «Enviar formulario» › «Visita de reparto» dice «A … le falta el dato «Zona». Cargalo en Datos de las personas.» y no deja mandarlo. A Juan se le manda: el diálogo dice «2 opciones» y WhatsApp recibe solo los dos clientes de Centro, nunca la lista entera.", { controlled: true }),
  definition("07", "Sacar a una persona y revocar una invitación", "Con «Zona» cargada a Juan (Centro) y a Ana (Norte), la Dueña saca a Juan de la organización desde su ficha y revoca la invitación de Ana. Sus valores se borran con la membresía: «Zona» queda sin valores, la auditoría suma dos «Borró los datos de una persona» y «Personas» ya no los muestra."),
];

// Lo que el recorrido no puede hacer sin Meta ni un teléfono (la prueba con Meta de la spec va en la I1 de la etapa 10).
export const datosPersonasManualChecks = [
  "Meta real (I1 de la etapa 10): con el número de una organización de prueba, dos zonas, una persona sin el dato y una persona de dos organizaciones; el formulario llega a un teléfono con las opciones de su zona y a quien no tiene el dato no se le manda.",
];

export const personDataRoute = "/org/datos-de-las-personas";
export const personDataApi = "/api/organization/forms/person-data";

/** Los WhatsApp de la Dueña y de Juan: uno por ancho del recorrido y otro para el E2E, de la fixture y sin usar en otros pasos. */
export const datosPersonasPhones = Object.freeze({
  e2e: Object.freeze({ owner: "+5491134567860", juan: "+5491134567861" }),
  1440: Object.freeze({ owner: "+5491134567862", juan: "+5491134567863" }),
  390: Object.freeze({ owner: "+5491134567866", juan: "+5491134567867" }),
});

export const zonesCatalogName = "Zonas de reparto";
export const zoneOptions = Object.freeze([{ text: "Centro", code: "CEN" }, { text: "Norte", code: "NOR" }, { text: "Sur", code: "SUR" }]);
export const clientsCatalogName = "Clientes de reparto";
/** Los clientes y su zona: Centro tiene dos, así es la combinación más grande. */
export const deliveryClients = Object.freeze([
  { text: "Almacén Don Pedro", code: "CLI-01", zone: "Centro" },
  { text: "Kiosco La Esquina", code: "CLI-02", zone: "Centro" },
  { text: "Ferretería del Norte", code: "CLI-03", zone: "Norte" },
  { text: "Panadería del Sur", code: "CLI-04", zone: "Sur" },
]);
export const zoneData = Object.freeze({ name: "Zona", key: "zona" });
export const juanName = Object.freeze({ first: "Juan", last: "Gómez" });
export const ownerName = Object.freeze({ first: "Lucía", last: "Fernández" });
/** Lo que le toca a cada persona: Juan, Centro; Ana, Norte; la Dueña, nada. */
export const zoneOf = Object.freeze({ juan: "Centro", ana: "Norte" });
/** El rol de Juan: carga respuestas, así cuenta entre quienes reciben el formulario. */
export const juanPermissions = Object.freeze(["formrecords.create"]);

/** «Visita de reparto»: para empleados, con un cliente de «Clientes de reparto» y un comentario. */
export const deliveryForm = Object.freeze({
  name: "Visita de reparto", submitLabel: "Enviar visita", prefix: "VDR", audience: "Employees",
  questions: Object.freeze([
    { label: "Cliente", type: "Catalog", catalog: clientsCatalogName, required: true },
    { label: "Comentario", type: "ShortText", maxLength: "80" },
  ]),
});

/** Los clientes de una zona, por su texto, en orden. */
export const clientsOf = (zone) => deliveryClients.filter((client) => client.zone === zone).map((client) => client.text).sort();
/** La combinación más grande: la zona con más clientes y cuántos tiene. */
export function largestZone() {
  const sizes = zoneOptions.map((zone) => [zone.text, clientsOf(zone.text).length]).sort((left, right) => right[1] - left[1]);
  assert.ok(sizes.length > 1 && sizes[0][1] > sizes[1][1], "Una sola zona es la más grande.");
  return { label: sizes[0][0], max: sizes[0][1] };
}
/** «N persona(s)», como lo escribe la pantalla. */
export const peopleText = (count) => `${count} ${count === 1 ? "persona" : "personas"}`;
/** «N opción(es)» de «Como si lo recibiera» y del diálogo de enviar. */
export const optionsText = (count) => `${count} ${count === 1 ? "opción" : "opciones"}`;
/** El texto del máximo por persona de «Qué opciones ve cada persona» (forms.json, filters.maxFits). */
export const maxFitsText = ({ max, label }, limit = 200) => `Como mucho ${max} por persona (${label}, la más grande): entra en el desplegable (${limit}).`;
/** Cuántas personas no tienen el dato, en la zona de los filtros (forms.json, filters.peopleWithout). */
export const peopleWithoutText = (count, name) => `${peopleText(count)} sin ${name}`;
/**
 * El resumen de «Personas» en la compu («6 personas · 2 sin Zona»): cuántas son y, de cada dato de un catálogo, cuántas no lo
 * tienen. Otros datos de la organización pueden sumar su parte antes o después.
 */
export const peopleSummary = (total, missing, name) =>
  new RegExp(`^${peopleText(total)}(?: · [^·]+)*? · ${missing} sin ${escapeRegExp(name)}(?: · [^·]+)*$`, "u");
/** El aviso de publicar de las personas sin el dato (forms.json, publishDialog.warnings.peopleWithoutData). */
export const peopleWithoutWarning = (count, name) => count === 1
  ? `1 persona sin ${name}. No se le va a poder mandar hasta que tenga el dato.`
  : `${count} personas sin ${name}. No se les va a poder mandar hasta que tengan el dato.`;
/** El motivo del diálogo de enviar a quien le falta el dato (chats.json, sendForm.problems.recipientDataMissing). */
export const dataMissingProblem = (data) => new RegExp(`^A .+ le falta el dato «${escapeRegExp(data)}»\\. Cargalo en Datos de las personas\\.$`, "u");
export const dataMissingPreview = "La persona no tiene el dato necesario; no se le puede mandar el formulario.";
export const valuesSaved = "Guardamos los datos de la persona.";
export const valuesDeletedText = "Borró los datos de una persona";

function escapeRegExp(text) { return text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"); }
const visibleFirst = (locator) => locator.filter({ visible: true }).first();
const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// ── Datos de las personas ───────────────────────────────────────────────────────────────────────────────────────────────
/** «Datos de las personas» por su dirección: los datos y, con «Ver usuarios», las personas. Devuelve los datos. */
export async function openPersonData(page, base) {
  const [list] = await Promise.all([page.waitForResponse(apiResponse("GET", personDataApi)), page.goto(new URL(personDataRoute, base).href)]);
  assert.equal(list.status(), 200, `Los datos de las personas respondieron ${list.status()}.`);
  await visibleFirst(page.getByRole("heading", { name: "Datos de las personas", exact: true })).waitFor();
  return list.json();
}

/** Lo que dice el servidor de los datos y de las personas (las dos tablas de la pantalla). */
export async function personDataState(page) {
  const [data, people] = await Promise.all([
    assistantApi(page, { route: `${personDataApi}?pageSize=100` }), assistantApi(page, { route: `${personDataApi}/values?pageSize=100` }),
  ]);
  assert.equal(data.status, 200, `Los datos respondieron ${data.status}.`);
  assert.equal(people.status, 200, `Las personas respondieron ${people.status}.`);
  return { data: data.body.items, people: people.body.items, peopleTotal: people.body.totalCount };
}

/**
 * «Agregar dato» (en el teléfono, el «+» de la barra): el nombre, la clave que nace de él, «Tipo» › «De un catálogo» y el
 * catálogo en el combo de los campos (111). «Guardar» manda el `POST` con su Idempotency-Key (201). Devuelve la fila y la clave
 * que propuso la pantalla.
 */
export async function definePersonData(page, base, { name, catalog }) {
  await openPersonData(page, base);
  await visibleFirst(page.getByRole("button", { name: "Agregar dato", exact: true })).click();
  const dialog = page.getByRole("dialog", { name: "Agregar dato", exact: true });
  await dialog.waitFor();
  await dialog.getByRole("textbox", { name: fieldName("Nombre") }).fill(name);
  const key = dialog.getByRole("textbox", { name: fieldName("Clave") });
  let proposed = "";
  for (const deadline = Date.now() + 5_000; proposed === "" && Date.now() < deadline;) {
    proposed = await key.inputValue();
    if (proposed === "") await pause(100);
  }
  await pick(page, dialog, "Tipo", "De un catálogo");
  await pickerButton(dialog, "Catálogo").click();
  await pickerSearch(page, "Catálogo").fill(catalog);
  await page.getByRole("option", { name: new RegExp(`^${escapeRegExp(catalog)}(?:\\s|$)`, "u") }).first().click();
  await page.getByRole("listbox").waitFor({ state: "hidden" });
  const response = await act(page, apiResponse("POST", personDataApi), () => dialog.getByRole("button", { name: "Guardar", exact: true }).click(), { status: 201 });
  assert.ok(response.request().headers()["idempotency-key"], "Agregar un dato manda su Idempotency-Key.");
  await dialog.waitFor({ state: "hidden" });
  return { row: await response.json(), key: proposed };
}

/** La ficha de una persona en la pestaña «Datos»: lo que leyó de sus datos (las definiciones, los valores y la versión). */
export async function openMemberData(page, base, memberId, dataName) {
  await Promise.all([page.waitForResponse(apiResponse("GET", `/api/users/${memberId}`)), page.goto(new URL(`/org/usuarios/${memberId}`, base).href)]);
  const read = await act(page, apiResponse("GET", `${personDataApi}/members/${memberId}`),
    () => visibleFirst(page.getByRole("tab", { name: "Datos", exact: true })).click(), { status: 200 });
  await visibleFirst(pickerButton(page, dataName)).waitFor();
  return read.json();
}

/**
 * Carga el valor de un dato de catálogo en la pestaña «Datos» de la ficha (la pieza con las opciones de su fuente) y lo guarda
 * aparte del acceso: el `PUT` por delta y «Guardamos los datos de la persona.». Devuelve lo que mandó.
 */
export async function setMemberData(page, base, memberId, dataName, option) {
  await openMemberData(page, base, memberId, dataName);
  await pick(page, page, dataName, option);
  const saved = await act(page, apiResponse("PUT", `${personDataApi}/members/${memberId}`),
    () => visibleFirst(page.getByRole("button", { name: "Guardar cambios", exact: true })).click(), { status: 200 });
  await visibleFirst(page.getByText(valuesSaved, { exact: true })).waitFor();
  return saved.request().postDataJSON() ?? {};
}

/** Los valores de una persona, como los lee su ficha. */
export async function memberValues(page, memberId) {
  const read = await assistantApi(page, { route: `${personDataApi}/members/${memberId}` });
  assert.equal(read.status, 200, `Los datos de la persona respondieron ${read.status}.`);
  return read.body;
}

// ── Las personas ────────────────────────────────────────────────────────────────────────────────────────────────────────
/** La fila de Usuarios de ese correo: su id de miembro, su estado y, si está invitada, su invitación. */
export async function memberRow(page, email) {
  const listed = await assistantApi(page, { route: `/api/users/paged?search=${encodeURIComponent(email)}&page=1&pageSize=100` });
  assert.equal(listed.status, 200, `Usuarios respondió ${listed.status}.`);
  const row = listed.body.items.find((item) => item.email === email);
  assert.ok(row?.memberId, "La persona está en Usuarios.");
  return row;
}

/** El enlace de la invitación que llegó al correo aislado de esa persona. */
async function invitationLink(env, email, before) {
  for (const deadline = Date.now() + 60_000; Date.now() < deadline;) {
    const link = (await env.messages(email, before)).map(({ body }) => plainTextBody(body)?.match(/https:\/\/[^\s]+\/invitacion#[A-Za-z0-9_-]+/u)?.[0]).find(Boolean);
    if (link) return link;
    await pause(250);
  }
  throw new Error("No llegó la invitación al correo aislado.");
}

/**
 * «Agregar correo o teléfono» › WhatsApp en «Mi cuenta»: el código llega por el control del escenario (sin Meta) y «Verificar» lo
 * suma. Con el WhatsApp verificado, lo que escriba al número de la organización entra a Internos.
 */
export async function addWhatsApp(page, base, phone, cursor) {
  await page.goto(new URL("/cuenta", base).href);
  await visibleFirst(page.getByRole("heading", { name: "Mi cuenta", exact: true })).waitFor();
  await visibleFirst(page.getByRole("button", { name: "Agregar correo o teléfono", exact: true })).click();
  const dialog = page.getByRole("dialog");
  await pickerButton(dialog, "Qué querés agregar").click();
  await page.getByRole("option", { name: "WhatsApp", exact: true }).click();
  await dialog.getByRole("textbox", { name: "Número", exact: true }).fill(nationalPhone(phone));
  const sent = await sendWithCooldown(() => act(page, apiResponse("POST", "/api/me/login-methods"),
    () => dialog.getByRole("button", { name: "Enviar código", exact: true }).click()));
  const { methodId } = await sent.json();
  await fillOtp(dialog, (await cursor("code")).proof);
  await act(page, apiResponse("POST", `/api/me/login-methods/${methodId}/verify`),
    () => dialog.getByRole("button", { name: "Verificar", exact: true }).click(), { status: 204 });
  await dialog.waitFor({ state: "hidden" });
}

/** Los «Borró los datos de una persona» de la auditoría de la organización, los más nuevos primero (hasta 100). */
export async function deletedValuesEntries(page) {
  const audit = await assistantApi(page, { route: "/api/organization/audit?period=all&limit=100" });
  assert.equal(audit.status, 200, `La auditoría respondió ${audit.status}.`);
  return audit.body.items.filter((entry) => entry.entityType === "FormPersonDataValues" && entry.action === "Deleted");
}

/** «Más acciones» de la ficha (en el teléfono, su hoja) › la acción, su confirmación y el `DELETE` (204). */
export async function confirmFromDetail(page, base, memberId, { action, confirm, title, route }) {
  await Promise.all([page.waitForResponse(apiResponse("GET", `/api/users/${memberId}`)), page.goto(new URL(`/org/usuarios/${memberId}`, base).href)]);
  await chooseBarAction(page, visibleFirst(page.getByRole("button", { name: "Más acciones", exact: true })), action);
  const dialog = page.getByRole("dialog", { name: title });
  await dialog.waitFor();
  await act(page, apiResponse("DELETE", route), () => dialog.getByRole("button", { name: confirm, exact: true }).click(), { status: 204 });
  await dialog.waitFor({ state: "hidden" });
}

// ── Internos ────────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * El formulario que no se le puede mandar a esta persona: el diálogo dice el motivo y no deja enviarlo. Se cierra sin mandar
 * nada. Devuelve el motivo como se lee.
 */
export async function blockedFormInternal(page, formName, problem, { phone = false } = {}) {
  let posted = false;
  const watch = (request) => { if (request.method() === "POST" && /\/internal\/conversations\/[^/]+\/forms$/u.test(new URL(request.url()).pathname)) posted = true; };
  page.on("request", watch);
  try {
    const dialog = await chooseChatForm(page, formName, { phone });
    const reason = visibleFirst(dialog.getByText(problem));
    await reason.waitFor();
    const submit = dialog.getByRole("button", { name: "Enviar formulario", exact: true });
    assert.ok(await submit.isDisabled() || await submit.getAttribute("aria-disabled") === "true", "Con el motivo, «Enviar formulario» queda apagado.");
    const text = (await reason.innerText()).trim();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.equal(posted, false, "No se mandó nada.");
    return text;
  } finally { page.off("request", watch); }
}

/** El formulario `formName` de los que se le pueden mandar a esa conversación de Internos, como los lee el diálogo. */
export async function sendableForm(page, conversationId, formName) {
  const read = await assistantApi(page, { route: `${internalChatsApi}/${conversationId}/forms` });
  assert.equal(read.status, 200, `Los formularios del chat respondieron ${read.status}.`);
  const form = read.body.forms.items.find((item) => item.name === formName);
  assert.ok(form, `«${formName}» está entre los formularios del chat.`);
  return form;
}

// ── El editor ───────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * «Como si lo recibiera» con esa persona: espera la vista previa del servidor (sin guardar) y devuelve lo que respondió. La
 * pantalla dice cuántas opciones le llegan o por qué no se le puede mandar.
 */
async function previewAs(page, scope, catalogId, name) {
  const response = await act(page, apiResponse("POST", `${catalogsApi}/${catalogId}/offer-previews`),
    () => pick(page, scope, "Como si lo recibiera", name), { status: 200 });
  return { request: response.request().postDataJSON() ?? {}, body: await response.json() };
}

/**
 * En la pregunta abierta, «Qué opciones ve cada persona» (plegada): la abre, «Agregar filtro» › «Según quien lo recibe», que
 * pone solo el único campo de filtro de un catálogo, y elige el dato de la persona. Devuelve el máximo que calculó el servidor.
 */
async function addRecipientFilter(page, scope, catalogId, { field, data }) {
  const expand = scope.getByRole("button", { name: "Expandir «Qué opciones ve cada persona»", exact: true });
  assert.equal(await expand.getAttribute("aria-expanded"), "false", "La zona arranca plegada.");
  // Al abrirla se leen los datos de las personas: sin ellos, el campo no se elige solo.
  const options = page.waitForResponse(apiResponse("GET", `${personDataApi}/options`), { timeout: 10_000 }).catch(() => null);
  await expand.click();
  await options;
  await scope.getByRole("button", { name: "Agregar filtro", exact: true }).click();
  await page.getByRole("menuitem", { name: "Según quien lo recibe", exact: true }).click();
  const box = scope.getByRole("group", { name: "Según quien lo recibe", exact: true });
  await box.waitFor();
  assert.match(await pickerButton(box, "Campo").innerText(), new RegExp(escapeRegExp(field), "u"), "El único campo de filtro de un catálogo queda elegido.");
  const maximums = await act(page, apiResponse("POST", `${catalogsApi}/${catalogId}/offer-maximums`),
    () => pick(page, box, "Dato de la persona", data), { status: 200 });
  return maximums.json();
}

// ── El recorrido ────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Los siete pasos, con la pestaña de la organización (`page`), la de Plataforma (`platformPage`), el ancho, el entorno con su
 * control de WhatsApp y su correo aislado (`env`), la base, la Dueña, su organización y el operador; `login` si la Dueña puede
 * estar afuera (el E2E entra antes y no lo pasa). `scenario`, `phones` y `tag` cambian los números, los teléfonos y los correos
 * (el E2E usa los suyos). Lo que arma un paso lo usa el siguiente; `state()` lo deja leer al E2E y `close()` cierra el
 * navegador de Juan.
 */
export function datosPersonasSteps(ctx, { scenario = `walkthrough-e16-${ctx.width}`, phones = datosPersonasPhones[ctx.width], tag = randomUUID().slice(0, 6) } = {}) {
  const { page, platformPage, width, env, base, organization } = ctx;
  assert.ok(phones?.owner && phones.juan, "Un WhatsApp para la Dueña y otro para Juan.");
  const phone = width < 768;
  const people = { juan: `e2e-dat-juan-${width}-${tag}@example.test`, ana: `e2e-dat-ana-${width}-${tag}@example.test` };
  const state = { tenantId: null, zones: null, clients: null, zone: null, form: null, roleId: null, missing: null, members: {}, names: {}, cursors: {}, conversations: {} };
  let juanBrowser;

  // La Dueña adentro, en Inicio de la organización: si salió (un paso anterior falló), vuelve a entrar. Siempre se espera la
  // pantalla privada: la API se pide con la sesión que la pestaña recupera al cargar.
  const entered = async () => {
    await page.goto(new URL("/org", base).href);
    const loginBox = page.getByRole("textbox", { name: "Correo electrónico", exact: true }).or(page.getByRole("link", { name: "Ingresá", exact: true }));
    const inside = page.getByRole("button", { name: new RegExp(`, ${escapeRegExp(organization)}$`, "u") }).or(page.getByRole("navigation", { name: "Secciones", exact: true }));
    await loginBox.or(inside).filter({ visible: true }).first().waitFor({ timeout: 30_000 });
    if (!await loginBox.filter({ visible: true }).count()) return;
    assert.equal(typeof ctx.login, "function", "La Dueña quedó afuera de la organización y este recorrido no sabe volver a entrar.");
    await ctx.login(ctx.owner, "business", page);
  };
  const need = (ready, message) => { assert.ok(ready, message); };

  // Plataforma prende los módulos; el control abre un escenario por teléfono (el de la Dueña y el de Juan) y conecta su número.
  const prepared = async () => {
    const { tenantId } = await sessionOf(page);
    state.tenantId = tenantId;
    await enableModule(platformPage, base, tenantId, formsModuleName, `Recorrido de Datos de las personas a ${width}.`, ctx.operator);
    await enableModule(platformPage, base, tenantId, "WhatsApp", `Recorrido de Datos de las personas a ${width}: los números de prueba.`, ctx.operator);
    for (const who of ["owner", "juan"]) {
      const cursor = await env.whatsapp.begin(`${scenario}-${who}`, phones[who]);
      assert.equal(typeof (await cursor("orgNumber", { tenantId })).numberId, "string", "El control conectó el número.");
      state.cursors[who] = cursor;
    }
  };

  // Juan acepta su invitación en otro navegador, carga su nombre (sin nombre no es persona de ejemplo) y suma su WhatsApp. Ana
  // queda invitada, sin entrar. La Dueña suma el suyo.
  const invitePeople = async () => {
    const roleName = `Visitas ${width} ${tag}`;
    state.roleId = (await createActionRoles(page, [[roleName, [...juanPermissions]]]))[roleName];
    const before = new Set(await env.files());
    for (const email of [people.juan, people.ana]) {
      const invited = await assistantApi(page, { route: "/api/users/invitations", method: "POST", key: randomUUID(),
        body: { email, roleIds: [state.roleId], companies: [] } });
      assert.equal(invited.status, 201, `Invitar respondió ${invited.status}.`);
    }
    const link = await invitationLink(env, people.juan, before);
    juanBrowser = await chromium.launch({ channel: "chrome", headless: true });
    const juanPage = await (await juanBrowser.newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport: { width: 1440, height: 900 } })).newPage();
    juanPage.setDefaultTimeout(30_000);
    await juanPage.goto(link);
    await visibleFirst(juanPage.getByRole("heading", { name: `Te sumás a ${organization}`, exact: true })).waitFor();
    await juanPage.getByRole("button", { name: "Aceptar invitación", exact: true }).click();
    await visibleFirst(juanPage.getByRole("heading", { name: `Te sumaste a ${organization}`, exact: true })).waitFor();
    await juanPage.getByRole("button", { name: "Más tarde", exact: true }).click({ timeout: 5_000 }).catch(() => {});
    await juanPage.waitForURL((current) => current.pathname.startsWith("/org"));
    state.names.juan = await ensureDisplayName(juanPage, juanName.first, juanName.last);
    await addWhatsApp(juanPage, base, phones.juan, state.cursors.juan);
    state.names.owner = await ensureDisplayName(page, ownerName.first, ownerName.last);
    await addWhatsApp(page, base, phones.owner, state.cursors.owner);
    const [juan, ana, owner] = [await memberRow(page, people.juan), await memberRow(page, people.ana), await memberRow(page, ctx.owner)];
    assert.equal(juan.state, "Active", "Juan aceptó su invitación.");
    assert.equal(ana.state, "Invited", "Ana todavía no entró.");
    assert.ok(ana.invitationId, "La invitación de Ana está pendiente.");
    state.members = { juan: juan.memberId, ana: ana.memberId, owner: owner.memberId, anaInvitation: ana.invitationId };
  };

  return {
    /** Dónde se captura cada paso: todos en la pestaña de la Dueña. */
    capture: () => page,
    state: () => ({ ...state, people: { ...people }, phones }),
    async close() { await juanBrowser?.close(); },

    "01": async () => {
      await entered();
      await prepared();
      // Los dos catálogos a mano: las zonas y los clientes (su zona se carga en el paso 03, con el campo).
      for (const [name, description, options] of [[zonesCatalogName, "Las zonas de reparto.", zoneOptions], [clientsCatalogName, "A quiénes se visita.", deliveryClients]]) {
        const list = await openCatalogs(page, base);
        assert.ok(!list.items?.some((item) => item.name === name), `«${name}» es nuevo.`);
        await startCatalog(page, { name, description });
        await addOptions(page, options.map(({ text, code }) => ({ text, code })), { phone });
        const catalog = await createCatalog(page);
        if (name === zonesCatalogName) state.zones = catalog; else state.clients = catalog;
      }
      const before = await personDataState(page);
      assert.ok(!before.data.some((item) => item.name === zoneData.name), "«Zona» es nuevo.");
      const { row, key } = await definePersonData(page, base, { name: zoneData.name, catalog: zonesCatalogName });
      assert.equal(key, zoneData.key, "La clave nace del nombre.");
      assert.deepEqual({ name: row.name, key: row.key, type: row.type, catalogName: row.catalogName, isActive: row.isActive },
        { name: zoneData.name, key: zoneData.key, type: "Catalog", catalogName: zonesCatalogName, isActive: true });
      state.zone = row;
      if (phone) await visibleFirst(page.getByText(zoneData.name, { exact: true })).waitFor();
      else {
        const shown = visibleFirst(page.getByRole("row").filter({ hasText: zonesCatalogName }));
        for (const text of [zoneData.name, zoneData.key, "De un catálogo", "Activo"]) await shown.getByText(text, { exact: true }).first().waitFor();
      }
      return `Plataforma prendió los módulos y el control conectó dos números. «${zoneData.name}» quedó en la tabla con la clave «${key}», que nació del nombre, «De un catálogo» y «${zonesCatalogName}», activo.`;
    },
    "02": async () => {
      need(state.zone, "Este paso sigue a «Define «Zona»», que arma el dato.");
      await entered();
      await invitePeople();
      for (const who of ["juan", "ana"]) {
        const sent = await setMemberData(page, base, state.members[who], zoneData.name, zoneOf[who]);
        assert.equal(sent.version ?? null, null, "La primera vez, sin versión.");
        assert.deepEqual(Object.keys(sent.values ?? {}), [state.zone.id], "Manda solo el dato que cambió, por su identidad y no por la clave.");
      }
      const { data, people: rows, peopleTotal } = await personDataState(page);
      const byMember = Object.fromEntries(rows.map((row) => [row.memberId, row]));
      for (const who of ["juan", "ana"]) assert.equal(byMember[state.members[who]]?.values?.[state.zone.id]?.label, zoneOf[who], `Tiene «${zoneOf[who]}».`);
      assert.equal(byMember[state.members.owner]?.values?.[state.zone.id] ?? null, null, "La Dueña no tiene «Zona».");
      const zone = data.find((item) => item.id === state.zone.id);
      assert.equal(zone.valueCount, 2, "«Zona» tiene dos valores.");
      const missing = peopleTotal - zone.valueCount;
      if (!phone) {
        await openPersonData(page, base);
        await visibleFirst(page.getByText(peopleSummary(peopleTotal, missing, zoneData.name))).waitFor();
      }
      return `Juan aceptó su invitación y sumó su WhatsApp; Ana quedó invitada. La pestaña «Datos» guardó «${zoneData.name}: ${zoneOf.juan}» a Juan y «${zoneOf.ana}» a Ana, aparte del acceso y por la identidad del dato, y «Personas» contó ${peopleText(peopleTotal)}, ${missing} sin «${zoneData.name}».`;
    },
    "03": async () => {
      need(state.clients && state.zone, "Este paso sigue a «Define «Zona»», que arma los catálogos.");
      await entered();
      await openCatalog(page, base, state.clients, deliveryClients[0].text);
      await addFields(page, [{ name: zoneData.name, type: "Catalog", catalog: zonesCatalogName, role: "Filter" }], { phone });
      await saveCatalog(page, state.clients.id);
      for (const client of deliveryClients) await setOptionFields(page, client.text, { [zoneData.name]: { pick: client.zone } }, { phone });
      await saveCatalog(page, state.clients.id);
      const detail = await assistantApi(page, { route: `${catalogsApi}/${state.clients.id}` });
      assert.equal(detail.status, 200, `El catálogo respondió ${detail.status}.`);
      const field = detail.body.fields.find((item) => item.name === zoneData.name);
      assert.deepEqual({ type: field?.type, role: field?.role, source: field?.sourceCatalogName }, { type: "Catalog", role: "Filter", source: zonesCatalogName },
        "«Zona» es un campo de filtro de «Zonas de reparto».");
      assert.equal(field.valuesCount, deliveryClients.length, "Cada cliente tiene su zona.");
      return `«${clientsCatalogName}» sumó «${zoneData.name}», de «${zonesCatalogName}», con «Papel» › «Filtro», y cada cliente quedó con su zona: dos de Centro, uno de Norte y uno de Sur.`;
    },
    "04": async () => {
      need(state.members.juan && state.clients, "Este paso sigue a «Se la carga a cada persona» y a «La marca como filtro».");
      await entered();
      await draftForm(page, base, deliveryForm, { phone });
      state.form = await createForm(page);
      const largest = largestZone();
      const seen = await editQuestion(page, "Cliente", {}, { phone, then: async (scope) => {
        const max = await addRecipientFilter(page, scope, state.clients.id, { field: zoneData.name, data: zoneData.name });
        assert.deepEqual({ max: max.max, label: max.maxLabel, limit: max.limit }, { max: largest.max, label: largest.label, limit: 200 }, "El máximo es la zona más grande.");
        const without = max.peopleWithoutData.find((row) => row.name === zoneData.name)?.count ?? 0;
        assert.ok(without >= 1, "Al menos la Dueña no tiene «Zona».");
        await visibleFirst(scope.getByText(maxFitsText(largest), { exact: true })).waitFor();
        await visibleFirst(scope.getByText(peopleWithoutText(without, zoneData.name), { exact: false })).waitFor();
        const asJuan = await previewAs(page, scope, state.clients.id, state.names.juan);
        assert.deepEqual({ status: asJuan.body.status, total: asJuan.body.total }, { status: "Ready", total: clientsOf(zoneOf.juan).length });
        assert.deepEqual(asJuan.body.options.map((option) => option.text).sort(), clientsOf(zoneOf.juan), "A Juan le llegan los de su zona.");
        await visibleFirst(scope.getByText(optionsText(clientsOf(zoneOf.juan).length), { exact: true })).waitFor();
        const asOwner = await previewAs(page, scope, state.clients.id, state.names.owner);
        assert.deepEqual({ status: asOwner.body.status, missing: asOwner.body.missingData }, { status: "RecipientDataMissing", missing: zoneData.name });
        await visibleFirst(scope.getByText(dataMissingPreview, { exact: true })).waitFor();
        return without;
      } });
      state.missing = seen;
      await saveForm(page, state.form);
      const { Cliente } = questionsByLabel(await formDetail(page, state.form.id));
      assert.deepEqual(Cliente.recipientFilters?.map(({ mode, fieldName: field, personDataName }) => ({ mode, field, personDataName })),
        [{ mode: "recipient", field: zoneData.name, personDataName: zoneData.name }], "El filtro quedó en el borrador.");
      return `«${deliveryForm.name}» guardó «Cliente» con «${zoneData.name}» según quien lo recibe. La zona dijo «${maxFitsText(largest)}» y «${peopleWithoutText(seen, zoneData.name)}»; «Como si lo recibiera» con Juan dijo «${optionsText(clientsOf(zoneOf.juan).length)}» y con la Dueña, que no se le puede mandar.`;
    },
    "05": async () => {
      need(state.form && state.missing, "Este paso sigue a «Arma el filtro en la pregunta», que guarda el formulario.");
      await entered();
      await openForm(page, base, state.form);
      const warning = peopleWithoutWarning(state.missing, zoneData.name);
      const { check } = await publishForm(page, state.form, 1, { warnings: [warning] });
      assert.deepEqual(check.issues, [], "Sin problemas, solo avisos.");
      assert.deepEqual(check.warnings.map(({ code, people: count, dataName }) => ({ code, count, dataName })),
        [{ code: "PeopleWithoutData", count: state.missing, dataName: zoneData.name }], "El único aviso es el de las personas sin el dato: el máximo entra y no avisa (157).");
      return `«Publicar en WhatsApp» abrió la versión 1 con «Avisos»: «${warning}». No frenó: la versión 1 quedó publicada.`;
    },
    "06": async () => {
      need(state.form && state.cursors.juan && state.members.juan, "Este paso sigue a «Publica con avisos».");
      await entered();
      await customerWrites(state.cursors.owner, "Hola, soy la Dueña.");
      await customerWrites(state.cursors.juan, "Hola, salgo a repartir.");
      const inbox = "internal";
      state.conversations.owner = (await conversationOf(page, phones.owner, { inbox })).id;
      state.conversations.juan = (await conversationOf(page, phones.juan, { inbox })).id;

      await openChat(page, base, state.conversations.owner, { inbox });
      await takeChat(page, state.conversations.owner, { phone, inbox });
      const ownerForm = await sendableForm(page, state.conversations.owner, deliveryForm.name);
      assert.deepEqual(ownerForm.offerProblems.map(({ code, dataName }) => ({ code, dataName })),
        [{ code: "Forms.Offer.RecipientDataMissing", dataName: zoneData.name }], "A la Dueña le falta «Zona», y se dice cuál.");
      const reason = await blockedFormInternal(page, deliveryForm.name, dataMissingProblem(zoneData.name), { phone });

      await openChat(page, base, state.conversations.juan, { inbox });
      await takeChat(page, state.conversations.juan, { phone, inbox });
      const juanForm = await sendableForm(page, state.conversations.juan, deliveryForm.name);
      assert.deepEqual(juanForm.offerProblems, [], "A Juan se le puede mandar.");
      const { Cliente } = questionsByLabel(await formDetail(page, state.form.id));
      const juanClients = clientsOf(zoneOf.juan);
      assert.equal(juanForm.optionCounts.find((item) => item.fieldId === Cliente.fieldId)?.count, juanClients.length, "Cuenta solo los de su zona.");
      await sendFormFromChat(page, state.conversations.juan, deliveryForm.name, { phone, inbox, optionsText: optionsText(juanClients.length) });
      const flow = await deliverForm(state.cursors.juan, 1);
      const offered = flow.data?.[flowKey(Cliente.fieldId)];
      assert.ok(Array.isArray(offered), "El formulario llevó las opciones del catálogo.");
      assert.deepEqual(offered.map((option) => option.title).sort(), juanClients, "Solo los clientes de su zona, nunca la lista entera.");
      return `Los dos chats entraron a Internos. A la Dueña, «${reason}», sin mandar nada; a Juan, «${optionsText(juanClients.length)}», y WhatsApp recibió solo ${juanClients.join(" y ")}.`;
    },
    "07": async () => {
      need(state.members.juan && state.members.ana, "Este paso sigue a «Se la carga a cada persona».");
      await entered();
      for (const who of ["juan", "ana"]) assert.equal((await memberValues(page, state.members[who])).values?.[state.zone.id]?.label, zoneOf[who], "Tiene «Zona» cargada.");
      const before = new Set((await deletedValuesEntries(page)).map((entry) => entry.id));
      await confirmFromDetail(page, base, state.members.juan, { action: "Quitar de la organización", confirm: "Quitar",
        title: new RegExp(`^¿Quitar a .+ de ${escapeRegExp(organization)}\\?$`, "u"), route: `/api/users/${state.members.juan}` });
      await page.waitForURL((current) => current.pathname === "/org/usuarios");
      await confirmFromDetail(page, base, state.members.ana, { action: "Revocar invitación", confirm: "Revocar",
        title: /^¿Revocar la invitación/u, route: `/api/users/invitations/${state.members.anaInvitation}` });
      const added = (await deletedValuesEntries(page)).filter((entry) => !before.has(entry.id));
      assert.deepEqual(added.map((entry) => entry.actionText), [valuesDeletedText, valuesDeletedText], "La auditoría suma dos «Borró los datos de una persona».");
      const { data, people: rows, peopleTotal } = await personDataState(page);
      assert.equal(data.find((item) => item.id === state.zone.id)?.valueCount, 0, "«Zona» quedó sin valores.");
      for (const who of ["juan", "ana"]) assert.ok(!rows.some((row) => row.memberId === state.members[who]), "«Personas» ya no la muestra.");
      if (!phone) {
        await openPersonData(page, base);
        await visibleFirst(page.getByText(peopleSummary(peopleTotal, peopleTotal, zoneData.name))).waitFor();
      }
      return `Juan salió de la organización y la invitación de Ana quedó revocada: «${zoneData.name}» quedó sin valores, la auditoría sumó dos «${valuesDeletedText}» y «Personas» ya no los muestra (${peopleText(peopleTotal)}).`;
    },
  };
}

/**
 * Sigue a Respuestas en las mismas pestañas; arranca y termina con la Dueña afuera, también si un paso falla. Si falla, sale
 * después de la captura del paso, así la captura muestra la pantalla donde quedó y no la portada.
 */
export async function runDatosPersonasJourney(ctx) {
  assert.ok(ctx?.platformPage && ctx.page && typeof ctx.base === "object", "Datos de las personas necesita la pestaña de la organización y la de Plataforma.");
  assert.equal(typeof ctx.env?.whatsapp?.begin, "function", "Datos de las personas necesita el control de WhatsApp del entorno.");
  assert.ok(typeof ctx.env.files === "function" && typeof ctx.env.messages === "function", "Datos de las personas necesita el correo aislado (las invitaciones).");
  assert.ok(ctx.width in datosPersonasPhones, "Datos de las personas corre a 1440 o a 390.");
  assert.ok([ctx.record, ctx.login, ctx.signOut].every((value) => typeof value === "function")
    && [ctx.owner, ctx.organization, ctx.operator].every((value) => typeof value === "string" && value.length > 0),
    "Datos de las personas sigue al recorrido: necesita sus sesiones, la Dueña, su organización y el operador.");
  const steps = datosPersonasSteps(ctx);
  try {
    for (const { id } of datosPersonasDefinitions) {
      try {
        await ctx.record(id, ctx.width, steps.capture, steps[id.slice("DAT-".length)],
          (error) => `Ruta ${new URL(ctx.page.url()).pathname}; ${error.name}. Los teléfonos, los códigos y los enlaces se omiten.`);
      } catch (error) {
        await signOutFromHome(ctx).catch(() => {});
        throw error;
      }
    }
    await signOutFromHome(ctx).catch(() => {});
  } finally { await steps.close(); }
}

/** La Dueña sale desde Inicio de la organización: en el teléfono, un chat esconde la barra «Secciones». */
async function signOutFromHome(ctx) {
  await ctx.page.goto(new URL("/org", ctx.base).href);
  await signOutOwner(ctx);
}
