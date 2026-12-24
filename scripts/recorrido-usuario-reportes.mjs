import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createAssistantControl } from "./assistant-real-control.mjs";
import { acceptAssistantNoticeFromHome, assistantApi, assistantHomeRoute } from "./assistant-real-ui.mjs";
import { actionCard, askAssistant, startConversation } from "./recorrido-usuario-acciones.mjs";
import { enableModule, sessionOf } from "./recorrido-usuario-forms.mjs";
import { customerWrites, signOutOwnerFromHome } from "./recorrido-usuario-formularios.mjs";

// Reportes del asistente en el recorrido de usuario (verificación de la etapa catalogo-y-reportes, KAN-335): la Dueña, en el
// acceso Empresa, le pide al asistente un reporte de chats de WhatsApp por equipo, ve la tarjeta con su tabla y «N filas en
// total», y descarga el Excel y el CSV. El modelo falso pide el reporte con el escenario `[E2E:report]` (ReportScenario del
// preparador del back), y el reporte, la tarjeta y las planillas son los reales. Arma lo suyo sin depender de otras etapas:
// Plataforma prende WhatsApp, el control conecta un número sin Meta y un cliente escribe, así hay un chat que contar. Las
// piezas de acá las usa también el E2E real de la etapa (test-e2e-real-reportes.mjs).

const definition = (id, title, expected) => ({ id: `REP-${id}`, title: `Reportes · ${title}`, expected });
export const reportesDefinitions = [
  definition("01", "Pedir un reporte y descargarlo", "Plataforma prende WhatsApp, el control conecta un número sin Meta y un cliente escribe. En el asistente de la organización, la Dueña pide los chats de WhatsApp por equipo: la IA contesta «Armé el reporte.» y en el hilo queda la tarjeta «Reporte» con el nombre del reporte, la tabla con «Equipo» y «Cantidad», «N de M filas» y los botones «Excel» y «CSV». El Excel baja como whatsapp_chats-<fecha>.xlsx y el CSV, con BOM y «;», empieza con «Equipo;Cantidad»."),
];

// La corrida con un modelo real no entra en el recorrido: la pide el usuario, con su visto bueno y la máquina sin suites del back.
export const reportesManualChecks = [
  "Proveedor real (verificación de catalogo-y-reportes): con el modelo real que elija el usuario, su visto bueno y la máquina sin suites del back, pedir en lenguaje natural los cuatro reportes (miembros, auditoría, chats de WhatsApp y catálogos), ver cada tarjeta con sus filas y descargar su Excel y su CSV.",
];

/** El cliente que escribe: uno por ancho del recorrido y otro para el E2E, de la fixture y sin usar en otros pasos. */
export const reportesPhones = Object.freeze({ e2e: "+5491134567820", 1440: "+5491134567821", 390: "+5491134567822" });

/** Lo que contesta el modelo falso de los reportes (ReportScenario del preparador). */
export const reportedReply = "Armé el reporte.";
export const notReportedReply = "No pude armar el reporte con esos datos.";
export const datasetsPrefix = "Datos que puedo consultar: ";
export const noDatasetsReply = "No puedo consultar ningún dato para un reporte.";

/** El escenario de un reporte del modelo falso: el marcador, el dataset con su versión y la consulta estructurada. */
export const reportMarker = "[E2E:report]";
export function reportMessage(dataset, query) {
  assert.match(dataset, /^[a-z_]+@\d+$/u, "El dataset va con su versión, como members@1.");
  assert.ok(query && typeof query === "object" && !Array.isArray(query), "La consulta es un objeto.");
  assert.ok(Object.keys(query).every((key) => ["filters", "groupBy", "metrics", "sort"].includes(key)), "La consulta lleva filtros, agrupación, métricas y orden.");
  return `${reportMarker} ${JSON.stringify({ dataset, query })}`;
}
/** El escenario que hace decir al modelo falso la lista precargada de datasets que recibió el turno. */
export const datasetsMessage = "[E2E:datasets] ¿Qué datos podés consultar para un reporte?";
/** Las claves con versión de la respuesta del modelo falso al escenario de los datasets; vacía si no puede consultar ninguno. */
export function datasetsOf(reply) {
  if (reply === noDatasetsReply) return [];
  assert.ok(typeof reply === "string" && reply.startsWith(datasetsPrefix), "La IA dijo la lista de datasets.");
  return reply.slice(datasetsPrefix.length).split(", ");
}

/** Los chats de WhatsApp por equipo, con su cantidad: el reporte de la verificación. */
export const chatsByTeam = Object.freeze({ dataset: "whatsapp_chats@1",
  query: Object.freeze({ groupBy: [{ dimension: "team" }], metrics: [{ key: "count" }] }) });
/** Las columnas de la tarjeta y la cabecera del CSV de ese reporte (WhatsAppTexts.resx del back). */
export const chatsByTeamColumns = Object.freeze(["Equipo", "Cantidad"]);
export const reportsApi = "/api/organization/assistant/reports";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/** El id del reporte de la dirección de su lectura (`…/reports/<id>`); null si es otra ruta. */
export function reportIdOf(url) {
  const match = new URL(url).pathname.match(/^\/api\/organization\/assistant\/reports\/([^/]+)$/u);
  return match && uuid.test(match[1]) ? match[1] : null;
}

/** El total de «N filas» o «7 de 128 filas» de la tarjeta, como número. */
export function totalOf(text) {
  const match = String(text ?? "").match(/^(?:\d[\d.]* de )?(\d[\d.]*) filas?$/u);
  assert.ok(match, "La tarjeta dice cuántas filas tiene el reporte.");
  return Number(match[1].replaceAll(".", ""));
}

/** Lo que se espera de una descarga: el nombre del dataset y la fecha, y lo primero del archivo. */
export function checkDownload(format, fileName, bytes) {
  assert.ok(["xlsx", "csv"].includes(format), "Excel o CSV.");
  assert.match(fileName, new RegExp(`^whatsapp_chats.*\\d{4}-\\d{2}-\\d{2}\\.${format}$`, "u"), `El ${format} se llama como su dataset y su fecha.`);
  if (format === "xlsx") {
    assert.deepEqual([...bytes.subarray(0, 2)], [0x50, 0x4b], "El Excel es un paquete .xlsx.");
    return;
  }
  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf], "El CSV empieza con BOM.");
  const header = new TextDecoder().decode(bytes.subarray(3)).split(/\r?\n/u)[0];
  assert.equal(header, chatsByTeamColumns.join(";"), "El CSV usa «;» y los nombres de las columnas.");
}

/** Descarga desde la tarjeta con su botón y devuelve el nombre del archivo y sus bytes. */
export async function downloadFrom(page, card, label) {
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 30_000 }),
    card.getByRole("button", { name: label, exact: true }).click()]);
  const file = await download.path();
  assert.ok(file, `«${label}» bajó un archivo.`);
  return { fileName: download.suggestedFilename(), bytes: await readFile(file) };
}

/**
 * Pide el reporte de chats por equipo en una conversación nueva y espera la tarjeta ya leída del servidor; devuelve la tarjeta,
 * el id del reporte y el total. `page` está en el asistente de la Dueña, con el aviso aceptado.
 */
export async function askChatsReport(page) {
  await startConversation(page);
  const read = page.waitForResponse((response) => reportIdOf(response.url()) !== null && response.request().method() === "GET", { timeout: 90_000 });
  void read.catch(() => {});
  await askAssistant(page, reportMessage(chatsByTeam.dataset, chatsByTeam.query), reportedReply);
  const response = await read;
  assert.equal(response.status(), 200, `Leer el reporte respondió ${response.status()}.`);
  const body = await response.json();
  assert.equal(body.dataset, "whatsapp_chats", "El reporte es de chats de WhatsApp.");
  assert.ok(!body.unavailable, "El reporte está disponible para la Dueña.");
  const card = await actionCard(page, "Reporte");
  const footer = card.getByText(/^(?:\d[\d.]* de )?\d[\d.]* filas?$/u).first();
  await footer.waitFor();
  const total = totalOf(await footer.textContent());
  assert.equal(total, body.totalRows, "La tarjeta dice el total que lee el servidor.");
  if (page.viewportSize().width < 768) {
    // En el teléfono cada fila es un renglón de la lista, con el nombre de cada columna en su dato.
    const rows = await card.getByRole("list", { name: "Primeras filas del reporte", exact: true }).textContent();
    for (const column of chatsByTeamColumns) assert.ok(rows.includes(column), `La lista nombra «${column}».`);
  } else {
    const headers = await card.getByRole("columnheader").allTextContents();
    assert.deepEqual(headers.map((text) => text.trim()), [...chatsByTeamColumns], "La tabla tiene el equipo y la cantidad.");
  }
  return { card, reportId: reportIdOf(response.url()), total, title: body.title };
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

/**
 * Los pasos de los reportes. `scenario` y `customer` son los del número de prueba y el cliente que escribe; el E2E pasa los
 * suyos. `state()` dice lo que dejó el paso (el id del reporte), que usan los casos del E2E.
 */
export function reportesSteps(ctx, { scenario = `walkthrough-rep-${ctx.width}`, customer = reportesPhones[ctx.width] } = {}) {
  const { page, platformPage, width, env, base, organization } = ctx;
  assert.ok(customer, "Un teléfono para el cliente.");
  const state = { tenantId: null, reportId: null, total: null };
  const control = createAssistantControl(env.command);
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
  // Plataforma prende WhatsApp, el control conecta el número y un cliente escribe; el asistente queda listo para la Dueña.
  const prepared = async () => {
    await entered();
    if (org) return;
    const { tenantId } = await sessionOf(page);
    state.tenantId = tenantId;
    await enableModule(platformPage, base, tenantId, "WhatsApp", `Recorrido de reportes a ${width}: el número de prueba.`, ctx.operator);
    const cursor = await env.whatsapp.begin(scenario, customer);
    assert.equal(typeof (await cursor("orgNumber", { tenantId })).numberId, "string", "El control conectó el número.");
    await customerWrites(cursor, "Hola, quiero saber el estado de mi pedido.");
    await control("prepare", { email: ctx.owner, access: "business" });
    org = cursor;
  };

  return {
    /** Dónde se captura cada paso: en la pestaña de la Dueña. */
    capture: () => page,
    state: () => ({ ...state }),

    "01": async () => {
      await prepared();
      await page.goto(new URL(assistantHomeRoute("business", width), base).href);
      await acceptAssistantNoticeFromHome(page);
      const { card, reportId, total, title } = await askChatsReport(page);
      assert.ok(total >= 1, "Con el chat del cliente, el reporte tiene al menos una fila.");
      const excel = await downloadFrom(page, card, "Descargar Excel");
      checkDownload("xlsx", excel.fileName, excel.bytes);
      const csv = await downloadFrom(page, card, "Descargar CSV");
      checkDownload("csv", csv.fileName, csv.bytes);
      // La tarjeta y la descarga vuelven a correr la consulta: la misma lectura responde igual.
      const again = await assistantApi(page, { route: `${reportsApi}/${reportId}` });
      assert.equal(again.status, 200, `Releer el reporte respondió ${again.status}.`);
      assert.equal(again.body.totalRows, total, "Releer el reporte da el mismo total.");
      Object.assign(state, { reportId, total });
      return `«${title ?? "Reporte"}» con ${total} ${total === 1 ? "fila" : "filas"} en total; bajaron ${excel.fileName} y ${csv.fileName} (BOM y «${chatsByTeamColumns.join(";")}»).`;
    },
  };
}

/** Sigue al recorrido en las mismas pestañas; arranca y termina con la Dueña afuera, también si el paso falla. */
export async function runReportesJourney(ctx) {
  assert.ok(ctx?.platformPage && ctx.page && typeof ctx.base === "object", "Los reportes necesitan la pestaña de la organización y la de Plataforma.");
  assert.equal(typeof ctx.env?.whatsapp?.begin, "function", "Los reportes necesitan el control de WhatsApp del entorno.");
  assert.equal(typeof ctx.env?.command, "function", "Los reportes necesitan las órdenes del preparador.");
  assert.ok(ctx.width in reportesPhones, "Los reportes corren a 1440 o a 390.");
  assert.ok([ctx.record, ctx.login, ctx.signOut].every((value) => typeof value === "function")
    && [ctx.owner, ctx.organization, ctx.operator].every((value) => typeof value === "string" && value.length > 0),
    "Los reportes siguen al recorrido: necesitan sus sesiones, la Dueña, su organización y el operador.");
  const steps = reportesSteps(ctx);
  for (const { id } of reportesDefinitions) {
    try {
      await ctx.record(id, ctx.width, steps.capture, steps[id.slice("REP-".length)],
        (error) => `Ruta ${new URL(ctx.page.url()).pathname}; ${error.name}. Los teléfonos, los códigos y los enlaces se omiten.`);
    } catch (error) {
      await signOutOwnerFromHome(ctx).catch(() => {});
      throw error;
    }
  }
  await signOutOwnerFromHome(ctx);
}
