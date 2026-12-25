import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { assistantApi } from "./assistant-real-ui.mjs";
import { pickerButton, pickerSearch } from "./e2e-pieza.mjs";
import { createActionRoles } from "./recorrido-usuario-acciones.mjs";
import { rowMenuItem } from "./recorrido-usuario-ciclo-de-vida.mjs";
import { order, orderQuestions, products } from "./recorrido-usuario-condiciones-calculos-lineas.mjs";
import { act, apiResponse, catalogsApi, enableModule, ensureDisplayName, formsModuleName, pick, sessionOf } from "./recorrido-usuario-forms.mjs";
import {
  conversationOf, customerWrites, fieldName, formDetail, formsApi, formsRoute, openChat, openForm,
  openForms, publishForm, questionsByLabel, recordNumber, signOutOwnerFromHome, takeChat,
} from "./recorrido-usuario-formularios.mjs";
import { expectRows, recordsRoute } from "./recorrido-usuario-respuestas.mjs";
import { renewRecentAuthentication } from "./platform-factor-real.mjs";
import { plainTextBody } from "./test-e2e-real-mail.mjs";
import { fillOtp } from "./test-e2e-real-ui.mjs";

const journey = "cargar-una-respuesta";
export const cargarWebPhones = Object.freeze({ e2e: "+5491134567829", 1440: "+5491134567830", 390: "+5491134567831" });
export const coordinates = Object.freeze({ latitude: -34.6037225, longitude: -58.3815925, accuracy: 25 });
export const positionLabel = "Ubicación de la visita";
export const photoLabel = "Foto del pedido";
export const photoName = "pedido.png";
export const reference = "Entrega en el depósito";
const submitLabel = "Enviar pedido";
const dependentName = "Pedido por zona";
const photo = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGN4YKDwwEABAAnXAmHOtsFRAAAAAElFTkSuQmCC", "base64");
const visible = (locator) => locator.filter({ visible: true }).first();
const button = (scope, name) => visible(scope.getByRole("button", { name, exact: typeof name === "string" }));
const heading = (scope, name) => visible(scope.getByRole("heading", { name, exact: true }));
const receiptHeading = (scope, receipt) => visible(scope.getByRole("heading", { name: receipt.displayNumber, exact: true, level: 1 }));
const textbox = (scope, label) => visible(scope.getByRole("textbox", { name: fieldName(label) }));
const entryPath = (form) => `${formsApi}/${form.id}/entry`;
const writePath = (form) => `${formsApi}/${form.id}/records`;
const ownPath = (form) => `${formsApi}/${form.id}/own-records`;

const def = (id, action, title, expected, controlled = false) => Object.freeze({
  id: `E20-${id}`, recorrido: journey, action, title, expected, controlled,
});
export const cargarWebDefinitions = Object.freeze([
  def("01", "soloApp", "Solo desde la app", "El filtro por Zona frena WhatsApp. Se publica para la app y el chat lo muestra apagado.", true),
  def("02", "formularios", "Sus formularios", "Quien solo carga acepta la invitación y ve Mis cargas, Mi última carga y Recibida.", true),
  def("03", "preguntas", "Nueva respuesta", "La condición muestra Monto y la vista previa suma dos ítems."),
  def("04", "lista", "La lista de un catálogo", "Proveedor espera a Zona, se busca en el servidor y se limpia al cambiar Zona."),
  def("05", "archivos", "Las fotos", "La foto se adjunta y aparece en la carga antes de enviar."),
  def("06", "corte", "Enviando", "Si el servidor guardó antes del corte, reenviar con la misma clave recupera el mismo número.", true),
  def("07", "enviada", "Enviada", "La constancia muestra los valores del envío y el cálculo del servidor."),
  def("08", "propias", "Lo suyo", "En la planilla propia está el envío App y un detalle ajeno devuelve 404."),
  def("09", "version", "Una versión nueva", "Cambiar de versión con la captura abierta conserva la carga y los dos ítems."),
  def("10", "ubicacion", "Ubicación de la visita", "El navegador incorpora un punto y lo muestra en el detalle privado.", true),
  def("11", "sesion", "Tu sesión se cerró", "Si Plataforma cierra la sesión antes de enviar, lo escrito espera. Al volver a ingresar con la misma cuenta sale una sola vez.", true),
]);
export const cargarWebManualChecks = Object.freeze([
  "En Android físico por USB, tomar una foto con la cámara, cargar dos ítems y usar la ubicación (docs/guides/probar-en-el-celular.md).",
  "La comparación automatizada con WhatsApp usa el Meta simulado del entorno de prueba.",
]);

export async function cargarWebApi(page, route, options = {}, status = 200) {
  const response = await assistantApi(page, { route, ...options, validationFields: true });
  const path = route.replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/giu, "{id}");
  assert.equal(response.status, status, `${options.method ?? "GET"} ${path}: ${response.status} ${response.code ?? ""} ${(response.fields ?? []).join(", ")}`);
  return response.body;
}

async function createCatalog(page, name, rows, field) {
  const created = await cargarWebApi(page, catalogsApi, {
    method: "POST", key: randomUUID(), body: {
      name, source: "Manual", fields: field ? [field] : [],
      items: rows.map(({ code, name: text }) => ({ localId: code, text, code, isActive: true })),
    },
  }, 201);
  const { catalog } = created;
  const listed = await cargarWebApi(page, `${catalogsApi}/${catalog.id}/items`);
  const options = Object.fromEntries(listed.items.map((item) => [item.code, item.id]));
  const fieldId = field ? catalog.fields.find(({ name }) => name === field.name)?.id : undefined;
  if (field) {
    assert.ok(fieldId);
    await cargarWebApi(page, `${catalogsApi}/${catalog.id}`, { method: "PUT", body: {
      name, isActive: true, version: catalog.version,
      items: rows.map(({ code, name: text, value }) => ({ itemId: options[code], code, text, isActive: true, fields: { [fieldId]: value } })),
    } });
  }
  return { catalogId: catalog.id, fieldId, options };
}

async function createForm(page, definition) {
  return cargarWebApi(page, formsApi, { method: "POST", key: randomUUID(), body: definition }, 201);
}

async function publishInApp(page, form, version, { afterCheck, missingNumber } = {}) {
  const checkPath = `${formsApi}/${form.id}/publication-checks`;
  const checked = await act(page, apiResponse("POST", checkPath),
    () => button(page, afterCheck ? "Publicar en WhatsApp" : "Publicar en la app").click(), { status: 200 });
  const dialog = page.getByRole("dialog", { name: new RegExp(`^Publicar la versión ${version}`) });
  const check = await checked.json();
  if (afterCheck) await afterCheck(check, dialog);
  else assert.equal(check.appOnly, true);
  if (missingNumber) await visible(dialog.getByText("Queda solo para la app", { exact: true })).waitFor();
  const published = await act(page, apiResponse("POST", `${formsApi}/${form.id}/publications`),
    () => button(dialog, `Publicar versión ${version}`).click(), { status: 200 });
  assert.equal((await published.json()).state, "Published");
  await visible(page.getByText(`Publicado · versión ${version}`, { exact: true })).waitFor();
}

async function acceptInvitation(ctx, context) {
  const { page, env, organization } = ctx;
  const tag = randomUUID().slice(0, 8);
  const role = `Carga web ${tag}`;
  const actor = `e20-${tag}@example.test`;
  const roles = await createActionRoles(page, [[role, ["formrecords.create"]]]);
  const before = new Set(await env.files());
  await cargarWebApi(page, "/api/users/invitations", {
    method: "POST", key: randomUUID(), body: { email: actor, roleIds: [roles[role]], companies: [] },
  }, 201);
  for (const deadline = Date.now() + 60_000; Date.now() < deadline;) {
    const mail = await env.messages(actor, before);
    const link = mail.map(({ body }) => plainTextBody(body)?.match(/https:\/\/[^\s]+\/invitacion#[A-Za-z0-9_-]+/u)?.[0]).find(Boolean);
    if (!link) { await delay(250); continue; }
    const member = await context.newPage();
    member.setDefaultTimeout(30_000);
    await member.goto(link);
    await heading(member, `Te sumás a ${organization}`).waitFor();
    await button(member, "Aceptar invitación").click();
    await heading(member, `Te sumaste a ${organization}`).waitFor();
    await button(member, "Más tarde").click({ timeout: 5_000 }).catch(() => {});
    await member.waitForURL((url) => url.pathname.startsWith("/org"));
    await ensureDisplayName(member, "Tomás", "Acosta");
    return { member, email: actor };
  }
  throw new Error("No llegó la invitación al correo aislado.");
}

async function loadFromList(page, base, form) {
  await page.goto(new URL(formsRoute, base).href);
  const direct = page.getByRole("link", { name: `Cargar ${form.name}`, exact: true });
  const actions = page.getByRole("button", { name: `Acciones de ${form.name}`, exact: true });
  await visible(direct.or(actions)).waitFor();
  if (await direct.isVisible()) await direct.click();
  else await (await rowMenuItem(page, form.name, "Cargar")).click();
  await heading(page, "Nueva respuesta").waitFor();
}

async function submit(page, form, label = submitLabel, { status = 201 } = {}) {
  return act(page, apiResponse("POST", writePath(form)), () => button(page, label).click(), { status });
}

async function fillOrder(page, phone) {
  const amount = textbox(page, order.amount);
  const pickerControls = page.locator('button[aria-haspopup][aria-expanded]');
  const sale = pickerButton(page, order.gate).and(pickerControls);
  await sale.waitFor();
  assert.equal(await amount.count(), 0);
  await sale.click();
  await page.getByRole("option", { name: "Sí", exact: true }).click();
  await amount.fill("5,25");
  await textbox(page, order.remarks).fill(reference);
  await button(page, "Agregar ítem").click();
  const product = (number) => new RegExp(`^(?:Ítem ${number} · )?Producto(?: \\*)?(?: |$)`, "u");
  const quantity = (number) => new RegExp(`^(?:Ítem ${number} · )?Cantidad(?: \\*)?$`, "u");
  for (const [offset, item] of products.slice(0, 2).entries()) {
    const index = offset + 1;
    const fieldOffset = phone ? offset : 0;
    await page.getByRole("button", { name: product(index) }).and(pickerControls).filter({ visible: true }).nth(fieldOffset).click();
    await page.getByRole("option", { name: new RegExp(`^${item.name}`, "u") }).first().click();
    await page.getByRole("textbox", { name: quantity(index) }).filter({ visible: true }).nth(fieldOffset).fill(item.quantity);
  }
  await visible(page.getByText(/80,00/u)).waitFor();
}

async function attachPhoto(page) {
  await page.locator('input[type="file"]:not([capture])').setInputFiles({ name: photoName, mimeType: "image/png", buffer: photo });
  await button(page, `Quitar ${photoName}`).waitFor();
}

async function submitAfterCut(page, form) {
  const matchesPost = (url) => url.pathname === writePath(form);
  let finish;
  let reject;
  const forwarded = new Promise((resolve, failed) => { finish = resolve; reject = failed; });
  // El POST llega íntegro a la API. Solo se pierde la respuesta del navegador después del commit real.
  const loseResponse = async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    try {
      const response = await route.fetch({ maxRetries: 0 });
      const original = await response.json().catch(() => null);
      const fields = Object.keys(original?.errors ?? {}).join(", ");
      assert.equal(response.status(), 201, `Enviar carga respondió ${response.status()} ${original?.code ?? ""} ${fields}`.trim());
      assert.ok(original?.recordId, "El recibo de la carga debe tener la identidad de la respuesta.");
      assert.ok(route.request().headers()["idempotency-key"]);
      await route.abort("connectionreset");
      finish({ original, key: route.request().headers()["idempotency-key"] });
    } catch (error) {
      await route.abort().catch(() => {});
      reject(error);
    }
  };
  await page.route(matchesPost, loseResponse, { times: 1 });
  const deadline = new AbortController();
  try {
    const expired = delay(35_000, undefined, { signal: deadline.signal }).then(() => {
      throw new Error("El POST de carga no llegó al punto de corte.");
    });
    const [{ original, key }] = await Promise.race([Promise.all([forwarded, button(page, submitLabel).click()]), expired]);
    await visible(page.getByText(/No se pudo enviar\. Revisá la conexión/u)).waitFor();
    await button(page, `Quitar ${photoName}`).waitFor();
    assert.equal(await textbox(page, order.remarks).inputValue(), reference);
    const response = await submit(page, form);
    assert.equal(response.request().headers()["idempotency-key"], key);
    const repeated = await response.json();
    assert.deepEqual(repeated, original);
    return repeated;
  } finally {
    deadline.abort();
    await page.unroute(matchesPost, loseResponse);
  }
}

/** «Cerrar sus sesiones» de la ficha de la cuenta, en Plataforma. */
async function closeSessions(platformPage, operator, accountId) {
  await renewRecentAuthentication(platformPage, operator);
  const { version } = await cargarWebApi(platformPage, `/api/platform/accounts/${accountId}`);
  await cargarWebApi(platformPage, `/api/platform/accounts/${accountId}/revoke-sessions`,
    { method: "POST", key: randomUUID(), body: { reason: "Prueba de la sesión cerrada", version } }, 204);
}

async function signInAgain(page, env, email) {
  await textbox(page, "Correo electrónico").fill(email);
  await visible(page.getByText("Tu sesión venció. Ingresá de nuevo.", { exact: true })).waitFor();
  const before = new Set(await env.files());
  await button(page, "Enviar código").click();
  await fillOtp(page, await env.code(email, before));
  await button(page, "Verificar").click();
}

async function proveDependentList(page, base, form) {
  await loadFromList(page, base, form);
  assert.equal(await pickerButton(page, "Proveedor").getAttribute("aria-disabled"), "true");
  await pick(page, page, "Zona", "Norte");
  await pickerButton(page, "Proveedor").click();
  const optionPath = `${entryPath(form)}/questions/`;
  const searched = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname.startsWith(optionPath) && url.searchParams.get("search") === "Rosario";
  });
  await pickerSearch(page, "Proveedor").fill("Rosario");
  const filtered = await searched;
  assert.equal(filtered.status(), 200);
  assert.ok(new URL(filtered.url()).searchParams.get("dependsOn"));
  await page.getByRole("option", { name: /^Aceros Rosario/u }).click();
  assert.match(await pickerButton(page, "Proveedor").ariaSnapshot(), /Aceros Rosario/u);
  await pick(page, page, "Zona", "Sur");
  assert.doesNotMatch(await pickerButton(page, "Proveedor").ariaSnapshot(), /Aceros Rosario/u);
  await pick(page, page, "Proveedor", "Aceros del Sur");
  const receipt = await (await submit(page, form, "Enviar selección")).json();
  await receiptHeading(page, receipt).waitFor();
}

async function seedDependent(page, tag) {
  const zones = await createCatalog(page, `Zonas ${tag}`, [{ code: "N", name: "Norte" }, { code: "S", name: "Sur" }]);
  const suppliers = await createCatalog(page, `Proveedores ${tag}`, [
    { code: "PN", name: "Aceros Rosario", value: zones.options.N },
    { code: "PN2", name: "Corralón del Norte", value: zones.options.N },
    { code: "PS", name: "Aceros del Sur", value: zones.options.S },
    { code: "PS2", name: "Corralón del Sur", value: zones.options.S },
  ], { localId: "zona", name: "Zona", type: "Catalog", sourceCatalogId: zones.catalogId, role: "Filter", required: false, unique: false });
  const zoneId = randomUUID();
  return createForm(page, { name: `${dependentName} ${tag}`, prefix: "Z" + tag, audience: "Both", submitLabel: "Enviar selección", questions: [
    { label: "Zona", type: "Choice", required: true, catalogId: zones.catalogId, clientFieldId: zoneId },
    { label: "Proveedor", type: "Choice", required: true, catalogId: suppliers.catalogId,
      recipientFilters: [{ fieldId: suppliers.fieldId, mode: "answer", sourceFieldId: zoneId }] },
  ] });
}

async function readOwnDetail(page, form, recordId) {
  return cargarWebApi(page, `${ownPath(form)}/${recordId}`);
}

export function cargarWebSteps(ctx, { customer = cargarWebPhones[ctx.width], scenario = `walkthrough-e20-${ctx.width}`, verifyNoNumber = false } = {}) {
  const { page, platformPage, base, width, env } = ctx;
  const phone = width === 390;
  // El prefijo sigue la forma que también reconoce la lectura de planillas de los recorridos anteriores.
  const tag = [...randomUUID().slice(0, 3)].map((hex) => String.fromCharCode(65 + Number.parseInt(hex, 16))).join("");
  const state = { visible: page, org: null, form: null, dependent: null, member: null, memberEmail: null, ownerReceipt: null,
    receipt: null, second: null, locationForm: null, locationReceipt: null, conversationId: null };
  let memberContext;
  async function prepare() {
    if (ctx.login) await ctx.login(ctx.owner, "business", page);
    const { tenantId } = await sessionOf(page);
    await enableModule(platformPage, base, tenantId, formsModuleName, "Carga web con una base aislada.", ctx.operator);
    const locationForm = await createForm(page, { name: `Visita a cliente ${tag}`, prefix: "U" + tag, audience: "Both",
      submitLabel: "Enviar visita", questions: [{ label: positionLabel, type: "Location", required: true }] });
    state.locationForm = locationForm;
    if (verifyNoNumber) {
      await openForm(page, base, locationForm);
      const draft = await formDetail(page, locationForm.id);
      assert.equal(draft.whatsAppConnected ?? draft.hasConnectedNumber, false);
      await publishInApp(page, locationForm, 1, { missingNumber: true });
      await loadFromList(page, base, locationForm);
      const context = page.context();
      await context.grantPermissions(["geolocation"], { origin: new URL(base).origin });
      await context.setGeolocation(coordinates);
      await button(page, "Usar mi ubicación").click();
      await visible(page.getByRole("link", { name: "Ver en el mapa", exact: true })).waitFor();
      state.withoutNumber = await (await submit(page, locationForm, "Enviar visita")).json();
      await receiptHeading(page, state.withoutNumber).waitFor();
    }
    await enableModule(platformPage, base, tenantId, "WhatsApp", "Usar el destinatario sintético.", ctx.operator);
    state.org = await env.whatsapp.begin(scenario, customer);
    assert.equal(typeof (await state.org("orgNumber", { tenantId })).numberId, "string");
    if (!verifyNoNumber) {
      await openForm(page, base, locationForm);
      await publishForm(page, locationForm, 1);
    }
    const catalog = await createCatalog(page, `Materiales ${tag}`,
      products.map((product) => ({ ...product, value: product.price })),
      { localId: "price", name: "Precio", type: "DecimalNumber", required: false, unique: false });
    state.form = await createForm(page, { name: `${order.name} ${tag}`, prefix: "P" + tag, audience: "Both", submitLabel, questions: [
      ...orderQuestions({ catalogId: catalog.catalogId, priceId: catalog.fieldId, minimum: 1, maximum: 2 }),
      { label: photoLabel, type: "Photo", required: false, photoSource: "CameraOrGallery", minFiles: 0, maxFiles: 1 },
    ] });
    await openForm(page, base, state.form);
    await publishForm(page, state.form, 1);
    state.dependent = await seedDependent(page, tag);
  }

  return {
    state: () => ({ ...state }),
    capture: () => state.visible,
    close: async () => { await memberContext?.close(); },
    soloApp: async () => {
      await prepare();
      const form = state.dependent;
      await openForm(page, base, form);
      await publishInApp(page, form, 1, { afterCheck: async (check, dialog) => {
        assert.equal(check.canPublish, false);
        assert.ok(check.issues.some((issue) => issue.whatsApp === true && issue.code.endsWith("DependentListNotSupported")));
        const changed = await act(page, apiResponse("PUT", `${formsApi}/${form.id}/draft`),
          () => button(dialog, "Pasar a «Solo en la app»").click(), { status: 200 });
        assert.equal((await changed.json()).appOnly, true);
        await button(dialog, "Publicar versión 1").waitFor();
      } });
      await customerWrites(state.org, "Hola, necesito materiales.");
      state.conversationId = (await conversationOf(page, customer)).id;
      await openChat(page, base, state.conversationId);
      await takeChat(page, state.conversationId, { phone });
      if (phone) {
        await openChat(page, base, state.conversationId);
        await button(page, /^Acciones de /u).click();
        await page.getByRole("menuitem", { name: "Enviar formulario", exact: true }).click();
      } else await button(page, "Enviar formulario").click();
      const dialog = page.getByRole("dialog", { name: /^Enviar un formulario/u });
      await pickerButton(dialog, "Formulario").click();
      const disabled = page.getByRole("option", { name: new RegExp(`${dependentName} `, "u") });
      await disabled.waitFor();
      assert.equal(await disabled.getAttribute("aria-disabled"), "true");
      await disabled.hover();
      await visible(page.getByText("Se completa solo en la app.", { exact: true })).waitFor();
      return "Lo bloqueó la publicación de WhatsApp, salió al instante en la app y sigue visible como opción apagada en el chat.";
    },
    formularios: async () => {
      await openForms(page, base);
      memberContext = await page.context().browser().newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport: page.viewportSize() });
      const { member, email } = await acceptInvitation(ctx, memberContext);
      Object.assign(state, { member, memberEmail: email });
      state.visible = state.member;
      const listing = await act(state.member, apiResponse("GET", `${formsApi}/entry`),
        () => state.member.goto(new URL(formsRoute, base).href), { status: 200 });
      const own = (await listing.json()).items.find(({ id }) => id === state.form.id);
      assert.equal(own?.ownCount, 0);
      await visible(state.member.getByRole("link", { name: state.form.name, exact: true })).waitFor();
      if (!phone) await visible(state.member.getByRole("columnheader", { name: "Mi última carga" })).waitFor();
      return "La cuenta invitada tiene Cargar y el listado propio empieza con cero respuestas.";
    },
    preguntas: async () => {
      await loadFromList(state.member, base, state.form);
      if (!phone) {
        await state.member.goto(new URL(recordsRoute(state.form.id), base).href);
        await button(state.member, "Agregar respuesta").click();
        const panel = state.member.getByRole("dialog", { name: "Nueva respuesta", exact: true });
        await panel.waitFor();
        await textbox(panel, order.remarks).fill(reference);
        await button(panel, "Pantalla completa").click();
        await heading(state.member, "Nueva respuesta").waitFor();
        assert.equal(await textbox(state.member, order.remarks).inputValue(), reference);
      }
      await fillOrder(state.member, phone);
      return "Monto aparece con Sí y la suma de los dos ítems muestra $ 80,00 antes de guardar.";
    },
    lista: async () => {
      state.visible = page;
      await proveDependentList(page, base, state.dependent);
      return "La búsqueda pasó por el servidor con Zona Norte. Elegir Sur quitó el proveedor anterior y permitió guardar uno de Sur.";
    },
    archivos: async () => {
      state.visible = state.member;
      await attachPhoto(state.member);
      return "El archivo aparece en la captura con su nombre y se puede quitar antes de enviar.";
    },
    corte: async () => {
      state.receipt = await submitAfterCut(state.member, state.form);
      assert.equal(state.receipt.displayNumber, recordNumber(state.form.prefix, 1));
      return `Después del corte, el mismo envío devolvió ${state.receipt.displayNumber}.`;
    },
    enviada: async () => {
      const receipt = state.receipt;
      await receiptHeading(state.member, receipt).waitFor();
      await heading(state.member, "Enviada").waitFor();
      assert.equal(await textbox(state.member, order.remarks).inputValue(), reference);
      for (const text of [products[0].name, products[1].name]) {
        await visible(state.member.getByText(text, { exact: true })).waitFor();
      }
      const total = receipt.calculations.find(({ value }) => value?.kind === "money" && Number(value.amount) === 80);
      assert.equal(total?.value.currency, "ARS");
      await visible(state.member.getByText(/80,00/u)).waitFor();
      await visible(state.member.getByRole("link", { name: "Ver en la planilla", exact: true })).waitFor();
      return "La constancia conserva los dos ítems y la suma de 80 ARS que volvió de la API.";
    },
    propias: async () => {
      await loadFromList(page, base, state.form);
      await fillOrder(page, phone);
      state.ownerReceipt = await (await submit(page, state.form)).json();
      assert.equal(state.ownerReceipt.displayNumber, recordNumber(state.form.prefix, 2));
      await visible(state.member.getByRole("link", { name: "Ver en la planilla", exact: true })).click();
      if (phone) {
        await state.member.waitForURL((url) => url.pathname.endsWith(`/${state.receipt.recordId}/completa`));
        await visible(state.member.getByRole("link", { name: "Volver a las respuestas", exact: true })).click();
      }
      await state.member.waitForURL((url) => url.pathname === recordsRoute(state.form.id));
      await expectRows(state.member, [state.receipt.displayNumber], { phone });
      assert.equal(await state.member.getByText("Exportar a Excel", { exact: true }).filter({ visible: true }).count(), 0);
      const own = await readOwnDetail(state.member, state.form, state.receipt.recordId);
      assert.equal(own.displayNumber, state.receipt.displayNumber);
      assert.equal(own.channel, "web");
      await cargarWebApi(state.member, `${ownPath(state.form)}/${state.ownerReceipt.recordId}`, {}, 404);
      return "Quedó una sola fila propia pese al reintento y al envío de la Dueña. Pedir la respuesta ajena dio 404.";
    },
    version: async () => {
      const { form, member } = state;
      await loadFromList(member, base, form);
      await fillOrder(member, phone);
      const draft = await formDetail(page, form.id);
      const label = "Confirmar pedido";
      const questions = draft.questions.map(({ id, fieldId, ...question }) => ({ ...question, fieldId: fieldId ?? id }));
      await cargarWebApi(page, `${formsApi}/${form.id}/draft`, { method: "PUT", body: {
        version: draft.version, name: form.name, prefix: form.prefix, audience: "Both", submitLabel: label, questions,
      } });
      await openForm(page, base, form);
      await publishForm(page, form, 2);
      const denied = await submit(member, form, submitLabel, { status: 409 });
      assert.equal((await denied.json()).code, "Forms.Entry.VersionChanged");
      await button(member, "Pasar a la versión nueva").click();
      await button(member, label).waitFor();
      assert.equal(await textbox(member, order.remarks).inputValue(), reference);
      await visible(member.getByText(/80,00/u)).waitFor();
      state.second = await (await submit(member, form, label)).json();
      assert.equal(state.second.displayNumber, recordNumber(form.prefix, 3));
      await receiptHeading(member, state.second).waitFor();
      return "La versión anterior no consumió un número. Pasar a la versión 2 conservó los ítems y el total.";
    },
    ubicacion: async () => {
      const { member, locationForm } = state;
      await loadFromList(member, base, locationForm);
      await memberContext.grantPermissions(["geolocation"], { origin: new URL(base).origin });
      await memberContext.setGeolocation(coordinates);
      await button(member, "Usar mi ubicación").click();
      const link = visible(member.getByRole("link", { name: "Ver en el mapa", exact: true }));
      await link.waitFor();
      assert.match(await link.getAttribute("href"), /-34\.60372/u);
      state.locationReceipt = await (await submit(member, locationForm, "Enviar visita")).json();
      await receiptHeading(member, state.locationReceipt).waitFor();
      const detail = await readOwnDetail(member, locationForm, state.locationReceipt.recordId);
      const fieldId = questionsByLabel(locationForm)[positionLabel].fieldId;
      const location = detail.values[fieldId];
      assert.deepEqual([location.kind, location.latitude, location.longitude, location.accuracyMeters], ["location", -34.603723, -58.381593, 25]);
      await link.waitFor();
      return "El punto se guardó con su precisión y se puede abrir desde la respuesta propia.";
    },
    sesion: async () => {
      const { member, memberEmail, form } = state;
      const label = "Confirmar pedido";
      const { id } = await cargarWebApi(member, "/api/me");
      await loadFromList(member, base, form);
      await fillOrder(member, phone);
      await attachPhoto(member);
      await closeSessions(platformPage, ctx.operator, id);
      const denied = await submit(member, form, label, { status: 401 });
      const notice = member.getByRole("dialog", { name: "Tu sesión se cerró", exact: true });
      const [signIn] = await Promise.all([
        memberContext.waitForEvent("page"), notice.getByRole("link", { name: "Ingresar de nuevo", exact: true }).click(),
      ]);
      const closed = signIn.waitForEvent("close");
      const sent = await act(member, apiResponse("POST", writePath(form)), () => signInAgain(signIn, env, memberEmail), { status: 201, timeout: 60_000 });
      assert.equal(sent.request().headers()["idempotency-key"], denied.request().headers()["idempotency-key"]);
      const receipt = await sent.json();
      assert.equal(receipt.displayNumber, recordNumber(form.prefix, 4));
      await receiptHeading(member, receipt).waitFor();
      await notice.waitFor({ state: "detached" });
      await closed;
      const detail = await readOwnDetail(member, form, receipt.recordId);
      assert.equal(detail.values[questionsByLabel(form)[photoLabel].fieldId]?.files?.length, 1);
      return "El envío esperó con los ítems y la foto. Al ingresar en la otra pestaña salió solo, con la misma clave, y esa pestaña se cerró.";
    },
  };
}

export async function runCargarWebJourney(ctx) {
  const steps = cargarWebSteps(ctx);
  try {
    for (const { id, action } of cargarWebDefinitions) await ctx.record(id, ctx.width, steps.capture, steps[action]);
  } finally {
    await steps.close();
    await signOutOwnerFromHome(ctx);
  }
}
