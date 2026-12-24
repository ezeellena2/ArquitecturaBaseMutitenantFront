import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { api, at320, click, fill, galleryApp, galleryCase, galleryPending, scroll } from "../src/test/gallery.ts";
import { meOwner } from "./galeria-etapa-17.mjs";

const now = "2026-11-27T15:00:00Z";
const contract = (file) => JSON.parse(readFileSync(
  new URL(`../../ArquitecturaBaseMutitenant/docs/contracts/examples/${file}.json`, import.meta.url), "utf8",
)).examples;
const formExamples = contract("forms");
const chatExamples = contract("whatsapp-form-logic");
function example(name, samples = formExamples) {
  const result = samples.find((sample) => sample.name === name);
  if (!result) throw new Error(`Falta el ejemplo de contrato «${name}».`);
  return structuredClone(result.body);
}
const get = (path, body, status, query) => api("GET", path, body, status, query);
const post = (path, body, status) => api("POST", path, body, status);
const paged = (items, pageSize = 10) => ({ items, page: 1, pageSize, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
const root = "/api/organization/forms";
const route = "/org/formularios";
const wa = "/api/organization/whatsapp";
const owner = { ...meOwner, effectivePermissions: { ...meOwner.effectivePermissions,
  organization: [...new Set([...meOwner.effectivePermissions.organization, "formrecords.create"])] } };
const member = { ...meOwner, id: "tomas", firstName: "Tomás", lastName: "Acosta", displayName: "Tomás Acosta",
  email: "tomas.acosta@example.test", permissions: ["formrecords.create"],
  organizations: meOwner.organizations.map((item) => ({ ...item, roleName: "Empleado" })),
  effectivePermissions: { ...meOwner.effectivePermissions, organization: ["formrecords.create"], companies: {} } };
const shell = (user) => [get("/api/me", user), get(`${wa}/untaken`, { customers: 0, internal: 0 })];
const makeApp = (path, { user = member, responses = [], actions = [], readyTexts, readySelector, hang } = {}) => ({
  ...galleryApp("visual-owner", path, [...shell(user), ...responses], { now, actions, readyTexts, readySelector }),
  ...(hang ? { hang } : {}),
});
const loosen = (action) => ({ ...action, exact: false });
const picker = (label) => loosen(click(label));
const option = (label) => loosen(click(label, "option"));
const dialog = '[role="dialog"]';
const listbox = '[role="listbox"]';

const list = example("Formularios que puedo cargar");
const definitionId = list.items.find((form) => form.canLoad).id;
const definitionPath = `${route}/${definitionId}`;
const definitionApi = `${root}/${definitionId}`;
const entryApi = `${definitionApi}/entry`;
const entryPath = `${definitionPath}/cargar`;
const writeApi = `${definitionApi}/records`;
const ownApi = `${definitionApi}/own-records`;
const sheetPath = `${definitionPath}/respuestas`;
const formName = "Pedido de materiales";
const label = "Enviar";
const entry = example("Versión activa con bloque para cargar");
const proposal = example("Cargar una respuesta con ítems, cálculo y foto");
const blank = { help: null, required: false, maxLength: null, decimals: null, minSelections: null, maxSelections: null,
  catalogId: null, presentation: null, photoSource: null, minFiles: null, maxFiles: null };
const identity = (number) => `00000000-0000-4000-8000-${String(200_000 + number).padStart(12, "0")}`;
const gate = { ...blank, fieldId: identity(1), type: "YesNo", label: "¿Se concretó la venta?" };
const amount = { ...blank, fieldId: identity(2), type: "Number", label: "Monto", decimals: 2,
  visibleIf: [{ fieldId: gate.fieldId, operator: "in", values: ["true"] }] };
const zone = { ...blank, fieldId: identity(3), type: "Choice", label: "Zona", choices: [
  { choiceId: identity(4), label: "Norte" }, { choiceId: identity(5), label: "Sur" },
] };
const location = { ...blank, fieldId: identity(6), type: "Location", label: "Ubicación de la visita" };
const [supplier, block, quantity, subtotal, attachment] = entry.questions;
const total = { ...blank, fieldId: identity(7), type: "Calculation", label: "Total",
  calculation: { tokens: [{ kind: "rowSum", fieldId: subtotal.fieldId }], decimals: 2 } };
const photo = { ...attachment, label: "Fotos del remito" };
const windowEntry = { ...entry, name: formName, submitLabel: label, questions: [gate, amount, supplier, block, quantity, subtotal, total, photo, location] };
const listEntry = { ...windowEntry, questions: [zone, { ...supplier, dependsOnFieldId: zone.fieldId, options: undefined }] };
const pictureEntry = { ...windowEntry, questions: [{ ...photo, photoSource: "CameraOrGallery", maxFiles: 3 }] };
const receipt = { ...proposal, displayNumber: "PED-000048", calculations: [
  { fieldId: subtotal.fieldId, value: { kind: "number", number: "4" }, rowIndex: 0 },
  { fieldId: subtotal.fieldId, value: { kind: "number", number: "6" }, rowIndex: 1 },
  { fieldId: total.fieldId, value: { kind: "number", number: "10" } },
] };
const savedList = { ...list, items: list.items.map((form) => form.id === definitionId ? {
  ...form, name: formName, ownCount: 1,
  lastOwn: { id: receipt.recordId, displayNumber: receipt.displayNumber, submittedAtUtc: receipt.submittedAtUtc },
} : form) };
const offered = example("Opciones de catálogo para cargar");
const options = { ...offered, items: [
  { ...offered.items[0], text: "Aceros Rosario", detail: "Norte" },
  { ...offered.items[1], text: "Corralón del Norte", detail: "Norte" },
] };
const picks = get(`${entryApi}/questions/${supplier.fieldId}/options`, options);
const chooseZone = [click("Zona Elegí una opción"), option("Norte")];
const pickGate = [picker(gate.label), click("Sí", "option")];
const add = click("Agregar ítem");
const twoRows = (phone) => [add, phone ? { ...fill("Cantidad", "4"), nth: 0 } : fill("Ítem 1 · Cantidad", "4"),
  phone ? { ...fill("Cantidad", "6"), nth: 1 } : fill("Ítem 2 · Cantidad", "6")];
const showSecond = scroll("Quitar el ítem 2", "button", "start");
const entryApp = ({ model = windowEntry, responses = [], ...cfg } = {}) => makeApp(entryPath, {
  ...cfg, responses: [...responses, get(entryApi, model), picks],
});

const originalColumns = example("Columnas de mis respuestas");
const ownColumns = { ...originalColumns, formName, prefix: "PED" };
const ownRow = { ...example("Mi planilla").items[0], id: receipt.recordId, displayNumber: receipt.displayNumber,
  respondent: { kind: "Member", id: member.id, name: member.displayName }, companies: [{ id: identity(9), name: "Delta S.A." }],
  values: { [supplier.fieldId]: { kind: "choices", choices: [{ id: options.items[0].id, label: "Aceros Rosario", fields: [] }] },
    [block.fieldId]: { kind: "rows", count: 2 } },
};
const facets = (total) => ({ total, dimensions: [{ key: "channel", hasMore: false, options: [
  { value: "web", label: "App", count: 1, retired: false },
  { value: "whatsapp", label: "WhatsApp", count: 1, retired: false },
] }] });
const ownSheet = [get(`${ownApi}/columns`, ownColumns), post(`${ownApi}/search`, paged([ownRow])), post(`${ownApi}/facets`, facets(1))];
const positionDetail = example("Leer la ubicación sellada de una respuesta propia");
const positionField = positionDetail.questions[0].fieldId;
const position = { ...positionDetail, displayNumber: "VIS-000042", formName: "Visita a cliente",
  respondent: { kind: "Member", id: member.id, name: member.displayName }, enteredBy: { ...positionDetail.enteredBy, name: member.displayName } };
const whatsAppPosition = { ...position, id: identity(8), displayNumber: "VIS-000041", channel: "whatsapp", enteredBy: undefined,
  locationRequested: "2026-11-27T11:57:00Z", locationReceived: "2026-11-27T11:59:00Z" };
const positionColumns = { ...ownColumns, formName: position.formName, prefix: "VIS", columns: [{ ...ownColumns.columns[0],
  key: `field:${positionField}`, fieldId: positionField, label: location.label, type: "Location", sortable: false }] };
const recordApi = (id) => `${writeApi}/${id}`;
const dialogPath = (record) => `${sheetPath}?respuesta=${record.id}`;
const fullPath = (record) => `${sheetPath}/${record.id}/completa`;
const positionSheet = [get(`${writeApi}/columns`, positionColumns), post(`${writeApi}/search`, paged([position, whatsAppPosition])),
  post(`${writeApi}/facets`, facets(2)), get(recordApi(position.id), position), get(recordApi(whatsAppPosition.id), whatsAppPosition),
  ...[position, whatsAppPosition].map((record) => post(`${recordApi(record.id)}/navigation`, { previousId: null, nextId: null, position: 1, total: 2 })),
];

const edited = example("Leer la definición con condiciones, cálculos y bloque");
const editorForm = { ...edited, id: definitionId, name: formName, prefix: "PED", audience: "Both", submitLabel: label,
  hasConnectedNumber: true, whatsAppConnected: true, appOnly: false, questions: [...edited.questions, { ...location, options: [] }] };
const editorResponses = (form, extra = []) => [get(definitionApi, form), get(`${root}/settings`, { maxFileMiB: 7, platformMaxFileMiB: 20, version: 1 }),
  get(`${root}/catalogs`, paged([])), get(`${root}/catalogs/filter-counts`, { all: 0, active: 0 }), post(`${writeApi}/facets`, facets(0)), ...extra];
const editorApp = (form, actions, readyTexts) => makeApp(definitionPath, {
  user: owner, responses: editorResponses(form), actions, readyTexts,
});
const zoneCatalogId = identity(12);
const filterField = identity(13);
const zoneCatalog = { id: zoneCatalogId, name: "Zonas", source: "Manual", valueType: "Text", isActive: true, version: 1,
  usable: true, canManage: true, fields: [], itemCounts: { total: 2, active: 2 }, presentation: { title: ["text"], description: [] } };
const suppliersCatalog = { ...zoneCatalog, id: supplier.catalogId, name: "Proveedores", fields: [{
  id: filterField, key: "zona", name: "Zona", type: "Catalog", sourceCatalogId: zoneCatalogId, sourceCatalogName: "Zonas",
  role: "Filter", isActive: true, required: false, unique: false, valuesCount: 2,
}] };
const catalogItem = example("Opciones").items[0];
const zoneItems = zone.choices.map(({ choiceId: id, label: text }, position) => ({
  ...catalogItem, id, text, code: null, position,
}));
const supplierItems = options.items.map(({ id, text }, position) => ({
  ...catalogItem, id, text, code: null, position, fields: { [filterField]: zoneItems[0].id },
}));
const dependentEditorForm = { ...editorForm, appOnly: true, questions: [
  { ...zone, choices: undefined, options: [], catalogId: zoneCatalogId },
  { ...supplier, options: [], recipientFilters: [{ fieldId: filterField, fieldName: "Zona", mode: "answer", sourceFieldId: zone.fieldId }] },
] };
const dependentEditor = makeApp(definitionPath, { user: owner, responses: [
  get(`${root}/catalogs`, paged([zoneCatalog, suppliersCatalog])), get(`${root}/catalogs/filter-counts`, { all: 2, active: 2 }),
  get(`${root}/catalogs/${zoneCatalogId}`, zoneCatalog), get(`${root}/catalogs/${supplier.catalogId}`, suppliersCatalog),
  get(`${root}/catalogs/${zoneCatalogId}/items`, paged(zoneItems)), get(`${root}/catalogs/${supplier.catalogId}/items`, paged(supplierItems)),
  get(`${root}/person-data/options`, paged([])), ...editorResponses(dependentEditorForm),
], actions: [click("Editar Proveedor"), click("Expandir «Qué opciones ve cada persona»")],
  readyTexts: ["Según otra respuesta", "Pregunta anterior"],
});
const check = example("Comprobar qué se publica");
const listProblem = { ...check, canPublish: false, issues: [{ fieldId: supplier.fieldId, titleId: null, choiceId: null,
  path: "questions.0", code: "WhatsApp.Flow.DependentListNotSupported", whatsApp: true }] };
const noNumber = { ...check, hasConnectedNumber: false, appOnly: true,
  warnings: [{ code: "NoConnectedNumber", fieldId: null, label: null, max: null }] };
const publishForm = { ...editorForm, activeVersion: null, publication: null, questions: [{ ...supplier, options: [] }] };
const publishApp = (form, response, text) => makeApp(definitionPath, {
  user: owner, responses: editorResponses(form, [post(`${definitionApi}/publication-checks`, response),
    post(`${definitionApi}/publications`, example("Publicar un formulario en la app sin número"))]),
  actions: [click(response.appOnly ? "Publicar en la app" : "Publicar en WhatsApp")],
  readySelector: dialog, readyTexts: text,
});

const customerChats = `${wa}/customers/conversations`;
const chat = example("Tarjeta de organización con bloque, ítem vacío y monto", chatExamples);
const conversation = { ...chat.conversation, contactName: "Tomás Acosta", windowOpenUntilUtc: "2026-11-28T15:00:00Z" };
const chatApi = `${customerChats}/${conversation.id}`;
const chatPath = `/org/whatsapp/chats/${conversation.id}`;
const request = { ...chat.messages.items[0], id: identity(10), form: null, direction: "Outbound", kind: "LocationRequest",
  text: null, locationRequest: { formName: position.formName, state: "Waiting" } };
const offer = { available: true, culture: "es-AR", forms: paged([
  { definitionId: definitionId, name: formName, appOnly: true },
]) };
const chatApp = (phone, locationRequested = false) => makeApp(chatPath, { user: owner, responses: [
  get(customerChats, { conversations: paged([conversation]), counts: { customers: 1, internal: 0, untaken: 0 } }),
  get(chatApi, { conversation, messages: paged(locationRequested ? [request] : chat.messages.items) }), get(`${chatApi}/forms`, offer),
  get(`${wa}/customers/inbox-teams`, paged([])), get(`${wa}/internal/inbox-teams`, paged([])),
], actions: locationRequested ? [] : [...(phone ? [loosen(click("Acciones de")), click("Enviar formulario", "menuitem")] : [click("Enviar formulario")]), click("Formulario Elegí un formulario")],
  readySelector: locationRequested ? "main" : listbox,
  readyTexts: locationRequested ? ["Pedido de ubicación"] : [formName, "Se completa solo en la app."],
});

const listApp = (actions = []) => makeApp(route, { actions, responses: [get(`${root}/entry`, savedList)],
  readyTexts: [formName, receipt.displayNumber], readySelector: actions.length ? '[role="menu"]' : "main" });
const firstEntry = entryApp({ readyTexts: ["Nueva respuesta", gate.label, "Usar mi ubicación"] });
const conditionalEntry = entryApp({ actions: [...pickGate, fill("Monto", "48.000,00")], readyTexts: ["Nueva respuesta", "Monto"] });
const missingEntry = entryApp({ model: { ...windowEntry, questions: [{ ...gate, required: true }, amount] },
  actions: [click(label)], readyTexts: ["Completá esta respuesta."] });
const waitingList = entryApp({ model: listEntry, readyTexts: ["Elegí primero «Zona»"] });
const openList = entryApp({ model: listEntry, actions: [...chooseZone, picker("Proveedor")], readySelector: listbox, readyTexts: ["Aceros Rosario"] });
const listWithoutData = entryApp({ model: { ...listEntry, questions: [{ ...supplier, options: { total: 0, single: null, missingData: "Zona" } }] },
  readyTexts: ["Te falta el dato «Zona»."] });
const singleList = entryApp({ model: { ...listEntry, questions: [{ ...supplier, options: { total: 1, single: options.items[0], missingData: null } }] },
  readyTexts: ["Aceros Rosario"] });
const photoDesktop = entryApp({ model: pictureEntry, readyTexts: [photo.label, "Elegir fotos"] });
const photoPhone = entryApp({ model: pictureEntry, readyTexts: [photo.label, "Tomar foto", "Elegir de la galería"] });
const photos = [
  { name: "remito-frente.png", base64: "iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGN4YKDwwEABAAnXAmHOtsFRAAAAAElFTkSuQmCC" },
  { name: "remito-dorso.png", base64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAACCAIAAAAW4yFwAAAAEElEQVR4nGNQSDjAoJBwAAAIyAKBGdbgRAAAAABJRU5ErkJggg==" },
].map(({ name, base64 }) => ({
  name, mimeType: "image/png", base64, byteLength: Buffer.byteLength(base64, "base64"),
}));
const addPhotos = (phone) => ({
  ...click(phone ? "Elegir de la galería" : "Elegir fotos"), type: "upload", files: photos,
});
const withPhotos = (phone) => entryApp({ model: pictureEntry, actions: [addPhotos(phone)], readyTexts: photos.map(({ name }) => name) });
const sending = (phone) => entryApp({ model: pictureEntry, actions: [addPhotos(phone), click(label)],
  hang: { method: "POST", path: writeApi }, readyTexts: ["Enviando…", ...photos.map(({ name }) => name)] });
const sentApp = (phone) => entryApp({ actions: [...pickGate, ...twoRows(phone), click(label)],
  responses: [post(writeApi, receipt, 201)], readyTexts: ["Enviada", receipt.displayNumber, "Ver en la planilla"] });
const versionApp = entryApp({ model: pictureEntry, actions: [click(label)],
  responses: [post(writeApi, example("Cargar una respuesta con una versión anterior"), 409)], readyTexts: ["Pasar a la versión nueva"] });
const deactivated = example("Enviar a un formulario dado de baja");
const remarks = { ...blank, fieldId: identity(14), type: "ShortText", label: "Observaciones" };
const deactivatedApp = entryApp({ model: { ...windowEntry, questions: [remarks] },
  actions: [fill(remarks.label, "Entrega durante la mañana"), click(label)],
  responses: [post(writeApi, deactivated, 409)], readyTexts: [deactivated.detail] });
const refusedOption = example("Cargar una opción que no pertenece al catálogo");
const withdrawn = entryApp({ model: listEntry, actions: [...chooseZone, picker("Proveedor"), option("Aceros Rosario"), click(label)],
  responses: [post(writeApi, refusedOption, 409)],
  readyTexts: [refusedOption.errors[`questions.${supplier.fieldId}`][0]] });
const panel = makeApp(sheetPath, { responses: [...ownSheet, get(entryApi, windowEntry), picks],
  actions: [click("Agregar respuesta")], readySelector: dialog, readyTexts: ["Nueva respuesta"] });
const sheet = (actions = [], options = {}) => makeApp(sheetPath, { user: owner, responses: positionSheet, actions,
  readyTexts: [position.displayNumber, "App"], ...options });
const record = (body, phone, activity = false) => makeApp(phone ? fullPath(body) : dialogPath(body), {
  user: owner, responses: positionSheet,
  actions: !activity ? [] : phone ? [scroll("Actividad", "heading", "start")] : [click("Actividad", "tab")],
  readySelector: phone ? "main" : dialog,
  readyTexts: activity ? ["Actividad", body.channel === "web" ? "La cargó" : "Se pidió la ubicación"] : [location.label, "Ver en el mapa"],
});

export function buildGallery() {
  const cases = [];
  const add = (group, board, state, app, options) => {
    const entry = galleryCase(group, board, state, app, options);
    cases.push(entry);
    return entry;
  };
  const pair = (group, board, state, desktop, phone = desktop, phoneState = state) => {
    add(group, board, state, desktop);
    return add(group, `M-${board}`, phoneState, phone);
  };

  pair("lista", "FRM-Formularios-20", "Quien solo carga", listApp());
  add("lista", "FRM-Formularios-20", "Quien solo carga: Cargar", listApp([click(`Acciones de ${formName}`)]));
  pair("carga", "FRM-Cargar-Respuesta", "Nueva respuesta", firstEntry);
  pair("carga", "FRM-Cargar-Respuesta", "Aparece una pregunta", conditionalEntry);
  pair("carga", "FRM-Cargar-Respuesta", "Con errores", missingEntry);
  add("carga", "FRM-Cargar-Respuesta", "Con dos ítems", entryApp({ actions: twoRows(false), readyTexts: ["Productos", "Cantidad", "Total"] }));
  const mobileRows = add("carga", "M-FRM-Cargar-Respuesta", "Con dos ítems", entryApp({
    actions: [...twoRows(true), showSecond], readyTexts: ["Ítem 2", "Cantidad", "Importe"],
  }), { boardActions: [{ type: "scroll", selector: "[aria-label='Quitar el ítem 2']", block: "start" }] });
  cases.push(at320(mobileRows));
  add("carga", "FRM-Cargar-Panel", "Panel", panel);
  pair("catalogos", "FRM-Cargar-Lista", "La lista", openList);
  pair("catalogos", "FRM-Cargar-Lista", "Espera otra respuesta", waitingList);
  add("catalogos", "FRM-Cargar-Lista", "Sin el dato de la persona", listWithoutData);
  add("catalogos", "FRM-Cargar-Lista", "Una sola opción", singleList);
  pair("archivos", "FRM-Cargar-Archivos", "Arrastrar o elegir", photoDesktop, photoPhone, "Tomar foto primero");
  pair("archivos", "FRM-Cargar-Archivos", "Con fotos", withPhotos(false), withPhotos(true));
  pair("archivos", "FRM-Cargar-Archivos", "Enviando", sending(false), sending(true));
  pair("resultado", "FRM-Cargar-Enviada", "Enviada", sentApp(false), sentApp(true));
  pair("resultado", "FRM-Cargar-Enviada", "Versión nueva", versionApp);
  pair("resultado", "FRM-Cargar-Enviada", "Se dio de baja", deactivatedApp);
  add("resultado", "FRM-Cargar-Enviada", "Una opción dada de baja", withdrawn);
  pair("propias", "FRM-Respuestas-Propias", "Lo suyo", makeApp(sheetPath, { responses: ownSheet, readyTexts: [receipt.displayNumber, "Agregar respuesta"] }),
    makeApp(sheetPath, { responses: ownSheet, readyTexts: [receipt.displayNumber] }));
  pair("planilla", "FRM-Respuestas-20", "Planilla", sheet(), sheet([], { readyTexts: [position.displayNumber] }), "Respuestas");
  add("planilla", "M-FRM-Respuestas-20", "Filtros", sheet([click("Filtros de respuestas")], { readySelector: dialog, readyTexts: ["Canal"] }));
  pair("detalle", "FRM-Respuesta-20", "Respuesta", record(position, false), record(position, true));
  pair("detalle", "FRM-Respuesta-20", "Actividad", record(position, false, true), record(position, true, true));
  pair("detalle", "FRM-Respuesta-20", "Por WhatsApp, con la ubicación", record(whatsAppPosition, false), record(whatsAppPosition, true));
  pair("editor", "FRM-Editor-20", "En la app y por WhatsApp", editorApp(editorForm, [click("Canales")], ["Dónde se completa", "En la app y por WhatsApp"]));
  pair("editor", "FRM-Editor-20", "Uno solo para clientes", editorApp({ ...editorForm, audience: "Customers" },
    [click("Canales"), picker("Dónde se completa")], ["Solo en la app"]));
  pair("editor", "FRM-Editor-Ubicacion", "El tipo «Ubicación»", editorApp(editorForm, [click(`Editar ${location.label}`)], ["Ubicación", "Obligatoria"]));
  pair("editor", "FRM-Editor-Listas", "Según otra respuesta", dependentEditor);
  pair("publicacion", "FRM-Publicar-20", "Sin número conectado", publishApp({ ...publishForm, hasConnectedNumber: false, whatsAppConnected: false },
    noNumber, ["Queda solo para la app"]));
  pair("publicacion", "FRM-Publicar-20", "Con una lista dependiente", publishApp(publishForm,
    listProblem, ["Problemas", "Pasar a «Solo en la app»"]));
  pair("publicacion", "FRM-Publicar-20", "Solo en la app", publishApp({ ...publishForm, appOnly: true }, { ...check, appOnly: true }, ["Publicar versión 1"]));
  pair("whatsapp", "WA-Chats-Formulario-20", "Uno apagado", chatApp(false), chatApp(true));
  pair("whatsapp", "WA-Chats-Formulario-20", "Pide la ubicación", chatApp(false, true), chatApp(true, true));

  const pending = [
    galleryPending("carga", "FRM-Cargar-Respuesta", "Ubicación: con el punto", "El capturador no inyecta la ubicación del navegador. El E2E de la etapa la concede y verifica usando Playwright."),
    galleryPending("carga", "M-FRM-Cargar-Respuesta", "Ubicación: con el punto", "El capturador no inyecta la ubicación del navegador. El recorrido móvil usa geolocalización de Playwright."),
    galleryPending("archivos", "FRM-Cargar-Archivos", "Se cortó la conexión", "El capturador fija respuestas HTTP, sin cortar el transporte. El E2E verifica que un POST guardado con corte devuelve el mismo recibo al reintentar."),
    galleryPending("archivos", "M-FRM-Cargar-Archivos", "Se cortó la conexión", "El recorrido móvil verifica que un POST guardado con corte devuelve el mismo recibo al reintentar."),
  ];
  return { version: 1, stage: "20", issuer: "http://127.0.0.1:5192",
    evidence: "E20 · Carga web, publicación, respuestas y chat contra los tableros aprobados. Casos visuales con muestras del contrato. La API, los archivos y Meta simulado se prueban aparte en el entorno aislado.",
    cases, pending,
  };
}

export const galleryFile = fileURLToPath(new URL("./capturas/etapa-20.json", import.meta.url));
export const galleryText = () => JSON.stringify(buildGallery(), null, 2) + "\n";
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) writeFileSync(galleryFile, galleryText(), "utf8");
