import assert from "node:assert/strict";
import { assistantApi } from "./assistant-real-ui.mjs";
import { pickerButton } from "./e2e-pieza.mjs";
import {
  act, addFields, addOptions, apiResponse, createCatalog, enableModule, formsModuleName, openCatalog, openCatalogs, saveCatalog, sessionOf,
  setOptionFields, startCatalog,
} from "./recorrido-usuario-forms.mjs";
import {
  answerForm, chatLog, conversationOf, createForm, customerChatsApi, customerWrites, deliverForm, draftForm, editQuestion, fieldName, formDetail,
  formsApi, formsRoute, openChat, openForm, publishForm, questionsByLabel, recordNumber, saveForm, savedForm, sendFormFromChat, signOutOwner,
  takeChat,
} from "./recorrido-usuario-formularios.mjs";

// El ciclo de vida de un formulario en el recorrido de usuario (E17, verificación): `dar-de-baja-y-reactivar`, el recorrido del
// lienzo (docs/design/recorridos), y copiar un formulario con un catálogo y un filtro y publicar la copia. Arma lo suyo sin
// depender de otras etapas: Plataforma prende Formularios y WhatsApp, el control conecta un número sin Meta y la Dueña arma
// «Relevamiento de obra», lo publica y se lo manda a un cliente que escribió. Lo da de baja con ese envío abierto, el cliente
// lo responde igual, lo reactiva con la versión 2 y la respuesta siguiente sigue la numeración. Después borra un borrador y un
// publicado sin respuestas, y copia «Visita comercial», con «Cliente» de «Clientes del canal» y el filtro fijo «Canal es
// Mayorista», y publica la copia. Meta no se toca: el canal de prueba (RecorridoWhatsAppModule del back) publica con un cliente
// falso, entrega los envíos y responde los formularios. Las piezas de acá las usa también el E2E real de la etapa
// (test-e2e-real-ciclo-de-vida.mjs).

const definition = (id, title, expected, extra = {}) => ({ id: `CIC-${id}`, title: `Ciclo de vida · ${title}`, expected, ...extra });
export const cicloDeVidaDefinitions = [
  definition("01", "Dar de baja con un envío abierto", "Plataforma prende Formularios y WhatsApp, y el control conecta un número sin Meta. La Dueña arma «Relevamiento de obra», lo publica y se lo manda a un cliente que escribió, que todavía no lo responde. En «Formularios», el ⋮ de la fila › «Dar de baja» abre «Dar de baja «Relevamiento de obra»» con «Deja de pasar» (Chat: No se manda más), «Se conserva» (Envíos abiertos: 1, se puede responder hasta que vence) y lo que pasa en WhatsApp, con el vencimiento del envío. «Dar de baja» avisa «Dimos de baja «Relevamiento de obra».»: sale de los activos y «Dados de baja» lo muestra «De baja · versión 1».", { controlled: true }),
  definition("02", "Responder el envío abierto", "El cliente responde el formulario que le llegó antes de la baja: la respuesta se guarda como REL-000001 y el chat dice «Guardada como REL-000001». Ya sin envíos abiertos, «Enviar formulario» de ese chat no ofrece el formulario dado de baja.", { controlled: true }),
  definition("03", "Reactivar con una versión nueva", "El formulario dice «De baja · versión 1», y su ⓘ, «Lo dio de baja … el …». Desde «Dados de baja», el ⋮ › «Reactivar» abre el formulario con «Reactivar «Relevamiento de obra»»: «Próxima respuesta» REL-000002 y «Reactivar con la versión 2», que sale aunque el borrador no cambió. La banda pasa a «Publicado · versión 2»; se le vuelve a mandar al cliente y la respuesta se guarda como REL-000002.", { controlled: true }),
  definition("04", "Borrar un borrador y un publicado sin respuestas", "En el ⋮ de «Relevamiento de obra», «Borrar» queda apagado con «Tiene respuestas y no se puede borrar.». «Reclamo de obra», en borrador, se borra desde su ⋮: «¿Borrar «Reclamo de obra»?» dice que el prefijo ROB queda reservado, y «Borrar» avisa «Borramos «Reclamo de obra».». «Pedido de herramientas», publicado y sin respuestas, suma «En WhatsApp no se deshace: sus Flows se deprecan cuando no queden envíos abiertos.» y también se borra. Los dos dejan la lista."),
  definition("05", "Copiar con un catálogo y un filtro, y publicar la copia", "La Dueña arma «Clientes del canal» con el campo «Canal» de papel «Filtro», y «Visita comercial» con «Cliente» de ese catálogo y el filtro fijo «Canal es Mayorista». El ⋮ › «Copiar» abre «Copiar «Visita comercial»» con el nombre «Visita comercial (copia)» y un prefijo propuesto; «Copiar» abre el editor de la copia, en borrador, con las mismas preguntas, el mismo catálogo y el mismo filtro, sin versiones ni respuestas. «Publicar en WhatsApp» publica su versión 1."),
];

// Lo que el recorrido no puede hacer sin Meta ni un teléfono (los cuatro pasos de «Cómo se cierra» de la spec, I1 de la 10).
export const cicloDeVidaManualChecks = [
  "Meta real (I1 de la etapa 10), con el número de una organización de prueba y el tiempo para contestar en 1 hora: dar de baja un formulario con un envío abierto y responderlo desde un teléfono; al vencer, ver sus Flows deprecados en el administrador de Meta; reactivar, con versión nueva, Flow nuevo y la respuesta siguiente; borrar un borrador y un publicado sin respuestas, que también depreca sus Flows.",
];

/** El cliente que escribe: uno por ancho del recorrido y otro para el E2E, de la fixture y sin usar en otros pasos. */
export const cicloDeVidaPhones = Object.freeze({ e2e: "+5491134567830", 1440: "+5491134567831", 390: "+5491134567832" });

/** «Relevamiento de obra»: el que se da de baja, se responde igual y se reactiva. */
export const surveyForm = Object.freeze({
  name: "Relevamiento de obra", submitLabel: "Enviar relevamiento", prefix: "REL", audience: "Both",
  questions: Object.freeze([
    { label: "Obra", type: "ShortText", required: true, maxLength: "80" },
    { label: "¿Hay demoras?", type: "YesNo", required: true },
    { label: "Observaciones", type: "LongText" },
  ]),
});
/** El borrador que se borra y el publicado sin respuestas que se borra. */
export const draftToRemove = Object.freeze({ name: "Reclamo de obra", submitLabel: "Enviar reclamo", prefix: "ROB", audience: "Both",
  questions: Object.freeze([{ label: "Qué pasó", type: "ShortText", required: true, maxLength: "80" }]) });
export const publishedToRemove = Object.freeze({ name: "Pedido de herramientas", submitLabel: "Enviar pedido", prefix: "HER", audience: "Employees",
  questions: Object.freeze([{ label: "Herramienta", type: "ShortText", required: true, maxLength: "80" }]) });

/** «Clientes del canal»: cuatro clientes, con «Canal», un campo de texto con papel «Filtro». */
export const channelCatalogName = "Clientes del canal";
export const channelField = "Canal";
export const channelClients = Object.freeze([
  { text: "Distribuidora Oeste", code: "DIS", channel: "Mayorista" },
  { text: "Mayorista del Puerto", code: "MAY", channel: "Mayorista" },
  { text: "Almacén Lucía", code: "ALM", channel: "Minorista" },
  { text: "Kiosco Central", code: "KIO", channel: "Minorista" },
]);
export const fixedChannel = "Mayorista";
/** «Visita comercial»: «Cliente» de «Clientes del canal», filtrado por «Canal es Mayorista», y un comentario. */
export const commercialForm = Object.freeze({
  name: "Visita comercial", submitLabel: "Enviar visita", prefix: "VCO", audience: "Employees",
  questions: Object.freeze([
    { label: "Cliente", type: "Catalog", catalog: channelCatalogName, required: true },
    { label: "Comentario", type: "ShortText", maxLength: "80" },
  ]),
});

/** Las respuestas de «Relevamiento de obra» por su pregunta, con la obra que se pida. */
export function surveyAnswers(questions, work, delayed = false) {
  for (const label of ["Obra", "¿Hay demoras?"]) assert.ok(questions?.[label]?.fieldId, `«${label}» es una pregunta del formulario.`);
  return { [questions.Obra.fieldId]: work, [questions["¿Hay demoras?"].fieldId]: delayed ? "true" : "false" };
}

/** Lo que dice el diálogo de dar de baja de los envíos abiertos (forms.json, lifecycle.deactivate.openSendsValue). */
export const openSendsText = (count) => count === 1 ? "1, se puede responder hasta que vence" : `${count}, se pueden responder hasta que vencen`;
/** La línea de WhatsApp del diálogo con envíos abiertos y su vencimiento (lifecycle.deactivate.whatsAppLater). */
export const whatsAppLater = /^En WhatsApp no se deshace\. El último envío abierto vence el \d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}; después se deprecan sus Flows\. Para volver a usarlo, se reactiva con una versión nueva\.$/u;
export const removeDescription = (prefix) => `Deja de aparecer en la lista, no se puede volver a usar y el prefijo ${prefix} queda reservado.`;
export const removeWhatsApp = "En WhatsApp no se deshace: sus Flows se deprecan cuando no queden envíos abiertos.";
export const hasRecordsReason = "Tiene respuestas y no se puede borrar.";
/** La ⓘ de un dado de baja (form.deactivation.by): quién y cuándo, con la fecha y la hora completas. */
export const deactivatedBy = /^Lo dio de baja .+ el \d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}\.$/u;

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
const visibleFirst = (locator) => locator.filter({ visible: true }).first();

// ── La lista ───────────────────────────────────────────────────────────────────────────────────────────────────────────
/** «Formularios» por su dirección, con «Estado» si se pide (`Deactivated`: «Dados de baja»). Devuelve lo que listó. */
export async function openFormsList(page, base, status) {
  const listed = (response) => apiResponse("GET", formsApi)(response) && (new URL(response.url()).searchParams.get("status") ?? undefined) === status;
  const [list] = await Promise.all([page.waitForResponse(listed), page.goto(new URL(status ? `${formsRoute}?status=${status}` : formsRoute, base).href)]);
  assert.equal(list.status(), 200, `El listado de formularios respondió ${list.status()}.`);
  // Como openForms (E14): en la compu, el botón de la banda; en el teléfono, el «+».
  await visibleFirst(page.getByRole("link", { name: "Nuevo formulario", exact: true })).waitFor();
  return list.json();
}

/** El ⋮ de la fila de un formulario (en el teléfono, su hoja) y la opción pedida, abierta pero sin elegir. */
export async function rowMenuItem(page, formName, label) {
  await visibleFirst(page.getByRole("button", { name: `Acciones de ${formName}`, exact: true })).click();
  const item = visibleFirst(page.getByRole("menuitem", { name: label, exact: true }));
  await item.waitFor();
  return item;
}

/** El motivo de una opción apagada del ⋮ (43): `aria-disabled` y su texto en `aria-describedby`. Cierra el menú. */
export async function disabledReasonOf(page, item) {
  assert.equal(await item.getAttribute("aria-disabled"), "true", "La opción está apagada.");
  const id = await item.getAttribute("aria-describedby");
  assert.ok(id, "La opción apagada dice su motivo.");
  const reason = (await page.locator(`[id="${id}"]`).first().textContent())?.trim();
  await page.keyboard.press("Escape");
  return reason;
}

/** Elige una opción del ⋮ de la fila y, mientras, espera el pedido que dispara (`waitFor`). Devuelve esa respuesta. */
async function chooseRowAction(page, formName, label, waitFor) {
  const item = await rowMenuItem(page, formName, label);
  const [response] = await Promise.all([waitFor ? page.waitForResponse(waitFor) : Promise.resolve(null), item.click()]);
  return response;
}

/** El formulario borrado ya no existe: la ficha responde 404. */
async function expectGone(page, formId) {
  const read = await assistantApi(page, { route: `${formsApi}/${formId}` });
  assert.equal(read.status, 404, `La ficha de un borrado respondió ${read.status}.`);
}

/**
 * «Borrar» del ⋮ de la fila: «¿Borrar «…»?» con su frase y, si llegó a publicarse, la línea de WhatsApp; «Borrar» manda el
 * `DELETE` con la versión (204) y avisa «Borramos «…».». El formulario deja la lista y su ficha responde 404.
 */
export async function removeFromList(page, base, form, { published }) {
  await openFormsList(page, base);
  const lifecycle = await chooseRowAction(page, form.name, "Borrar", apiResponse("GET", `${formsApi}/${form.id}/lifecycle`));
  assert.equal(lifecycle.status(), 200, `Lo que lee «Borrar» al abrir respondió ${lifecycle.status()}.`);
  const dialog = page.getByRole("dialog", { name: `¿Borrar «${form.name}»?`, exact: true });
  await dialog.waitFor();
  await dialog.getByText(removeDescription(form.prefix), { exact: true }).waitFor();
  const notice = dialog.getByText(removeWhatsApp, { exact: true });
  if (published) await notice.waitFor();
  else assert.equal(await notice.count(), 0, "Un borrador nunca salió a WhatsApp: no hay línea de WhatsApp.");
  const removed = await act(page, apiResponse("DELETE", `${formsApi}/${form.id}`),
    () => dialog.getByRole("button", { name: "Borrar", exact: true }).click(), { status: 204 });
  assert.match(new URL(removed.url()).search, /version=\d+/u, "Borrar manda la versión de la ficha.");
  await dialog.waitFor({ state: "hidden" });
  await visibleFirst(page.getByText(`Borramos «${form.name}».`, { exact: true })).waitFor();
  await expectGone(page, form.id);
  const list = await assistantApi(page, { route: `${formsApi}?search=${encodeURIComponent(form.name)}&page=1&pageSize=50` });
  assert.ok(list.status === 200 && !list.body.items.some((row) => row.id === form.id), "Un borrado deja la lista.");
}

// ── El editor ──────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * En la pregunta abierta, «Qué opciones ve cada persona» (plegada): la abre, «Agregar filtro» › «Filtro fijo», que pone solo
 * el único campo de filtro del catálogo, y escribe el valor fijo de un campo de texto.
 */
export async function addFixedFilter(page, scope, { field, value }) {
  const expand = scope.getByRole("button", { name: "Expandir «Qué opciones ve cada persona»", exact: true });
  await expand.click();
  await scope.getByRole("button", { name: "Agregar filtro", exact: true }).click();
  await page.getByRole("menuitem", { name: "Filtro fijo", exact: true }).click();
  const box = scope.getByRole("group", { name: "Filtro fijo", exact: true });
  await box.waitFor();
  assert.match(await pickerButton(box, "Campo").innerText(), new RegExp(escapeRegExp(field), "u"), "El único campo de filtro del catálogo queda elegido.");
  await box.getByRole("textbox", { name: fieldName("Valor fijo") }).fill(value);
}

/** Lo que importa de una pregunta para comparar la copia con el original: su identidad, su catálogo, su presentación y sus filtros. */
export function questionShape(question) {
  return {
    fieldId: question.fieldId, type: question.type, label: question.label, required: question.required, catalogId: question.catalogId ?? null,
    presentation: question.presentation ?? null,
    filters: (question.recipientFilters ?? []).map(({ fieldId, mode, personDataId, value }) => ({ fieldId, mode, personDataId: personDataId ?? null, value: value ?? null })),
  };
}

/**
 * «Reactivar» del ⋮ de la fila de un dado de baja: abre el formulario con «Reactivar «…»» (el chequeo dice que reactiva, la
 * versión que sale y la próxima respuesta), y «Reactivar con la versión N» publica con `reactivate` (202). Termina con
 * «Publicamos la versión N.» y «Publicado · versión N». Devuelve el chequeo.
 */
export async function reactivateFromList(page, base, form, { version, nextRecord }) {
  await openFormsList(page, base, "Deactivated");
  const checked = await chooseRowAction(page, form.name, "Reactivar", apiResponse("POST", `${formsApi}/${form.id}/publication-checks`));
  assert.equal(checked.status(), 200, `El chequeo de reactivar respondió ${checked.status()}.`);
  const check = await checked.json();
  assert.deepEqual({ reactivates: check.reactivates, canPublish: check.canPublish, next: check.nextVersionNumber, record: check.nextRecordNumber },
    { reactivates: true, canPublish: true, next: version, record: nextRecord }, "Reactiva con la versión siguiente y la respuesta que sigue.");
  await page.waitForURL((url) => url.pathname === `${formsRoute}/${form.id}`);
  const dialog = page.getByRole("dialog", { name: `Reactivar «${form.name}»`, exact: true });
  await dialog.waitFor();
  await dialog.getByText("Próxima respuesta", { exact: true }).waitFor();
  await dialog.getByText(nextRecord, { exact: true }).waitFor();
  const accepted = await act(page, apiResponse("POST", `${formsApi}/${form.id}/publications`),
    () => dialog.getByRole("button", { name: `Reactivar con la versión ${version}`, exact: true }).click(), { status: 202 });
  assert.ok(accepted.request().headers()["idempotency-key"], "Reactivar manda su Idempotency-Key.");
  assert.equal(accepted.request().postDataJSON()?.reactivate, true, "Reactivar dice que sabe que reactiva.");
  await dialog.waitFor({ state: "hidden" });
  await page.getByText(`Publicamos la versión ${version}.`, { exact: true }).first().waitFor({ timeout: 60_000 });
  await visibleFirst(page.getByText(`Publicado · versión ${version}`, { exact: true })).waitFor();
  return check;
}

// ── El recorrido ───────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Los cinco pasos, con la pestaña de la organización (`page`), la de Plataforma (`platformPage`), el ancho, el entorno con su
 * control de WhatsApp (`env`), la base, la Dueña, su organización y el operador; `login` si la Dueña puede estar afuera (el E2E
 * entra antes y no lo pasa). `scenario` y `customer` cambian el escenario y el teléfono (el E2E usa los suyos). Lo que arma un
 * paso lo usa el siguiente; `state()` lo deja leer al E2E.
 */
export function cicloDeVidaSteps(ctx, { scenario = `walkthrough-e17-${ctx.width}`, customer = cicloDeVidaPhones[ctx.width] } = {}) {
  const { page, platformPage, width, env, base, organization } = ctx;
  assert.ok(customer, "Un teléfono para el cliente.");
  const phone = width < 768;
  const state = { tenantId: null, survey: null, conversationId: null, flows: 0, draft: null, draftBody: null, published: null, catalog: null,
    original: null, copy: null };
  let org;

  // La Dueña adentro, en Inicio de la organización: si salió (un paso anterior falló), vuelve a entrar.
  const entered = async () => {
    await page.goto(new URL("/org", base).href);
    const loginBox = page.getByRole("textbox", { name: "Correo electrónico", exact: true }).or(page.getByRole("link", { name: "Ingresá", exact: true }));
    const inside = page.getByRole("button", { name: new RegExp(`, ${escapeRegExp(organization)}$`, "u") }).or(page.getByRole("navigation", { name: "Secciones", exact: true }));
    await loginBox.or(inside).filter({ visible: true }).first().waitFor({ timeout: 30_000 });
    if (!await loginBox.filter({ visible: true }).count()) return;
    assert.equal(typeof ctx.login, "function", "La Dueña quedó afuera de la organización y este recorrido no sabe volver a entrar.");
    await ctx.login(ctx.owner, "business", page);
  };
  // Plataforma prende los módulos y el control conecta el número del escenario; una vez por recorrido.
  const prepared = async () => {
    await entered();
    if (org) return;
    const { tenantId } = await sessionOf(page);
    state.tenantId = tenantId;
    await enableModule(platformPage, base, tenantId, formsModuleName, `Recorrido del ciclo de vida a ${width}.`, ctx.operator);
    await enableModule(platformPage, base, tenantId, "WhatsApp", `Recorrido del ciclo de vida a ${width}: el número de prueba.`, ctx.operator);
    const cursor = await env.whatsapp.begin(scenario, customer);
    assert.equal(typeof (await cursor("orgNumber", { tenantId })).numberId, "string", "El control conectó el número.");
    org = cursor;
  };
  const need = (ready, message) => { assert.ok(ready, message); };
  const answers = async (work) => surveyAnswers(questionsByLabel(await formDetail(page, state.survey.id)), work);

  return {
    /** Dónde se captura cada paso: todos en la pestaña de la Dueña. */
    capture: () => page,
    state: () => ({ ...state }),

    "01": async () => {
      await prepared();
      await draftForm(page, base, surveyForm, { phone });
      state.survey = await createForm(page);
      await publishForm(page, state.survey, 1);
      await customerWrites(org, "Hola, quedo atento al relevamiento.");
      state.conversationId = (await conversationOf(page, customer)).id;
      await openChat(page, base, state.conversationId);
      await takeChat(page, state.conversationId, { phone });
      await openChat(page, base, state.conversationId);
      await sendFormFromChat(page, state.conversationId, surveyForm.name, { phone, expectedMessage: `Completá el formulario «${surveyForm.name}».` });
      await deliverForm(org, ++state.flows);

      await openFormsList(page, base);
      const read = await chooseRowAction(page, surveyForm.name, "Dar de baja", apiResponse("GET", `${formsApi}/${state.survey.id}/lifecycle`));
      assert.equal(read.status(), 200, `Lo que lee «Dar de baja» al abrir respondió ${read.status()}.`);
      const lifecycle = await read.json();
      assert.equal(lifecycle.openSends, 1, "El envío que no se respondió está abierto.");
      assert.ok(lifecycle.lastExpiresAtUtc, "Se sabe cuándo vence.");
      const dialog = page.getByRole("dialog", { name: `Dar de baja «${surveyForm.name}»`, exact: true });
      await dialog.waitFor();
      for (const text of ["Deja de pasar", "No se manda más", "Se conserva", "Envíos abiertos", openSendsText(1)]) await dialog.getByText(text, { exact: true }).first().waitFor();
      await dialog.getByText(whatsAppLater).waitFor();
      const done = await act(page, apiResponse("POST", `${formsApi}/${state.survey.id}/deactivation`),
        () => dialog.getByRole("button", { name: "Dar de baja", exact: true }).click(), { status: 200 });
      assert.ok((await done.json()).deactivatedAtUtc, "La baja dice cuándo.");
      await dialog.waitFor({ state: "hidden" });
      await visibleFirst(page.getByText(`Dimos de baja «${surveyForm.name}».`, { exact: true })).waitFor();

      const active = await assistantApi(page, { route: `${formsApi}?page=1&pageSize=50` });
      assert.ok(active.status === 200 && !active.body.items.some((row) => row.id === state.survey.id), "Un dado de baja sale de los activos.");
      const deactivated = await openFormsList(page, base, "Deactivated");
      const row = deactivated.items.find((item) => item.id === state.survey.id);
      assert.ok(row?.deactivatedAtUtc, "«Dados de baja» lo lista con la fecha de la baja.");
      await visibleFirst(page.getByText("De baja · versión 1", { exact: true })).waitFor();
      return `«${surveyForm.name}» publicado y mandado al cliente, que no lo respondió. «Dar de baja» dijo «${openSendsText(1)}» y cuándo vence; la baja avisó «Dimos de baja «${surveyForm.name}».», salió de los activos y «Dados de baja» lo mostró «De baja · versión 1».`;
    },
    "02": async () => {
      need(state.survey?.id && state.conversationId && org, "Este paso sigue a «Dar de baja con un envío abierto», que deja el envío abierto.");
      await entered();
      const number = recordNumber(surveyForm.prefix, 1);
      await answerForm(org, await answers("Torre Norte"));
      const saved = await savedForm(page, state.conversationId, number);
      assert.equal(saved.byLabel.Obra?.value, "Torre Norte");
      await openChat(page, base, state.conversationId);
      await visibleFirst(chatLog(page).getByText(`Guardada como ${number}`, { exact: true })).waitFor();
      const offered = await assistantApi(page, { route: `${customerChatsApi}/${state.conversationId}/forms` });
      assert.equal(offered.status, 200, `Los formularios del chat respondieron ${offered.status}.`);
      assert.ok(!offered.body.forms.items.some((item) => item.definitionId === state.survey.id || item.name === surveyForm.name),
        "«Enviar formulario» no ofrece un dado de baja.");
      const lifecycle = await assistantApi(page, { route: `${formsApi}/${state.survey.id}/lifecycle` });
      assert.equal(lifecycle.body?.openSends, 0, "Respondido, no quedan envíos abiertos.");
      return `El cliente respondió después de la baja y se guardó como ${number}: el chat dijo «Guardada como ${number}», ya sin envíos abiertos, y «Enviar formulario» no ofrece el dado de baja.`;
    },
    "03": async () => {
      need(state.survey?.id && state.conversationId && org, "Este paso sigue a «Dar de baja con un envío abierto».");
      await entered();
      const detail = await openForm(page, base, state.survey);
      assert.ok(detail.deactivated?.byName && detail.deactivated.atUtc, "La ficha dice quién lo dio de baja y cuándo.");
      await visibleFirst(page.getByText("De baja · versión 1", { exact: true })).waitFor();
      const retirement = detail.retirement?.state ?? null;
      if (!phone && (retirement === "Uncertain" || retirement === "NeedsAttention")) {
        // Con sus Flows «Sin confirmar» o «No se pudo deprecar», la banda dice eso en lugar de la ⓘ (FRM-Editor-Baja).
        await visibleFirst(page.getByText(retirement === "Uncertain" ? "Sin confirmar en WhatsApp" : "No se pudo deprecar en WhatsApp", { exact: true })).waitFor();
      } else {
        await visibleFirst(page.getByRole("button", { name: "Quién lo dio de baja, cuándo y qué pasa en WhatsApp", exact: true })).click();
        const details = page.getByRole("dialog", { name: phone ? "De baja" : `${surveyForm.name} · dado de baja`, exact: true });
        await details.waitFor();
        await details.getByText(deactivatedBy).waitFor();
        await details.getByText("En WhatsApp", { exact: true }).first().waitFor();
        await page.keyboard.press("Escape");
        await details.waitFor({ state: "hidden" });
      }
      const nextRecord = recordNumber(surveyForm.prefix, 2);
      await reactivateFromList(page, base, state.survey, { version: 2, nextRecord });
      const reactivated = await formDetail(page, state.survey.id);
      assert.deepEqual({ version: reactivated.activeVersion?.number, deactivated: reactivated.deactivated ?? null }, { version: 2, deactivated: null },
        "Reactivado: la versión 2 activa y sin la baja.");
      await openChat(page, base, state.conversationId);
      await sendFormFromChat(page, state.conversationId, surveyForm.name, { phone });
      await deliverForm(org, ++state.flows);
      await answerForm(org, await answers("Torre Sur"));
      const saved = await savedForm(page, state.conversationId, nextRecord);
      assert.equal(saved.byLabel.Obra?.value, "Torre Sur");
      return `La ⓘ dijo quién lo dio de baja y cuándo. «Reactivar» desde «Dados de baja» abrió «Reactivar «${surveyForm.name}»» con «Próxima respuesta» ${nextRecord} y publicó la versión 2 sin cambios en el borrador; mandado otra vez, la respuesta se guardó como ${nextRecord}.`;
    },
    "04": async () => {
      need(state.survey?.id, "Este paso sigue a «Dar de baja con un envío abierto», que arma el formulario con respuestas.");
      await prepared();
      await openFormsList(page, base);
      const reason = await disabledReasonOf(page, await rowMenuItem(page, surveyForm.name, "Borrar"));
      assert.equal(reason, hasRecordsReason, "Con respuestas, «Borrar» dice por qué no.");

      await draftForm(page, base, draftToRemove, { phone });
      const [created] = await Promise.all([page.waitForResponse(apiResponse("POST", formsApi)), createForm(page)]);
      state.draft = await created.json();
      state.draftBody = created.request().postDataJSON();
      await removeFromList(page, base, state.draft, { published: false });

      await draftForm(page, base, publishedToRemove, { phone });
      state.published = await createForm(page);
      await publishForm(page, state.published, 1);
      await removeFromList(page, base, state.published, { published: true });
      return `«Borrar» de «${surveyForm.name}» quedó apagado con «${hasRecordsReason}». «${draftToRemove.name}», en borrador, y «${publishedToRemove.name}», publicado sin respuestas, se borraron desde su ⋮: el diálogo reservó su prefijo y, al publicado, le sumó la línea de WhatsApp.`;
    },
    "05": async () => {
      await prepared();
      const catalogs = await openCatalogs(page, base);
      assert.ok(!catalogs.items?.some((item) => item.name === channelCatalogName), `«${channelCatalogName}» es nuevo.`);
      await startCatalog(page, { name: channelCatalogName, description: "Los clientes, por canal de venta." });
      await addOptions(page, channelClients.map(({ text, code }) => ({ text, code })), { phone });
      state.catalog = await createCatalog(page);
      await openCatalog(page, base, state.catalog, channelClients[0].text);
      await addFields(page, [{ name: channelField, role: "Filter" }], { phone });
      await saveCatalog(page, state.catalog.id);
      for (const client of channelClients) await setOptionFields(page, client.text, { [channelField]: client.channel }, { phone });
      await saveCatalog(page, state.catalog.id);

      await draftForm(page, base, commercialForm, { phone });
      state.original = await createForm(page);
      await editQuestion(page, "Cliente", {}, { phone, then: (scope) => addFixedFilter(page, scope, { field: channelField, value: fixedChannel }) });
      await saveForm(page, state.original);
      const original = await formDetail(page, state.original.id);
      const { Cliente } = questionsByLabel(original);
      assert.deepEqual(Cliente.recipientFilters?.map(({ mode, fieldName: field, value }) => ({ mode, field, value })),
        [{ mode: "fixed", field: channelField, value: fixedChannel }], "El filtro fijo quedó en el borrador.");

      await openFormsList(page, base);
      const proposed = await chooseRowAction(page, commercialForm.name, "Copiar", apiResponse("GET", `${formsApi}/${state.original.id}/copy-proposal`));
      assert.equal(proposed.status(), 200, `La propuesta de copiar respondió ${proposed.status()}.`);
      const proposal = await proposed.json();
      assert.equal(proposal.name, `${commercialForm.name} (copia)`, "Propone el nombre con «(copia)».");
      assert.ok(/^[A-Z0-9]+$/u.test(proposal.prefix) && proposal.prefix !== commercialForm.prefix, "Propone un prefijo libre.");
      const dialog = page.getByRole("dialog", { name: `Copiar «${commercialForm.name}»`, exact: true });
      await dialog.waitFor();
      const nameBox = dialog.getByRole("textbox", { name: fieldName("Nombre") });
      await nameBox.waitFor();
      assert.equal(await nameBox.inputValue(), proposal.name);
      assert.equal(await dialog.getByRole("textbox", { name: fieldName("Prefijo de numeración") }).inputValue(), proposal.prefix);
      const created = await act(page, apiResponse("POST", `${formsApi}/${state.original.id}/copies`),
        () => dialog.getByRole("button", { name: "Copiar", exact: true }).click(), { status: 201 });
      assert.ok(created.request().headers()["idempotency-key"], "Copiar manda su Idempotency-Key.");
      state.copy = await created.json();
      await page.waitForURL((url) => url.pathname === `${formsRoute}/${state.copy.id}`);
      await visibleFirst(page.getByRole("heading", { name: proposal.name, exact: true })).waitFor();

      const copy = await formDetail(page, state.copy.id);
      assert.deepEqual({ name: copy.name, prefix: copy.prefix, active: copy.activeVersion ?? null, records: copy.hasRecords },
        { name: proposal.name, prefix: proposal.prefix, active: null, records: false }, "La copia nace en borrador, sin versiones ni respuestas.");
      assert.deepEqual(copy.questions.map(questionShape), original.questions.map(questionShape),
        "Las mismas preguntas, con sus identidades, el mismo catálogo, su presentación y su filtro.");
      await publishForm(page, copy, 1);
      return `«${commercialForm.name}», con «Cliente» de «${channelCatalogName}» y «${channelField} es ${fixedChannel}», se copió como «${proposal.name}» (${proposal.prefix}): el editor de la copia abrió en borrador con las mismas preguntas, el mismo catálogo y el mismo filtro, y su versión 1 quedó publicada.`;
    },
  };
}

/**
 * Sigue a Datos de las personas en las mismas pestañas; arranca y termina con la Dueña afuera, también si un paso falla. Si
 * falla, sale después de la captura del paso, así la captura muestra la pantalla donde quedó y no la portada.
 */
export async function runCicloDeVidaJourney(ctx) {
  assert.ok(ctx?.platformPage && ctx.page && typeof ctx.base === "object", "El ciclo de vida necesita la pestaña de la organización y la de Plataforma.");
  assert.equal(typeof ctx.env?.whatsapp?.begin, "function", "El ciclo de vida necesita el control de WhatsApp del entorno.");
  assert.ok(ctx.width in cicloDeVidaPhones, "El ciclo de vida corre a 1440 o a 390.");
  assert.ok([ctx.record, ctx.login, ctx.signOut].every((value) => typeof value === "function")
    && [ctx.owner, ctx.organization, ctx.operator].every((value) => typeof value === "string" && value.length > 0),
    "El ciclo de vida sigue al recorrido: necesita sus sesiones, la Dueña, su organización y el operador.");
  const steps = cicloDeVidaSteps(ctx);
  for (const { id } of cicloDeVidaDefinitions) {
    try {
      await ctx.record(id, ctx.width, steps.capture, steps[id.slice("CIC-".length)],
        (error) => `Ruta ${new URL(ctx.page.url()).pathname}; ${error.name}. Los teléfonos, los códigos y los enlaces se omiten.`);
    } catch (error) {
      await signOutFromHome(ctx).catch(() => {});
      throw error;
    }
  }
  await signOutFromHome(ctx);
}

/** La Dueña sale desde Inicio de la organización: en el teléfono, un chat esconde la barra «Secciones». */
async function signOutFromHome(ctx) {
  await ctx.page.goto(new URL("/org", ctx.base).href);
  await signOutOwner(ctx);
}
