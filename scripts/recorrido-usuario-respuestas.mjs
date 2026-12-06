import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { inflateRawSync } from "node:zlib";
import { assistantApi } from "./assistant-real-ui.mjs";
import {
  act, addFields, addOptions, apiResponse, applyImport, createCatalog, enableModule, formsModuleName, openCatalog, openCatalogs, pick,
  reviewCounts, reviewImport, saveCatalog, sessionOf, setOptionFields, startCatalog, tsv,
} from "./recorrido-usuario-forms.mjs";
import {
  answerForm, choiceIds, conversationOf, createForm, customerChatsApi, deliverForm, draftForm, formDetail, formsApi, formsRoute, offeredIds,
  openChat, openForms, publishForm, questionsByLabel, savedForm, sendFormFromChat, signOutOwner, takeChat,
} from "./recorrido-usuario-formularios.mjs";

// Respuestas en el recorrido de usuario (E15, verificación): `revisar-las-respuestas`, `del-catalogo-a-la-planilla` y
// `del-campo-a-la-planilla`, los recorridos del lienzo (docs/design/recorridos), más un cliente con su nombre y «Abrir
// conversación», y un enlace abierto en otra pestaña sin los filtros privados. Arma lo suyo sin depender de la E14: su catálogo
// «Proveedores de repuestos», su formulario «Pedido de repuesto» (REP), su número del control y su cliente, que escribe con
// «Marta Gil» en el perfil (la orden `contactInbound` del entorno, firmada como Meta). Las respuestas vuelven por el canal de
// prueba (`orgDeliver` y `orgFormReply`), sin Meta. El `.xlsx` se baja y se lee acá (el paquete, la hoja y sus celdas); abrirlo
// en Excel de escritorio va a mano. Las piezas de pantalla las usa también el E2E real de la etapa (test-e2e-real-respuestas.mjs).

const definition = (id, title, expected, extra = {}) => ({ id: `RES-${id}`, title: `Respuestas · ${title}`, expected, ...extra });
export const respuestasDefinitions = [
  definition("01", "Revisar las respuestas", "Plataforma prende Formularios y WhatsApp y el control conecta un número sin Meta. La Dueña arma «Proveedores de repuestos» y «Pedido de repuesto» (REP), lo publica, y un cliente con «Marta Gil» en su perfil responde dos: REP-000001, sin observaciones, y REP-000002. En «Formularios», «Respuestas» dice 2 y abre la planilla; «Filtros» › «Fallas» › «Ruido» deja solo REP-000001, con su chip. En la compu, su celda de «Observaciones» dice «Sin respuesta»; su vista rápida (en el teléfono, la pantalla completa) deja vacío el control de «Observaciones» y muestra «Actividad» y «1 de 1»; «Exportar a Excel» baja un .xlsx con esa sola respuesta y sus dos fallas en una celda, y «Tablero» muestra cuántas llegaron por día y el reparto de «Fallas».", { controlled: true }),
  definition("02", "Del catálogo a la planilla", "En la compu, «Importar» pega tres proveedores desde Excel, los revisa y los aplica (en el teléfono, se cargan con «Agregar opción»). Sin volver a publicar, el formulario que se manda ofrece las 4 opciones y la respuesta con «Aceros Rosario» llega como REP-000003: la planilla la muestra en «Proveedor» y el Excel también.", { controlled: true }),
  definition("03", "Del campo a la planilla", "El catálogo suma el campo «CUIT» y se carga el de dos proveedores. REP-000004, con «Aceros Rosario», guarda su CUIT: la planilla suma «Proveedor · CUIT», con «—» en las respuestas de antes; ordenada por esa columna, REP-000004 va primera; la respuesta muestra el dato y el Excel lleva la columna.", { controlled: true }),
  definition("04", "Un cliente con su nombre", "En la planilla, «Cargó» dice «Marta Gil» y «Es cliente», «Sí». La respuesta dice «La respondió Marta Gil por WhatsApp el …» y «Abrir conversación» abre su chat de Clientes, sin mandarle nada.", { controlled: true }),
  definition("05", "Un enlace en otra pestaña", "Con «Fallas: Ruido» y ordenada por «Cantidad», REP-000004 a pantalla completa dice «1 de 2». Su enlace, abierto en otra pestaña, no lleva los filtros privados: dice «1 de 4», y «Volver a las respuestas» muestra la planilla sin el chip y con el mismo orden.", { controlled: true }),
];

// Lo que el recorrido no puede hacer: abrir el archivo en Excel de escritorio.
export const respuestasManualChecks = [
  "Excel de escritorio: abrir el .xlsx que baja «Exportar a Excel» y confirmar que abre sin pedir reparación, con «Proveedor · CUIT» y las fallas separadas por «; » en una celda. El recorrido y el E2E solo leen el paquete.",
];

/** Los clientes que escriben: uno por ancho del recorrido y otro para el E2E, de la fixture y sin usar en otros pasos. */
export const respuestasPhones = { e2e: "+5491134567850", 1440: "+5491134567851", 390: "+5491134567852" };
/** El nombre del perfil de WhatsApp del cliente: la planilla lo muestra en «Cargó». */
export const customerProfileName = "Marta Gil";
export const providersCatalogName = "Proveedores de repuestos";
/** Los proveedores: el primero entra al crear el catálogo; los otros tres, en «del catálogo a la planilla». */
export const partsProviders = [
  { text: "Abrasivos del Sur", code: "PRV-0001", detail: "Lijas y discos", cuit: "30-71234567-1" },
  { text: "Aceros Rosario", code: "PRV-0002", detail: "Perfiles y chapas", cuit: "30-70988123-4" },
  { text: "Aislantes Norte", code: "PRV-0003", detail: "Lana de vidrio" },
  { text: "Bulonera Central", code: "PRV-0004", detail: "Bulones y tuercas" },
];
export const faultOptions = ["Pérdida de agua", "Ruido", "No enciende"];

/** «Pedido de repuesto»: un catálogo de una opción, «elegir varias», un número y unas observaciones que pueden quedar vacías. */
export const partsForm = Object.freeze({
  name: "Pedido de repuesto", submitLabel: "Enviar pedido", prefix: "REP", audience: "Both",
  questions: Object.freeze([
    { label: "Repuesto", type: "ShortText", required: true, maxLength: "80" },
    { label: "Proveedor", type: "Catalog", catalog: providersCatalogName, required: true },
    { label: "Fallas", type: "MultiChoice", options: faultOptions, min: "1", max: "3" },
    { label: "Cantidad", type: "Number", decimals: "0", required: true },
    { label: "Observaciones", type: "LongText" },
  ]),
});

/** Las cuatro respuestas, en el orden en que llegan: la primera sin observaciones, las dos últimas después de los cambios del catálogo. */
export const partsAnswers = Object.freeze([
  { number: "REP-000001", part: "Bomba de agua", provider: "Abrasivos del Sur", faults: ["Ruido", "Pérdida de agua"], quantity: "2" },
  { number: "REP-000002", part: "Motor de arranque", provider: "Abrasivos del Sur", faults: ["No enciende"], quantity: "1", notes: "Urgente: el cliente espera el repuesto." },
  { number: "REP-000003", part: "Termostato", provider: "Aceros Rosario", faults: ["Pérdida de agua"], quantity: "3" },
  { number: "REP-000004", part: "Correa", provider: "Aceros Rosario", faults: ["Ruido"], quantity: "4" },
]);

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
const visibleFirst = (locator) => locator.filter({ visible: true }).first();

/**
 * Una pregunta sin respuesta en la vista rápida o la pantalla completa: su control de solo lectura, con el rótulo arriba y el
 * recuadro vacío (spec de la E15, «Cómo se lee una respuesta»; RecordValues.tsx). «Sin respuesta» es solo de la celda de la planilla.
 */
export async function expectEmptyAnswer(scope, label) {
  const field = visibleFirst(scope.getByRole("group", { name: label, exact: true }));
  await field.waitFor();
  const value = (await field.locator('[data-slot="read-only-field"]').innerText()).trim();
  assert.equal(value, "", `«${label}» sin respuesta deja su control vacío, y dice «${value}».`);
}
export const recordsRoute = (formId) => `${formsRoute}/${formId}/respuestas`;
const recordsApi = (formId) => `${formsApi}/${formId}/records`;

// ── El .xlsx ────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Las partes de un ZIP por su nombre, leídas del directorio central (los tamaños de la cabecera local pueden venir en 0). */
export function unzip(bytes) {
  const buffer = Buffer.from(bytes);
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(end >= 0 && end + 22 <= buffer.length, "El archivo es un ZIP.");
  const count = buffer.readUInt16LE(end + 10);
  let offset = buffer.readUInt32LE(end + 16);
  const parts = new Map();
  for (let index = 0; index < count; index++) {
    assert.equal(buffer.readUInt32LE(offset), 0x02014b50, "El directorio central del ZIP está entero.");
    const method = buffer.readUInt16LE(offset + 10);
    const compressed = buffer.readUInt32LE(offset + 20);
    const size = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const local = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString("utf8", offset + 46, offset + 46 + nameLength);
    assert.equal(buffer.readUInt32LE(local), 0x04034b50, `«${name}» tiene su cabecera local.`);
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    const data = buffer.subarray(start, start + compressed);
    assert.ok(method === 0 || method === 8, `«${name}» va guardado o comprimido con deflate.`);
    const content = method === 0 ? Buffer.from(data) : inflateRawSync(data);
    assert.equal(content.length, size, `«${name}» tiene el tamaño que dice el ZIP.`);
    parts.set(name, content);
    offset += 46 + nameLength + buffer.readUInt16LE(offset + 30) + buffer.readUInt16LE(offset + 32);
  }
  return parts;
}

const decodeXml = (text) => text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/giu, (_, hex, decimal, named) =>
  hex ? String.fromCodePoint(Number.parseInt(hex, 16)) : decimal ? String.fromCodePoint(Number(decimal))
    : { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'" }[named.toLowerCase()]);
const attributes = (tag) => Object.fromEntries([...tag.matchAll(/([\w:]+)="([^"]*)"/gu)].map(([, key, value]) => [key, decodeXml(value)]));
// Los elementos del libro, de la hoja y de los textos van con prefijo o sin él: ClosedXML (el back) escribe `<x:sheet>`,
// `<x:row>`, `<x:c>`, `<x:si>`, `<x:t>`; Excel, sin prefijo. Por eso cada patrón acepta `(?:\w+:)?` delante del nombre.
/** El texto de los `<t>` de un fragmento (un `<si>` con varias corridas o un `<is>`). */
const runsText = (xml) => [...xml.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/gu)].map(([, text]) => decodeXml(text)).join("");
const columnIndex = (reference) => [...reference.replace(/\d+$/u, "")].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0) - 1;
const partText = (parts, name) => {
  const part = parts.get(name);
  assert.ok(part, `El paquete tiene «${name}».`);
  return part.toString("utf8");
};
/** La ruta dentro del paquete de un destino de relación, relativo a la carpeta de la parte o absoluto. */
const resolvePart = (folder, target) => target.startsWith("/") ? target.slice(1)
  : [...folder.split("/").filter(Boolean), ...target.split("/")].reduce((path, piece) => piece === ".." ? path.slice(0, -1) : piece === "." ? path : [...path, piece], []).join("/");

/**
 * Lo que un .xlsx le daría a Excel antes de abrirlo: cada parte que declaran los tipos de contenido y cada relación interna del
 * paquete y del libro existen. Devuelve los problemas, vacío si no hay.
 */
export function xlsxProblems(parts) {
  const problems = [];
  if (!parts.has("[Content_Types].xml")) return ["Falta [Content_Types].xml."];
  for (const [, tag] of partText(parts, "[Content_Types].xml").matchAll(/<Override\b([^>]*)\/?>/gu)) {
    const { PartName } = attributes(tag);
    if (!parts.has(PartName.replace(/^\//u, ""))) problems.push(`Falta ${PartName}, que declara [Content_Types].xml.`);
  }
  for (const [rels, folder] of [["_rels/.rels", ""], ["xl/_rels/workbook.xml.rels", "xl"]]) {
    if (!parts.has(rels)) { problems.push(`Falta ${rels}.`); continue; }
    for (const [, tag] of partText(parts, rels).matchAll(/<Relationship\b([^>]*)\/?>/gu)) {
      const { Target, TargetMode } = attributes(tag);
      if (TargetMode !== "External" && !parts.has(resolvePart(folder, Target))) problems.push(`Falta ${Target}, que nombra ${rels}.`);
    }
  }
  return problems;
}

/** La primera hoja de un .xlsx: su nombre y sus filas como texto (las celdas que faltan, vacías), sin problemas en el paquete. */
export function readXlsx(bytes) {
  const parts = unzip(bytes);
  const problems = xlsxProblems(parts);
  assert.deepEqual(problems, [], "El paquete del .xlsx está entero.");
  const [, sheetTag] = partText(parts, "xl/workbook.xml").match(/<(?:\w+:)?sheet\b([^>]*)\/?>/u) ?? [];
  assert.ok(sheetTag, "El libro tiene una hoja.");
  const sheet = attributes(sheetTag);
  const relation = [...partText(parts, "xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b([^>]*)\/?>/gu)]
    .map(([, tag]) => attributes(tag)).find((item) => item.Id === sheet["r:id"]);
  assert.ok(relation, "La hoja tiene su relación en el libro.");
  const shared = parts.has("xl/sharedStrings.xml")
    ? [...partText(parts, "xl/sharedStrings.xml").matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>|<(?:\w+:)?si\/>/gu)].map(([, body]) => runsText(body ?? "")) : [];
  const rows = [];
  const sheetXml = partText(parts, resolvePart("xl", relation.Target));
  for (const [, rowTag, rowBody = ""] of sheetXml.matchAll(/<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/gu)) {
    const row = [];
    for (const [, cellTag, cellBody = ""] of rowBody.matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/gu)) {
      const { r, t } = attributes(cellTag);
      const raw = cellBody.match(/<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/u)?.[1];
      const text = t === "s" ? shared[Number(raw)] ?? "" : t === "inlineStr" ? runsText(cellBody) : raw === undefined ? "" : decodeXml(raw);
      row[r ? columnIndex(r) : row.length] = text;
    }
    const index = attributes(rowTag).r ? Number(attributes(rowTag).r) - 1 : rows.length;
    rows[index] = Array.from(row, (cell) => cell ?? "");
  }
  return { name: sheet.name, rows: Array.from(rows, (row) => row ?? []) };
}

/** Las filas de la hoja por su N°, cada una por el encabezado de su columna. */
export function sheetRecords({ rows }) {
  const [headers = [], ...data] = rows;
  return Object.fromEntries(data.filter((row) => row[0]).map((row) => [row[0], Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""]))]));
}

// ── La planilla ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Corre `action` y espera la búsqueda de la planilla que cumple `matches` con lo que pidió; devuelve el pedido y la página. */
export async function searchAfter(page, formId, action, matches = () => true) {
  const path = `${recordsApi(formId)}/search`;
  const [response] = await Promise.all([
    page.waitForResponse((reply) => apiResponse("POST", path)(reply) && matches(reply.request().postDataJSON() ?? {}), { timeout: 30_000 }),
    action(),
  ]);
  assert.equal(response.status(), 200, `La búsqueda de la planilla respondió ${response.status()}.`);
  return { request: response.request().postDataJSON() ?? {}, body: await response.json() };
}

/** La planilla por su dirección (o por `enter`, un clic que lleva a ella): sus columnas y la primera búsqueda. */
export async function openRecords(page, base, form, { enter } = {}) {
  const [columns, search] = await Promise.all([
    page.waitForResponse(apiResponse("GET", `${recordsApi(form.id)}/columns`)),
    searchAfter(page, form.id, async () => {}),
    enter ? enter() : page.goto(new URL(recordsRoute(form.id), base).href),
  ]);
  assert.equal(columns.status(), 200, `Las columnas respondieron ${columns.status()}.`);
  await page.waitForURL((url) => url.pathname === recordsRoute(form.id));
  return { columns: await columns.json(), search };
}

/** Las filas de una búsqueda por su número. */
export const rowsByNumber = (body) => Object.fromEntries(body.items.map((row) => [row.displayNumber, row]));

/** Lo elegido en una pregunta de una fila: las etiquetas o, con `fieldKey`, el dato sellado de la opción (`null` si no lo tiene). */
export function chosen(row, fieldId, fieldKey) {
  const value = row?.values?.[fieldId];
  if (!fieldKey) return value?.kind === "choices" ? value.choices.map((choice) => choice.label) : null;
  return value?.kind === "choices" ? value.choices[0]?.fields?.find((field) => field.key === fieldKey)?.value ?? null : null;
}

/** La planilla de la compu como se ve: los encabezados (sin la flecha del orden) y, por N°, el texto de cada celda. */
export async function sheetCells(page) {
  const table = visibleFirst(page.getByRole("main").locator("table"));
  await table.waitFor();
  const { headers, rows } = await table.evaluate((element) => {
    const text = (node) => node.innerText.replace(/[↑↓↕]/gu, "").replace(/\s+/gu, " ").trim();
    return { headers: [...element.querySelectorAll("thead th")].map(text), rows: [...element.querySelectorAll("tbody tr")].map((row) => [...row.children].map(text)) };
  });
  return Object.fromEntries(rows.filter((row) => /^[A-Z]{2,4}-\d{6}$/u.test(row[0] ?? "")).map((row) => [row[0], Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""]))]));
}

/** Los números de las filas a la vista, en orden: la tabla en la compu y las tarjetas en el teléfono. */
export async function visibleNumbers(page, phone) {
  if (!phone) return Object.keys(await sheetCells(page));
  const text = await page.getByRole("main").innerText();
  return [...new Set(text.match(/\b[A-Z]{2,4}-\d{6}\b/gu) ?? [])];
}

/** Espera que la planilla muestre esas filas, en ese orden (la búsqueda ya respondió; falta que se dibuje). */
export async function expectRows(page, numbers, { phone = false, timeout = 10_000 } = {}) {
  let shown = [];
  for (const deadline = Date.now() + timeout; Date.now() < deadline; await page.waitForTimeout(150)) {
    shown = await visibleNumbers(page, phone).catch(() => []);
    if (JSON.stringify(shown) === JSON.stringify(numbers)) return;
  }
  assert.deepEqual(shown, numbers, "La planilla muestra lo que respondió la búsqueda.");
}

/**
 * «Filtros» › una pregunta › una opción: en la compu, el menú con una pestaña por filtro, que se cierra con Esc; en el teléfono,
 * la pantalla «Filtros», que se cierra con «Listo». Devuelve la búsqueda con la condición.
 */
export async function filterBy(page, form, question, option, { phone = false } = {}) {
  await visibleFirst(page.getByRole("button", phone ? { name: "Filtros de respuestas", exact: true } : { name: /^Filtros/u })).click();
  const dialog = page.getByRole("dialog", { name: "Filtros", exact: true });
  await dialog.waitFor();
  if (!phone) await dialog.getByRole("tab", { name: question.label, exact: true }).click();
  const search = await searchAfter(page, form.id, () => pick(page, dialog, question.label, option),
    (request) => request.filters?.conditions?.some((condition) => condition.fieldId === question.fieldId));
  if (phone) await dialog.getByRole("button", { name: "Listo", exact: true }).click();
  else for (let tries = 0; tries < 3 && await dialog.isVisible(); tries++) await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await visibleFirst(page.getByText(`${question.label}: ${option}`, { exact: true })).waitFor();
  return search;
}

/**
 * Ordena por una columna: en la compu, con el encabezado; en el teléfono, con «Ordenar por» › «Columna» y «Listo». El primer
 * toque ordena en el sentido útil (264). Devuelve la búsqueda con ese orden.
 */
export async function sortBy(page, form, header, fieldId, { phone = false } = {}) {
  const sorted = (request) => request.sortFieldId === fieldId;
  if (!phone) return searchAfter(page, form.id, () => page.locator("thead").getByRole("button", { name: header, exact: true }).click(), sorted);
  await visibleFirst(page.locator('[data-slot="sort-by"]')).click();
  const dialog = page.getByRole("dialog", { name: "Ordenar por", exact: true });
  await dialog.waitFor();
  const search = await searchAfter(page, form.id, () => pick(page, dialog, "Columna", header), sorted);
  await dialog.getByRole("button", { name: "Listo", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
  return search;
}

/** Una respuesta a pantalla completa, ya cargada: su número, la versión y «N de M». Devuelve el texto de la posición. */
async function fullRecord(page, number) {
  await page.waitForURL((url) => /\/respuestas\/[^/]+\/completa$/u.test(url.pathname));
  await visibleFirst(page.getByRole("heading", { name: number, exact: true })).waitFor();
  const position = visibleFirst(page.getByText(/^\d+ de \d+$/u));
  await position.waitFor();
  return position.innerText();
}

/**
 * Abre una respuesta desde la planilla. En la compu, el N° abre la vista rápida («Respuesta REP-…»); con `full`, su «Abrir en
 * pantalla completa». En el teléfono, la tarjeta lleva directo a la pantalla completa. Devuelve dónde quedó y la posición.
 */
export async function openRecord(page, number, { phone = false, full = false } = {}) {
  if (phone) {
    await visibleFirst(page.getByRole("link").filter({ hasText: number })).click();
    return { scope: page, position: await fullRecord(page, number) };
  }
  await page.locator("table").getByRole("link", { name: number, exact: true }).click();
  const panel = page.getByRole("dialog", { name: `Respuesta ${number}`, exact: true });
  await panel.waitFor();
  const position = visibleFirst(panel.getByText(/^\d+ de \d+$/u));
  await position.waitFor();
  if (!full) return { scope: panel, position: await position.innerText() };
  await panel.getByRole("link", { name: "Abrir en pantalla completa", exact: true }).click();
  return { scope: page, position: await fullRecord(page, number) };
}

/**
 * «Limpiar todo»: la planilla vuelve a la búsqueda sin filtros. Si esa búsqueda sigue fresca (la del principio, hace menos de
 * 30 s), sale de la caché sin pedir otra, así que se esperan las filas y que no quede ningún chip, no un pedido.
 */
export async function clearFilters(page, numbers, { phone = false, chips = [] } = {}) {
  await visibleFirst(page.getByRole("button", { name: "Limpiar todo", exact: true })).click();
  await expectRows(page, numbers, { phone });
  for (const chip of chips)
    assert.equal(await page.getByText(chip, { exact: true }).filter({ visible: true }).count(), 0, `Sin el chip «${chip}».`);
}

/**
 * «Volver a las respuestas» de la pantalla completa (la flecha de la barra en el teléfono). En la misma pestaña, la planilla
 * vuelve con lo que ya tenía y no busca otra vez mientras sus datos siguen frescos: se espera su dirección. Con `search`
 * (otra pestaña, que no la tenía), espera y devuelve la búsqueda.
 */
export async function backToRecords(page, form, { search = false } = {}) {
  const back = () => visibleFirst(page.getByRole("link", { name: "Volver a las respuestas", exact: true })
    .or(page.getByRole("button", { name: "Volver a las respuestas", exact: true }))).click();
  if (search) return searchAfter(page, form.id, back);
  await back();
  await page.waitForURL((url) => url.pathname === recordsRoute(form.id));
  return undefined;
}

/**
 * «Exportar a Excel» (en el teléfono, en el ⋮ de la banda): el diálogo dice cuántas y con qué filtros, exporta, baja el
 * archivo y avisa «Se descargó …». Devuelve el pedido, el nombre y la hoja leída.
 */
export async function exportToExcel(page, form, { phone = false, count, filters = [] } = {}) {
  if (phone) {
    await visibleFirst(page.getByRole("button", { name: `Acciones de ${form.name}`, exact: true })).click();
    await page.getByRole("menuitem", { name: "Exportar a Excel", exact: true }).click();
  } else await visibleFirst(page.getByRole("button", { name: "Exportar a Excel", exact: true })).click();
  const dialog = page.getByRole("dialog", { name: "Exportar respuestas a Excel", exact: true });
  await dialog.waitFor();
  if (count !== undefined) await dialog.getByText(String(count), { exact: true }).first().waitFor();
  for (const filter of filters) await dialog.getByText(filter, { exact: true }).first().waitFor();
  if (filters.length === 0) await dialog.getByText("Ninguno", { exact: true }).first().waitFor();
  const [download, response] = await Promise.all([
    page.waitForEvent("download", { timeout: 60_000 }),
    page.waitForResponse(apiResponse("POST", `${recordsApi(form.id)}/export`), { timeout: 60_000 }),
    dialog.getByRole("button", { name: "Exportar a Excel", exact: true }).click(),
  ]);
  assert.equal(response.status(), 200, `Exportar respondió ${response.status()}.`);
  const name = download.suggestedFilename();
  assert.match(name, new RegExp(`^${escapeRegExp(form.name)}-\\d{4}-\\d{2}-\\d{2}\\.xlsx$`, "u"), "El archivo es <formulario>-<aaaa-mm-dd>.xlsx.");
  await dialog.waitFor({ state: "hidden" });
  await visibleFirst(page.getByText(`Se descargó «${name}».`, { exact: true })).waitFor();
  const sheet = readXlsx(await readFile(await download.path()));
  assert.equal(sheet.name, "Respuestas", "La hoja se llama «Respuestas».");
  return { request: response.request().postDataJSON() ?? {}, name, sheet, records: sheetRecords(sheet) };
}

/** La pestaña «Tablero»: el pedido del tablero y sus tarjetas a la vista. Devuelve lo que respondió. */
export async function openDashboard(page, form) {
  const tab = visibleFirst(page.getByRole("tab", { name: /^Tablero/u }).or(page.getByRole("link", { name: /^Tablero/u })));
  const response = await act(page, apiResponse("POST", `${recordsApi(form.id)}/dashboard`), () => tab.click(), { status: 200 });
  await visibleFirst(page.getByRole("region", { name: /^Cuántas llegaron, por /u })).waitFor();
  return response.json();
}

// ── El recorrido ────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Los cinco pasos, con la pestaña de la organización (`page`), la de Plataforma (`platformPage`), el ancho, el entorno con su
 * control de WhatsApp (`env`), la base, la Dueña, su organización y el operador; `login` si la Dueña puede estar afuera (el E2E
 * entra antes y no lo pasa). `scenario` y `customer` cambian el número y el cliente (el E2E usa los suyos). Lo que arma un paso
 * lo usa el siguiente.
 */
export function respuestasSteps(ctx, { scenario = `walkthrough-e15-${ctx.width}`, customer = respuestasPhones[ctx.width] } = {}) {
  const { page, platformPage, width, env, base, organization } = ctx;
  const phone = width < 768;
  let org; let catalog; let form; let conversationId; let flows = 0; let answered = 0;

  // La Dueña adentro, en Inicio de la organización: si salió (un paso anterior falló), vuelve a entrar. Siempre se espera la
  // pantalla privada: la API se pide con la sesión que la pestaña recupera al cargar (sin esperarla, /api/me daba 401).
  const entered = async () => {
    await page.goto(new URL("/org", base).href);
    const loginBox = page.getByRole("textbox", { name: "Correo electrónico", exact: true }).or(page.getByRole("link", { name: "Ingresá", exact: true }));
    const inside = page.getByRole("button", { name: new RegExp(`, ${escapeRegExp(organization)}$`, "u") }).or(page.getByRole("navigation", { name: "Secciones", exact: true }));
    await loginBox.or(inside).filter({ visible: true }).first().waitFor({ timeout: 30_000 });
    if (!await loginBox.filter({ visible: true }).count()) return;
    assert.equal(typeof ctx.login, "function", "La Dueña quedó afuera de la organización y este recorrido no sabe volver a entrar.");
    await ctx.login(ctx.owner, "business", page);
  };
  const ready = () => {
    assert.ok(form && conversationId && org, "Este paso sigue a «Revisar las respuestas», que arma el formulario y el chat con el cliente.");
    return form;
  };
  const withCuit = () => {
    assert.equal(answered, partsAnswers.length, "Este paso sigue a «Del campo a la planilla», que deja las cuatro respuestas.");
    return ready();
  };
  /** Las respuestas de `partsAnswers` por sus preguntas, con el id que ofreció WhatsApp para el proveedor. */
  const answersOf = (questions, flow, answer) => ({
    [questions.Repuesto.fieldId]: answer.part,
    [questions.Proveedor.fieldId]: offeredIds(flow, questions.Proveedor.fieldId, [answer.provider])[0],
    [questions.Fallas.fieldId]: choiceIds(questions.Fallas, answer.faults),
    [questions.Cantidad.fieldId]: answer.quantity,
    ...(answer.notes ? { [questions.Observaciones.fieldId]: answer.notes } : {}),
  });
  /** Manda el formulario desde el chat, el cliente lo responde y vuelve guardado con su número. */
  const sendAndAnswer = async ({ optionsText } = {}) => {
    const answer = partsAnswers[answered];
    await openChat(page, base, conversationId);
    await sendFormFromChat(page, conversationId, partsForm.name, { phone, optionsText });
    const flow = await deliverForm(org, ++flows);
    const questions = questionsByLabel(await formDetail(page, form.id));
    await answerForm(org, answersOf(questions, flow, answer));
    const saved = await savedForm(page, conversationId, answer.number);
    answered += 1;
    return { saved, questions };
  };
  const questionsOf = async () => questionsByLabel(await formDetail(page, form.id));

  // Plataforma prende los módulos, el control conecta el número del escenario y el cliente escribe con su nombre en el perfil.
  const prepared = async () => {
    const { tenantId } = await sessionOf(page);
    await enableModule(platformPage, base, tenantId, formsModuleName, `Recorrido de Respuestas a ${width}.`, ctx.operator);
    await enableModule(platformPage, base, tenantId, "WhatsApp", `Recorrido de Respuestas a ${width}: el número de prueba.`, ctx.operator);
    org = await env.whatsapp.begin(scenario, customer);
    assert.equal(typeof (await org("orgNumber", { tenantId })).numberId, "string", "El control conectó el número.");
    const wrote = await env.command("forms", { kind: "contactInbound", scenario, phone: customer, text: "Hola, necesito un repuesto.", profileName: customerProfileName });
    assert.equal(wrote.status, 200, `El webhook respondió ${wrote.status}.`);
    const turn = await org("orgProcess");
    if (turn.buttons?.some((button) => button.id === "bot.link")) {
      assert.equal((await org("orgInbound", { reply: { type: "button", id: "bot.link" } })).status, 200, "El botón entró al webhook.");
      await org("orgProcess");
    }
    await org("orgDeliver");
  };

  return {
    "01": async () => {
      await entered();
      await prepared();
      const catalogs = await openCatalogs(page, base);
      assert.ok(!catalogs.items?.some((item) => item.name === providersCatalogName), "El catálogo del recorrido es nuevo.");
      await startCatalog(page, { name: providersCatalogName, description: "A quiénes se les piden los repuestos." });
      await addOptions(page, partsProviders.slice(0, 1).map(({ text, code, detail }) => ({ text, code, detail })), { phone });
      catalog = await createCatalog(page);
      await draftForm(page, base, partsForm, { phone });
      form = await createForm(page);
      await publishForm(page, form, 1);
      conversationId = (await conversationOf(page, customer)).id;
      await openChat(page, base, conversationId);
      await takeChat(page, conversationId, { phone });
      const { forms } = await openChat(page, base, conversationId);
      assert.equal(forms.available, true, "Tomado y sin envíos pendientes, se le puede mandar un formulario.");
      const { saved } = await sendAndAnswer();
      assert.equal(saved.byLabel.Observaciones?.value ?? null, null, "Las observaciones quedaron sin respuesta.");
      await sendAndAnswer();

      // `revisar-las-respuestas`: de «Formularios» a la planilla por la cantidad de respuestas.
      const list = await openForms(page, base);
      const listed = list.items.find((item) => item.id === form.id);
      assert.equal(listed?.recordCount, 2, "«Formularios» cuenta las dos respuestas.");
      assert.equal(listed.lastRecord?.displayNumber, "REP-000002", "La última respuesta es REP-000002.");
      const count = visibleFirst(page.locator(`a[href$="${recordsRoute(form.id)}"]`));
      assert.equal((await count.innerText()).trim(), "2", "«Respuestas» dice 2.");
      const { columns, search } = await openRecords(page, base, form, { enter: () => count.click() });
      assert.deepEqual(search.body.items.map((row) => row.displayNumber), ["REP-000002", "REP-000001"], "Sin orden elegido, la más reciente primero.");
      await expectRows(page, ["REP-000002", "REP-000001"], { phone });
      const labels = columns.columns.map((column) => column.label);
      for (const label of ["Repuesto", "Proveedor", "Fallas", "Cantidad", "Observaciones"]) assert.ok(labels.includes(label), `La planilla tiene «${label}».`);
      const questions = await questionsOf();
      if (!phone) {
        const cells = await sheetCells(page);
        assert.equal(cells["REP-000001"].Observaciones, "Sin respuesta", "La opcional vacía dice «Sin respuesta».");
        assert.deepEqual(cells["REP-000001"].Fallas.split(", ").sort(), ["Pérdida de agua", "Ruido"], "«Elegir varias» lleva las dos fallas en una celda.");
        assert.equal(cells["REP-000002"].Cantidad, "1");
      }
      const filtered = await filterBy(page, form, questions.Fallas, "Ruido", { phone });
      assert.deepEqual(filtered.body.items.map((row) => row.displayNumber), ["REP-000001"], "Con «Fallas: Ruido», solo REP-000001.");
      await expectRows(page, ["REP-000001"], { phone });

      // La vista rápida (en el teléfono, la pantalla completa): la opcional vacía, «Actividad» y la posición con el filtro.
      const opened = await openRecord(page, "REP-000001", { phone });
      assert.equal(opened.position, "1 de 1", "Con el filtro, es la única.");
      await expectEmptyAnswer(opened.scope, "Observaciones");
      await visibleFirst(opened.scope.getByText("Abrasivos del Sur", { exact: true })).waitFor();
      // La vista rápida separa «Respuesta» y «Actividad» en pestañas; la pantalla completa del teléfono las muestra una abajo de la otra.
      if (!phone) await opened.scope.getByRole("tab", { name: "Actividad", exact: true }).click();
      await visibleFirst(opened.scope.getByText("La respondió", { exact: true })).waitFor();
      if (!phone) await opened.scope.getByRole("tab", { name: "Respuesta", exact: true }).click();
      if (phone) await backToRecords(page, form);
      else {
        await opened.scope.getByRole("link", { name: "Abrir en pantalla completa", exact: true }).click();
        assert.equal(await fullRecord(page, "REP-000001"), "1 de 1", "La pantalla completa sigue con el filtro de la planilla.");
        await backToRecords(page, form);
      }
      await visibleFirst(page.getByText("Fallas: Ruido", { exact: true })).waitFor();

      // «Exportar a Excel» con el filtro: el archivo tiene esa sola respuesta.
      const excel = await exportToExcel(page, form, { phone, count: 1, filters: ["Fallas: Ruido"] });
      assert.ok(excel.request.filters?.conditions?.some((condition) => condition.fieldId === questions.Fallas.fieldId), "El Excel sale con el filtro.");
      assert.deepEqual(Object.keys(excel.records), ["REP-000001"], "El Excel tiene la respuesta filtrada.");
      const row = excel.records["REP-000001"];
      for (const header of ["N°", "Recibida", "Cargó", "Canal", "Repuesto", "Proveedor", "Fallas", "Cantidad", "Observaciones"])
        assert.ok(header in row, `El Excel tiene la columna «${header}».`);
      assert.equal(row.Cargó, customerProfileName);
      assert.equal(row["Es cliente"], "Sí", "Con una fila de un cliente, el Excel suma «Es cliente» (206).");
      assert.equal(row.Repuesto, "Bomba de agua");
      assert.equal(row.Proveedor, "Abrasivos del Sur");
      assert.deepEqual(row.Fallas.split("; ").sort(), ["Pérdida de agua", "Ruido"], "Las dos fallas en una celda, separadas por «; ».");
      assert.equal(Number(row.Cantidad), 2);
      assert.equal(row.Observaciones, "", "La opcional vacía queda vacía en el Excel.");

      // «Tablero», sin filtros: cuántas llegaron y el reparto de «Fallas».
      await clearFilters(page, ["REP-000002", "REP-000001"], { phone, chips: ["Fallas: Ruido"] });
      const board = await openDashboard(page, form);
      assert.equal(board.total, 2, "El tablero cuenta las dos.");
      const faults = board.choices.find((choice) => choice.fieldId === questions.Fallas.fieldId);
      assert.deepEqual(Object.fromEntries(faults.options.map((option) => [option.label, option.count])), { "Pérdida de agua": 1, Ruido: 1, "No enciende": 1 });
      assert.equal(Number(board.numbers.find((number) => number.fieldId === questions.Cantidad.fieldId)?.sum), 3, "La cantidad suma 3.");
      await visibleFirst(page.getByRole("region", { name: "Fallas", exact: true })).waitFor();
      return "«Pedido de repuesto» publicado y respondido dos veces por «Marta Gil»; «Respuestas: 2» abrió la planilla, «Fallas: Ruido» dejó REP-000001 con su chip y «Sin respuesta» en la celda de las observaciones, la respuesta dejó vacío su control y dijo «1 de 1», el Excel bajó con esa sola fila y «Ruido; Pérdida de agua» en una celda, y el tablero contó 2 con el reparto de «Fallas».";
    },
    "02": async () => {
      const current = ready();
      await entered();
      await openCatalog(page, base, catalog, partsProviders[0].text);
      const added = partsProviders.slice(1);
      if (phone) {
        await addOptions(page, added.map(({ text, code, detail }) => ({ text, code, detail })), { phone });
        await saveCatalog(page, catalog.id);
      } else {
        const { dialog, review } = await reviewImport(page, catalog, { paste: tsv(["Código", "Texto", "Detalle"], added.map(({ code, text, detail }) => [code, text, detail])) });
        assert.deepEqual(reviewCounts(review), { rowsRead: 3, unchanged: 0, errors: 0, added: 3, changed: 0, deactivated: 0 });
        await applyImport(page, catalog, dialog);
      }
      const { saved, questions } = await sendAndAnswer({ optionsText: `${partsProviders.length} opciones` });
      assert.equal(saved.byLabel.Proveedor?.catalogName, providersCatalogName, "La respuesta dice de qué catálogo salió.");
      const { search } = await openRecords(page, base, current);
      const rows = rowsByNumber(search.body);
      assert.deepEqual(chosen(rows["REP-000003"], questions.Proveedor.fieldId), ["Aceros Rosario"], "La planilla tiene el proveedor importado.");
      await expectRows(page, search.body.items.map((row) => row.displayNumber), { phone });
      if (phone) {
        const opened = await openRecord(page, "REP-000003", { phone });
        await visibleFirst(opened.scope.getByText("Aceros Rosario", { exact: true })).waitFor();
        await backToRecords(page, current);
      } else assert.equal((await sheetCells(page))["REP-000003"].Proveedor, "Aceros Rosario");
      const excel = await exportToExcel(page, current, { phone, count: 3 });
      assert.equal(excel.records["REP-000003"]?.Proveedor, "Aceros Rosario", "El Excel tiene el proveedor importado.");
      return `${phone ? "Tres proveedores cargados con «Agregar opción»" : "«Importar» pegó tres proveedores desde Excel («3 nuevas») y los aplicó"}; el formulario ofreció 4 opciones sin volver a publicar y REP-000003, con «Aceros Rosario», salió en la planilla y en el Excel.`;
    },
    "03": async () => {
      const current = ready();
      await entered();
      await openCatalog(page, base, catalog, partsProviders[0].text);
      await addFields(page, [{ name: "CUIT", length: "13" }], { phone });
      await saveCatalog(page, catalog.id);
      for (const provider of partsProviders.filter((item) => item.cuit)) await setOptionFields(page, provider.text, { CUIT: provider.cuit }, { phone });
      await saveCatalog(page, catalog.id);
      const { questions } = await sendAndAnswer();
      const { columns } = await openRecords(page, base, current);
      const cuitColumn = columns.columns.find((column) => column.catalogField?.key === "cuit");
      assert.equal(cuitColumn?.label, "Proveedor · CUIT", "La planilla suma la columna del dato sellado.");
      const sorted = await sortBy(page, current, "Proveedor · CUIT", questions.Proveedor.fieldId, { phone });
      assert.equal(sorted.request.sortCatalogFieldId, cuitColumn.catalogField.id, "Ordena por el dato sellado.");
      const order = sorted.body.items.map((row) => row.displayNumber);
      assert.equal(order[0], "REP-000004", "Con el CUIT primero y lo vacío al final.");
      const rows = rowsByNumber(sorted.body);
      assert.equal(chosen(rows["REP-000004"], questions.Proveedor.fieldId, "cuit"), "30-70988123-4");
      for (const number of ["REP-000001", "REP-000002", "REP-000003"]) assert.equal(chosen(rows[number], questions.Proveedor.fieldId, "cuit"), null, `${number} es de antes del campo.`);
      await expectRows(page, order, { phone });
      if (!phone) {
        const cells = await sheetCells(page);
        assert.equal(cells["REP-000004"]["Proveedor · CUIT"], "30-70988123-4");
        assert.equal(cells["REP-000003"]["Proveedor · CUIT"], "—", "La de antes del campo dice «—».");
      }
      const opened = await openRecord(page, "REP-000004", { phone, full: true });
      await visibleFirst(opened.scope.getByText("Proveedor · CUIT", { exact: true })).waitFor();
      await visibleFirst(opened.scope.getByText("30-70988123-4", { exact: true })).waitFor();
      await backToRecords(page, current);
      const excel = await exportToExcel(page, current, { phone, count: 4 });
      assert.equal(excel.records["REP-000004"]?.["Proveedor · CUIT"], "30-70988123-4", "El Excel lleva la columna del dato.");
      assert.ok(["", "—"].includes(excel.records["REP-000003"]?.["Proveedor · CUIT"]), "La de antes del campo no lleva CUIT.");
      return "«CUIT» se sumó al catálogo y se cargó en dos proveedores; REP-000004 lo guardó, la planilla sumó «Proveedor · CUIT» con «—» en las anteriores, ordenada por esa columna la puso primera, y la respuesta y el Excel muestran el dato.";
    },
    "04": async () => {
      const current = withCuit();
      await entered();
      const { search } = await openRecords(page, base, current);
      const row = rowsByNumber(search.body)["REP-000004"];
      await expectRows(page, search.body.items.map((item) => item.displayNumber), { phone });
      assert.deepEqual({ kind: row.respondent.kind, name: row.respondent.name }, { kind: "Contact", name: customerProfileName }, "La cargó el cliente, con su nombre.");
      if (!phone) {
        const cells = await sheetCells(page);
        assert.equal(cells["REP-000004"].Cargó, customerProfileName);
        assert.equal(cells["REP-000004"]["Es cliente"], "Sí");
      } else await visibleFirst(page.getByRole("main").getByText(customerProfileName, { exact: true })).waitFor();
      const messages = async () => {
        const read = await assistantApi(page, { route: `${customerChatsApi}/${conversationId}` });
        assert.equal(read.status, 200, `El chat respondió ${read.status}.`);
        return read.body.messages.items.filter((message) => message.direction === "Outbound").length;
      };
      const sent = await messages();
      const opened = await openRecord(page, "REP-000004", { phone, full: true });
      await visibleFirst(opened.scope.getByText(new RegExp(`^La respondió ${escapeRegExp(customerProfileName)} por WhatsApp el \\d{2}/\\d{2}/\\d{4}`, "u"))).waitFor();
      const chat = visibleFirst(page.getByRole("link", { name: "Abrir conversación", exact: true }));
      const href = new URL(await chat.getAttribute("href"), base);
      assert.equal(href.pathname, `/org/whatsapp/chats/${conversationId}`, "Lleva al chat de quien respondió.");
      assert.equal(href.searchParams.get("inbox"), "customers", "En Clientes.");
      await act(page, apiResponse("GET", `${customerChatsApi}/${conversationId}`), () => chat.click(), { status: 200 });
      await visibleFirst(page.getByRole("log", { name: /^Mensajes con /u })).waitFor();
      assert.equal(await messages(), sent, "Abrir la conversación no le manda nada.");
      return `«Cargó» dijo «${customerProfileName}» y «Es cliente», «Sí»; la respuesta dijo «La respondió ${customerProfileName} por WhatsApp el …» y «Abrir conversación» abrió su chat de Clientes sin mandarle nada.`;
    },
    "05": async () => {
      const current = withCuit();
      await entered();
      await openRecords(page, base, current);
      const questions = await questionsOf();
      await filterBy(page, current, questions.Fallas, "Ruido", { phone });
      const sorted = await sortBy(page, current, "Cantidad", questions.Cantidad.fieldId, { phone });
      assert.deepEqual(sorted.body.items.map((row) => row.displayNumber), ["REP-000004", "REP-000001"], "Con «Ruido», de mayor a menor cantidad.");
      await expectRows(page, ["REP-000004", "REP-000001"], { phone });
      const opened = await openRecord(page, "REP-000004", { phone, full: true });
      assert.equal(opened.position, "1 de 2", "Con los filtros de la planilla.");
      const link = page.url();
      assert.ok(!new URL(link).search.includes(questions.Fallas.fieldId), "El enlace no lleva los filtros privados.");
      const other = await page.context().newPage();
      try {
        const [navigation] = await Promise.all([
          other.waitForResponse((reply) => reply.request().method() === "POST" && /\/records\/[^/]+\/navigation$/u.test(new URL(reply.url()).pathname)),
          other.goto(link),
        ]);
        assert.equal(navigation.status(), 200, `La posición respondió ${navigation.status()}.`);
        const request = navigation.request().postDataJSON() ?? {};
        assert.ok(!request.filters?.conditions?.length, "En otra pestaña, sin los filtros privados.");
        assert.equal(request.sortFieldId, questions.Cantidad.fieldId, "El orden viaja en el enlace.");
        assert.equal(await fullRecord(other, "REP-000004"), "1 de 4", "Entre las cuatro, sin el filtro.");
        const back = await backToRecords(other, current, { search: true });
        assert.equal(back.request.sortFieldId, questions.Cantidad.fieldId, "La planilla vuelve con el mismo orden.");
        assert.ok(!back.request.filters?.conditions?.length, "Y sin el filtro.");
        assert.deepEqual(back.body.items.map((row) => row.displayNumber), ["REP-000004", "REP-000003", "REP-000001", "REP-000002"]);
        await expectRows(other, ["REP-000004", "REP-000003", "REP-000001", "REP-000002"], { phone });
        assert.equal(await other.getByText("Fallas: Ruido", { exact: true }).filter({ visible: true }).count(), 0, "Sin el chip.");
      } finally { await other.close(); }
      return "Con «Fallas: Ruido» y por «Cantidad», REP-000004 dijo «1 de 2»; su enlace en otra pestaña dijo «1 de 4», sin los filtros privados, y «Volver a las respuestas» mostró las cuatro con el mismo orden y sin el chip.";
    },
  };
}

/**
 * Sigue a Formularios en las mismas pestañas; arranca y termina con la Dueña afuera, también si un paso falla. Si falla, sale
 * después de la captura del paso, así la captura muestra la pantalla donde quedó y no la portada.
 */
export async function runRespuestasJourney(ctx) {
  assert.ok(ctx?.platformPage && ctx.page && typeof ctx.base === "object", "Respuestas necesita la pestaña de la organización y la de Plataforma.");
  assert.equal(typeof ctx.env?.whatsapp?.begin, "function", "Respuestas necesita el control de WhatsApp del entorno.");
  assert.equal(typeof ctx.env.command, "function", "Respuestas necesita las órdenes del entorno (el cliente con su nombre).");
  assert.ok(ctx.width in respuestasPhones, "Respuestas corre a 1440 o a 390.");
  assert.ok([ctx.record, ctx.login, ctx.signOut].every((value) => typeof value === "function")
    && [ctx.owner, ctx.organization, ctx.operator].every((value) => typeof value === "string" && value.length > 0),
    "Respuestas sigue al recorrido: necesita sus sesiones, la Dueña, su organización y el operador.");
  const steps = respuestasSteps(ctx);
  for (const { id } of respuestasDefinitions) {
    try {
      await ctx.record(id, ctx.width, () => ctx.page, steps[id.slice("RES-".length)],
        (error) => `Ruta ${new URL(ctx.page.url()).pathname}; ${error.name}. Los teléfonos, los códigos y los enlaces se omiten.`);
    } catch (error) {
      await signOutFromHome(ctx).catch(() => {});
      throw error;
    }
  }
  await signOutFromHome(ctx).catch(() => {});
}

/** La Dueña sale desde Inicio de la organización: en el teléfono, una respuesta o un chat esconden la barra «Secciones». */
async function signOutFromHome(ctx) {
  await ctx.page.goto(new URL("/org", ctx.base).href);
  await signOutOwner(ctx);
}
