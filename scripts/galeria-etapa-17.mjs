// Galería de la E17 · Ciclo de vida y copiar (scripts/capturas/etapa-17.json): los siete tableros de la verificación, a 1440,
// 390 y 320. La app se fotografía en el arnés visual con estas respuestas ficticias, armadas con los contratos del back y los
// datos de los tableros (la lista de la E15 con «Inspección de obra», con envíos abiertos, y «Relevamiento de obra», de baja
// desde el 09/10/2026 con 12 respuestas; «Visita a cliente» en la versión 3, con 24 respuestas y 2 envíos abiertos); no
// acredita el back. Dar de baja, borrar y copiar se abren desde el ⋮ de la fila, que es donde los pone la spec («Lo que se hace
// con un formulario va en el ⋮ de su fila», 261): FRM-Dar-De-Baja y FRM-Reactivar-Eliminar dibujan algunos de esos diálogos
// sobre el editor, y la comparación es del diálogo. `node scripts/galeria-etapa-17.mjs` vuelve a escribir el JSON;
// galeria-etapa-17.test.mjs comprueba que el archivo es el que sale de acá y que cada estado de cada tablero está una vez por
// ancho, como caso o pendiente con su motivo.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { boardWidths, caseId } from "./galeria-etapa-12.mjs";
import { meE15 } from "./galeria-etapa-15.mjs";

export const galleryFile = "scripts/capturas/etapa-17.json";
/** La hora de la galería: después del último cambio de la lista («Inspección de obra», 16/10/2026, 08:45). */
export const galleryNow = "2026-10-16T15:00:00Z";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Los siete tableros de la verificación (backlog, «Verificación de la etapa 17-ciclo-de-vida»); los diálogos van solo a 1440. */
export const galleryBoards = [
  ["FRM-Formularios-17", "formularios-17"], ["M-FRM-Formularios-17", "formularios-17"],
  ["FRM-Editor-Baja", "editor-baja"], ["M-FRM-Editor-Baja", "editor-baja"],
  ["FRM-Dar-De-Baja", "dar-de-baja"], ["FRM-Reactivar-Eliminar", "reactivar-eliminar"], ["FRM-Copiar", "copiar"],
];
const viewports = { 1440: { width: 1440, height: 900 }, 390: { width: 390, height: 844 }, 320: { width: 320, height: 844 } };

// ── Sesión ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Lucía, Dueña de Grupo Delta, con Formularios y Respuestas enteros. */
export const meOwner = meE15();
/** Ve y publica, sin «Administrar formularios»: Ver y Dar de baja («Solo puede publicar»). */
export const mePublishOnly = meE15({ forms: ["forms.read", "forms.publish"] });
/** Solo ve formularios, sin respuestas: la lista con Preguntas y Último cambio, sin ⋮ («Solo lectura», 15-respuestas). */
export const meReadOnly = meE15({ forms: ["forms.read"], records: [] });
/** Solo ve respuestas: la lista de «Respuestas», con Activos o Dados de baja. */
export const meRecordsOnly = meE15({ forms: [], records: ["formrecords.read"] });
const meNoForms = meE15({ forms: [], records: [] });

// ── Respuestas de la API ───────────────────────────────────────────────────────────────────────────────────────────────
const api = (method, apiPath, body, status = 200, extra = {}) => ({ method, path: apiPath, status, ...(body === undefined ? {} : { body }), ...extra });
const problem = (status, code, detail, extra = {}) => ({ type: "about:blank", title: status === 409 ? "Conflicto" : "Error", status, detail, code,
  traceId: "00-galeria-etapa-17-00", ...extra });
const paged = (items, totalCount = items.length, page = 1, pageSize = 10) => {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  return { items, page, pageSize, totalCount, totalPages, hasPrevious: page > 1, hasNext: page < totalPages };
};
const shell = (me) => [api("GET", "/api/me", me), api("GET", "/api/organization/whatsapp/untaken", { customers: 0, internal: null })];
export const formsApi = "/api/organization/forms";
const formApi = (id) => `${formsApi}/${id}`;
const unexpected = () => problem(500, "General.Unexpected", "Algo salió mal.");

// ── La lista (FRM-Formularios-17, M-FRM-Formularios-17) ─────────────────────────────────────────────────────────────────
const recordId = (n) => `00000000-0000-4000-8000-${String(300_000 + n).padStart(12, "0")}`;
const last = (n, displayNumber, submittedAtUtc) => ({ id: recordId(n), displayNumber, submittedAtUtc });
const row = (id, name, prefix, extra) => ({ id, name, prefix, audience: "Employees", status: "Published", questionCount: 0, updatedAtUtc: "", activeVersionNumber: null,
  publishedAtUtc: null, publication: null, recordCount: 0, lastRecord: null, deactivatedAtUtc: null, hasRecords: false, openSends: 0, retirement: null, ...extra });
// Las filas del tablero, con las horas de Buenos Aires pasadas a UTC.
export const rows = {
  vehiculo: row("f-vehiculo", "Control de vehículo", "VEH", { questionCount: 7, updatedAtUtc: "2026-10-12T20:40:00Z", activeVersionNumber: 2,
    publishedAtUtc: "2026-09-20T12:00:00Z", publication: { state: "Failed", versionNumber: 3 }, recordCount: 31,
    lastRecord: last(2031, "VEH-000031", "2026-10-12T21:05:00Z"), hasRecords: true }),
  entrega: row("f-entrega", "Entrega de pedido", "ENT", { audience: "Customers", questionCount: 5, updatedAtUtc: "2026-10-02T12:15:00Z", activeVersionNumber: 1,
    publishedAtUtc: "2026-10-02T12:15:00Z", recordCount: 48, lastRecord: last(3048, "ENT-000048", "2026-10-14T13:05:00Z"), hasRecords: true }),
  // Publicado y sin respuestas, con un envío abierto: «Borrar» apagado con «Tiene envíos abiertos y no se puede borrar.».
  inspeccion: row("f-inspeccion", "Inspección de obra", "INS", { questionCount: 9, updatedAtUtc: "2026-10-16T11:45:00Z", activeVersionNumber: 1,
    publishedAtUtc: "2026-10-16T11:45:00Z", openSends: 1 }),
  reclamo: row("f-reclamo", "Reclamo", "REC", { audience: "Customers", status: "Draft", questionCount: 4, updatedAtUtc: "2026-10-14T14:05:00Z" }),
  // De baja desde el 09/10/2026, 10:12, con su versión 2, 12 respuestas y sus Flows esperando que venzan 2 envíos abiertos.
  relevamiento: row("f-relevamiento", "Relevamiento de obra", "REL", { questionCount: 6, updatedAtUtc: "2026-10-09T19:30:00Z", activeVersionNumber: 2,
    publishedAtUtc: "2026-09-28T12:00:00Z", recordCount: 12, lastRecord: last(4012, "REL-000012", "2026-09-30T13:15:00Z"), deactivatedAtUtc: "2026-10-09T13:12:00Z",
    hasRecords: true, openSends: 2, retirement: { state: "Pending", deprecatedAtUtc: null } }),
  visita: row("f-visita", "Visita a cliente", "VIS", { questionCount: 7, updatedAtUtc: "2026-10-08T17:20:00Z", activeVersionNumber: 3,
    publishedAtUtc: "2026-10-08T17:20:00Z", recordCount: 24, lastRecord: last(130, "VIS-000130", "2026-10-15T19:20:00Z"), hasRecords: true, openSends: 2 }),
  // Solo para «Borrar un publicado»: publicado y sin respuestas.
  herramientas: row("f-herramientas", "Pedido de herramientas", "HER", { questionCount: 3, updatedAtUtc: "2026-10-13T15:00:00Z", activeVersionNumber: 1,
    publishedAtUtc: "2026-10-13T15:00:00Z" }),
};
/** Los activos, de la A a la Z: «5 activos · 1 dado de baja». */
export const activeRows = [rows.vehiculo, rows.entrega, rows.inspeccion, rows.reclamo, rows.visita];
const byStatus = { Published: activeRows.filter((item) => item.status === "Published"), Drafts: activeRows.filter((item) => item.status === "Draft"),
  Deactivated: [rows.relevamiento] };
const counts = (all, deactivated) => api("GET", `${formsApi}/filter-counts`, { all, deactivated });
/** La lista: lo de cada «Estado» por su filtro y los activos para lo demás; `active` cambia las filas de los activos. */
function listScreen({ active = activeRows, extra = [] } = {}) {
  return [...extra, counts(active.length, byStatus.Deactivated.length),
    ...Object.entries(byStatus).map(([status, items]) => api("GET", formsApi, paged(items), 200, { query: { status } })),
    api("GET", formsApi, paged(active))];
}
const overviewRow = ({ id, name, prefix, recordCount, lastRecord, deactivatedAtUtc }) => ({ id, name, prefix, recordCount, lastRecord, deactivatedAtUtc });
/** Quien solo ve respuestas: los publicados activos o, con «Dados de baja», el de baja. */
const overviewScreen = () => [
  api("GET", `${formsApi}/overview`, paged(byStatus.Deactivated.map(overviewRow)), 200, { query: { status: "Deactivated" } }),
  api("GET", `${formsApi}/overview`, paged(byStatus.Published.map(overviewRow)))];

// ── Las fichas ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const question = (fieldId, type, label, extra = {}) => ({ fieldId, type, label, help: null, required: false, maxLength: null, decimals: null, minSelections: null,
  maxSelections: null, catalogId: null, presentation: null, options: [], recipientFilters: null, ...extra });
export const longOption = "Falta de materiales en el depósito central";
const delayOptions = [["o-materiales", longOption], ["o-lluvia", "Lluvia"], ["o-personal", "Falta de personal"]].map(([choiceId, label]) => ({ choiceId, label }));
/** «Relevamiento de obra» como lo dibuja FRM-Editor-Baja: seis preguntas y el título «Estado de la obra». */
const surveyQuestions = [
  question("q-obra", "ShortText", "Obra", { required: true }), question("q-fecha", "Date", "Fecha del relevamiento"),
  question("q-demoras", "YesNo", "¿Hay demoras?"), question("q-avance", "Number", "Avance de la obra"),
  question("q-motivo", "Choice", "Motivo de la demora", { options: delayOptions }), question("q-obs", "LongText", "Observaciones"),
];
const detail = (item, extra = {}) => ({
  id: item.id, name: item.name, prefix: item.prefix, prefixLocked: item.activeVersionNumber !== null, audience: item.audience, submitLabel: "Enviar",
  questions: [question("q-1", "ShortText", "Cliente", { required: true })], titles: [],
  activeVersion: item.activeVersionNumber === null ? null : { id: `${item.id}-v${item.activeVersionNumber}`, number: item.activeVersionNumber, publishedAtUtc: item.publishedAtUtc },
  publication: null, canManage: true, canPublish: true, hasConnectedNumber: true, modifiedAtUtc: item.updatedAtUtc, modifiedBy: "Lucía Fernández", version: 4,
  deactivated: null, hasRecords: item.hasRecords, retirement: null, ...extra,
});
export const retirements = {
  pending: { state: "Pending", deprecatedAtUtc: null },
  deprecated: { state: "Deprecated", deprecatedAtUtc: "2026-10-12T21:45:00Z" },
  uncertain: { state: "Uncertain", deprecatedAtUtc: null },
  needsAttention: { state: "NeedsAttention", deprecatedAtUtc: null },
};
/** La ficha del dado de baja, con su retiro y, si se pide, la publicación con que se reactiva. */
export function surveyDetail({ retirement = retirements.pending, publication = null } = {}) {
  return detail(rows.relevamiento, { questions: surveyQuestions, titles: [{ titleId: "t-estado", text: "Estado de la obra", start: 2 }], publication, version: 7,
    deactivated: { byName: "Lucía Fernández", atUtc: "2026-10-09T13:12:00Z" }, retirement });
}
const surveyApi = formApi(rows.relevamiento.id);
/** Lo que se lee al abrir la ⓘ con los Flows pendientes: 2 envíos abiertos; el último vence el 10/10/2026 a las 18:40. */
const surveyLifecycle = { openSends: 2, lastExpiresAtUtc: "2026-10-10T21:40:00Z", recordCount: 12, retirement: retirements.pending };
/** El editor del dado de baja: la ficha, la cuenta de respuestas de la pestaña, los catálogos y la ⓘ. `extra` va primero: gana. */
function editorScreen({ form = surveyDetail(), extra = [] } = {}) {
  return [...extra, api("GET", surveyApi, form), api("POST", `${surveyApi}/records/facets`, { total: 12, dimensions: [] }),
    api("GET", `${formsApi}/catalogs/filter-counts`, { all: 0, active: 0 }), api("GET", `${formsApi}/catalogs`, paged([])),
    api("GET", `${surveyApi}/lifecycle`, surveyLifecycle)];
}
/** Lo que revisa el servidor al reactivar: la versión 3, la respuesta REL-000013 y que reactiva. */
export function reactivateCheck({ changes = [], issues = [] } = {}) {
  return { contentHash: "sha256-rel-v3", canPublish: issues.length === 0, nextVersionNumber: 3, hasConnectedNumber: true, hasAccountWithoutFlow: false,
    issues, changes, warnings: [], nextRecordNumber: "REL-000013", reactivates: true };
}
const tooLongOption = { fieldId: "q-motivo", titleId: null, choiceId: "o-materiales", path: "questions.4.options.0", code: "WhatsApp.Flow.TextTooLong", limit: 30,
  length: longOption.length };
const checkApi = `${surveyApi}/publication-checks`;
const publicationOf = (state, extra = {}) => ({ id: "pub-3", state, versionNumber: 3, flowName: null, errorCode: null, issues: [], ...extra });
/** Reactivando: la ficha con la publicación de la versión 3 y la consulta de su estado. */
const reactivating = (state, extra = {}) => editorScreen({ form: surveyDetail({ publication: publicationOf(state, extra) }),
  extra: [api("GET", `${surveyApi}/publications/pub-3`, publicationOf(state, extra))] });

// ── Acciones ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const dialog = (name) => ({ role: "dialog", name });
const click = (name, role = "button", extra = {}) => ({ type: "click", role, name, exact: true, ...extra });
const clickIn = (within, name, role = "button", extra = {}) => click(name, role, { within, ...extra });
/** El ⋮ de la compu se abre con Enter: con el mouse encima, el arnés cerraría el tooltip de una opción al apartarlo. */
const menu = (name) => ({ type: "press", role: "button", name, exact: true, key: "Enter" });
/** El motivo de una opción apagada: Enter lo abre sin hacerla ni cerrar el menú («Criterio · Menús», 116 y 211). */
const reasonOf = (name, role = "menuitem") => ({ type: "press", role, name, exact: true, key: "Enter" });
const fill = (name, value, extra = {}) => ({ type: "fill", role: "textbox", name, value, exact: true, ...extra });

const ready = { main: "main", dialog: '[role="dialog"]', listbox: '[role="listbox"]', menu: '[role="menu"]', tooltip: '[role="tooltip"]',
  status: '[role="status"]', pending: '[role="dialog"] [data-pending]', fields: '[role="dialog"] input', skeleton: '[data-slot="lifecycle-skeleton"]' };
/** Un estado: su nombre y, en `options`, su ruta, sus respuestas, sus pasos, lo que tiene que verse y la sesión si cambia. */
const entry = (name, { route, responses, actions = [], readySelector = ready.main, ...rest }) => ({ ...rest, name, route, responses, actions, readySelector });

const formsPath = "/org/formularios";
const deactivatedPath = `${formsPath}?status=Deactivated`;
const surveyPath = `${formsPath}/${rows.relevamiento.id}`;
const sortName = "Ordenar por: Formulario, de la A a la Z";
const rowMenu = (phone, name) => (phone ? click(`Acciones de ${name}`) : menu(`Acciones de ${name}`));
/** Los textos del tablero y de forms.json que se esperan ver. */
export const texts = {
  hasRecords: "Tiene respuestas y no se puede borrar.",
  openSends: "Tiene envíos abiertos y no se puede borrar.",
  publishing: "Se está publicando la versión 4.",
  openSendsValue: "2, se pueden responder hasta que vencen",
  noOpenSends: "En WhatsApp no se deshace. No hay envíos abiertos: se deprecan ahora sus Flows. Para volver a usarlo, se reactiva con una versión nueva.",
  deactivateFailed: "No pudimos darlo de baja. No cambió nada.",
  removeChanged: "Cambió la situación del formulario. Cerrá este diálogo y revisalo antes de borrarlo.",
  removeWhatsApp: "En WhatsApp no se deshace: sus Flows se deprecan cuando no queden envíos abiertos.",
  prefixTaken: "Ya hay un formulario con ese prefijo. Elegí otro.",
  required: "Completá este dato.",
  details: "Quién lo dio de baja, cuándo y qué pasa en WhatsApp",
  deprecatedAt: "Deprecados el 12/10/2026, 18:45.",
  lastExpires: "El último vence el 10/10/2026 a las 18:40.",
  unsavedChanges: "Primero guardá los cambios.",
  inProgress: "Ya hay una publicación en curso para este formulario.",
  unconfirmed: "Todavía no sabemos si WhatsApp recibió la versión 3.",
  needsReview: "Esta publicación necesita revisión: decinos si salió.",
  discardDeactivated: "El formulario sigue de baja y se retiran sus Flows de WhatsApp.",
  discarded: "Descartamos la publicación de la versión 3.",
  failed: "No pudimos publicar la versión 3.",
};

/** FRM-Formularios-17 y M-FRM-Formularios-17: «Estado» con «Dados de baja», el ⋮ de cada fila por estado y permiso, y los diálogos. */
function listStates(phone) {
  const on = (name, options) => entry(name, { route: formsPath, responses: listScreen(), ...options });
  const loading = on("Cargando", { responses: [counts(5, 1)], readySelector: ready.status, hang: { path: `${formsApi}?**`, method: "GET" } });
  const failed = on("No se pudo cargar", { responses: [counts(5, 1), api("GET", formsApi, unexpected(), 500)], readyText: "No pudimos cargar los formularios." });
  const deactivated = on("Dados de baja", { route: deactivatedPath, readyTexts: ["Relevamiento de obra", "De baja · versión 2"] });
  // En el teléfono, `Page` no muestra el resumen «4 activos», y M-FRM-Formularios-17 tampoco lo tiene.
  const recordsOnly = on("Quien solo ve respuestas", { responses: overviewScreen(), me: meRecordsOnly,
    readyTexts: phone ? ["Visita a cliente"] : ["Visita a cliente", "4 activos"] });
  if (phone) {
    const sheet = (name, form, extra = {}) => on(name, { actions: [rowMenu(true, form)], readySelector: ready.dialog, ...extra });
    return [
      on("Activos", { readyTexts: ["Visita a cliente", "1 dado de baja"] }),
      on("Filtros", { actions: [click("Filtros de formularios")], readySelector: ready.dialog, readyText: "Estado" }),
      on("Ordenar por", { actions: [click("Filtros de formularios")], readySelector: ready.dialog, readyText: "Columna" }),
      deactivated,
      sheet("Acciones de un publicado", "Visita a cliente", { readyText: "Dar de baja" }),
      sheet("El motivo de Borrar apagado", "Visita a cliente", { actions: [rowMenu(true, "Visita a cliente"), reasonOf("Borrar")], readySelector: ready.tooltip,
        readyText: texts.hasRecords }),
      sheet("Acciones con envíos abiertos", "Inspección de obra", { actions: [rowMenu(true, "Inspección de obra"), reasonOf("Borrar")], readySelector: ready.tooltip,
        readyText: texts.openSends }),
      sheet("Acciones de un borrador", "Reclamo", { readyText: "Copiar" }),
      sheet("Acciones de un dado de baja", "Relevamiento de obra", { route: deactivatedPath, readyText: "Reactivar" }),
      on("Copiar", { actions: [rowMenu(true, "Visita a cliente"), click("Copiar", "menuitem")], readySelector: ready.fields, readyText: "Copiar «Visita a cliente»",
        responses: listScreen({ extra: copyResponses() }) }),
      on("Dar de baja", { actions: [rowMenu(true, "Visita a cliente"), click("Dar de baja", "menuitem")], readySelector: ready.dialog, readyText: texts.openSendsValue,
        responses: listScreen({ extra: deactivateResponses() }) }),
      // «Reactivar» del ⋮ lleva al formulario con `?reactivate=1`, que abre ahí su diálogo (131).
      entry("Reactivar", { route: `${surveyPath}?reactivate=1`, responses: editorScreen({ extra: [api("POST", checkApi, reactivateCheck())] }),
        readySelector: ready.dialog, readyTexts: ["Próxima respuesta", "REL-000013"] }),
      on("Borrar", { actions: [rowMenu(true, "Reclamo"), click("Borrar", "menuitem")], readySelector: ready.dialog, readyText: "el prefijo REC queda reservado",
        responses: listScreen({ extra: removeResponses(rows.reclamo) }) }),
      recordsOnly,
      on("Quien solo ve respuestas: filtros", { responses: overviewScreen(), me: meRecordsOnly, actions: [click("Filtros de formularios")], readySelector: ready.dialog,
        readyText: "Estado" }),
      loading, failed,
    ];
  }
  const publishing = activeRows.map((item) => (item.id === rows.visita.id ? { ...item, publication: { state: "Publishing", versionNumber: 4 } } : item));
  const actionsOf = (name, form, extra = {}) => on(name, { actions: [rowMenu(false, form)], readySelector: ready.menu, ...extra });
  const reasonIn = (name, form, option, reason, extra = {}) => on(name, { actions: [rowMenu(false, form), reasonOf(option)], readySelector: ready.tooltip,
    readyText: reason, ...extra });
  return [
    on("Activos", { readyTexts: ["Visita a cliente", "1 dado de baja"] }),
    on("Estado: menú", { actions: [click("Estado")], readySelector: ready.listbox, readyText: "Dados de baja" }),
    on("Publicados", { route: `${formsPath}?status=Published`, readyText: "Entrega de pedido" }),
    on("Borradores", { route: `${formsPath}?status=Drafts`, readyText: "Reclamo" }),
    deactivated,
    on("Ordenar por abierto", { actions: [click(sortName)], readySelector: ready.dialog, readyText: "Columna" }),
    reasonIn("Acciones de un publicado", "Visita a cliente", "Borrar", texts.hasRecords),
    reasonIn("Acciones con envíos abiertos", "Inspección de obra", "Borrar", texts.openSends),
    actionsOf("Acciones de un borrador", "Reclamo", { readyText: "Copiar" }),
    reasonIn("Acciones de un dado de baja", "Relevamiento de obra", "Borrar", texts.hasRecords, { route: deactivatedPath }),
    reasonIn("Acciones mientras se publica", "Visita a cliente", "Dar de baja", texts.publishing, { responses: listScreen({ active: publishing }) }),
    actionsOf("Solo puede publicar", "Visita a cliente", { me: mePublishOnly, readyText: "Dar de baja" }),
    on("Solo lectura", { me: meReadOnly, readyTexts: ["Visita a cliente", "Versión 3"] }),
    recordsOnly,
    on("Quien solo ve respuestas: dados de baja", { route: deactivatedPath, responses: overviewScreen(), me: meRecordsOnly, readyTexts: ["Relevamiento de obra", "1 dado de baja"] }),
    on("Sin coincidencias", { route: `${formsPath}?search=mantenimiento`,
      responses: listScreen({ extra: [api("GET", formsApi, paged([]), 200, { query: { search: "mantenimiento" } })] }),
      readyText: "Ningún formulario coincide con los filtros." }),
    loading,
    on("Todavía no hay formularios", { responses: [counts(0, 0), api("GET", formsApi, paged([]))], readyText: "Todavía no hay formularios." }),
    failed,
    on("Sin permiso", { responses: [], me: meNoForms, readyText: "No tenés permiso" }),
  ];
}

/** FRM-Editor-Baja y M-FRM-Editor-Baja: la banda de un dado de baja, su ⓘ, el ⋮ y «Reactivar» con cada estado de la publicación. */
function editorStates(phone) {
  const on = (name, options) => entry(name, { route: surveyPath, responses: editorScreen(), ...options });
  const reactivateDialog = dialog("Reactivar «Relevamiento de obra»");
  const discardDialog = dialog("¿Descartar la publicación de la versión 3?");
  const openDetails = click(texts.details);
  const discard = click("Descartar esta publicación");
  // Después de descartar, la ficha vuelve a decir «De baja · versión 2», sin publicación (el back responde la descartada como Failed).
  const discarded = reactivating("Unconfirmed");
  discarded.unshift(api("GET", surveyApi, surveyDetail(), 200, { afterResponse: { method: "POST", path: `${surveyApi}/publications/pub-3/discard` } }),
    api("POST", `${surveyApi}/publications/pub-3/discard`, publicationOf("Failed")));
  const shared = {
    off: on("De baja", { readyTexts: ["De baja · versión 2", "Obra"] }),
    deprecated: on("Ya deprecado", { responses: editorScreen({ form: surveyDetail({ retirement: retirements.deprecated }) }), actions: [openDetails],
      readySelector: ready.dialog, readyText: texts.deprecatedAt }),
    details: on("El detalle", { actions: [openDetails], readySelector: ready.dialog, readyText: texts.lastExpires }),
    discardOpen: on("Reactivando: descartar la publicación", { responses: reactivating("Unconfirmed"), actions: [discard], readySelector: ready.dialog,
      readyText: texts.discardDeactivated }),
    discarded: on("Reactivando: descartada", { responses: discarded, actions: [discard, clickIn(discardDialog, "Descartar publicación")], readyText: texts.discarded }),
  };
  if (phone) {
    return [
      shared.off, shared.deprecated, shared.details,
      on("Acciones del formulario", { actions: [click("Acciones de Relevamiento de obra")], readySelector: ready.dialog, readyText: "Copiar" }),
      on("El motivo de Borrar apagado", { actions: [click("Acciones de Relevamiento de obra"), reasonOf("Borrar")], readySelector: ready.tooltip,
        readyText: texts.hasRecords }),
      on("Reactivar", { responses: editorScreen({ extra: [api("POST", checkApi, reactivateCheck())] }), actions: [click("Reactivar")], readySelector: ready.dialog,
        readyTexts: ["Próxima respuesta", "REL-000013"] }),
      on("Reactivando", { responses: reactivating("Publishing"), readyText: "Publicando la versión 3" }),
      on("Reactivando: sin confirmar", { responses: reactivating("Unconfirmed"), readyTexts: ["Sin confirmar · versión 3", "Descartar esta publicación"] }),
      shared.discardOpen, shared.discarded,
    ];
  }
  // «Reactivar» apagado: su motivo se abre con Enter, como el de una opción del ⋮.
  const reactivateReason = (name, state, reason, extra = {}) => on(name, { responses: reactivating(state, extra), actions: [reasonOf("Reactivar", "button")],
    readySelector: ready.tooltip, readyText: reason });
  // Reactivar sin éxito: la publicación aceptada (202) que la consulta da por fallida, con el aviso de la que empezó acá.
  const failedResponses = editorScreen({ extra: [
    api("GET", surveyApi, surveyDetail({ publication: publicationOf("Failed") }), 200, { afterResponse: { method: "POST", path: `${surveyApi}/publications` } }),
    api("POST", checkApi, reactivateCheck()), api("POST", `${surveyApi}/publications`, { publicationId: "pub-3", state: "Publishing" }, 202),
    api("GET", `${surveyApi}/publications/pub-3`, publicationOf("Failed")),
  ] });
  return [
    shared.off, shared.deprecated,
    on("Sin confirmar en WhatsApp", { responses: editorScreen({ form: surveyDetail({ retirement: retirements.uncertain }) }), readyText: "Sin confirmar en WhatsApp" }),
    on("No se pudo deprecar", { responses: editorScreen({ form: surveyDetail({ retirement: retirements.needsAttention }) }), readyText: "No se pudo deprecar en WhatsApp" }),
    shared.details,
    on("Acciones del formulario", { actions: [menu("Acciones de Relevamiento de obra"), reasonOf("Borrar")], readySelector: ready.tooltip, readyText: texts.hasRecords }),
    on("Con cambios", { actions: [click("General"), fill("Texto del botón final", "Enviar relevamiento"), reasonOf("Reactivar", "button")], readySelector: ready.tooltip,
      readyText: texts.unsavedChanges }),
    reactivateReason("Reactivando: publicando", "Publishing", texts.inProgress),
    reactivateReason("Reactivando: sin confirmar", "Unconfirmed", texts.unconfirmed),
    shared.discardOpen, shared.discarded,
    reactivateReason("Reactivando: necesita revisión", "NeedsReview", texts.needsReview, { flowName: "f_relevamiento_v3" }),
    on("Reactivando: no salió", { responses: failedResponses, actions: [click("Reactivar"), clickIn(reactivateDialog, "Reactivar con la versión 3")],
      readyTexts: [texts.failed, "No se pudo publicar la versión 3"] }),
  ];
}

// ── Los diálogos, desde el ⋮ de la fila ────────────────────────────────────────────────────────────────────────────────
const visitaApi = formApi(rows.visita.id);
/** Dar de baja «Visita a cliente»: lo que se lee al abrir y la ficha que se relee si no se sabe si salió. */
function deactivateResponses({ openSends = 2, extra = [] } = {}) {
  return [...extra, api("GET", `${visitaApi}/lifecycle`, { openSends, lastExpiresAtUtc: openSends ? "2026-10-25T21:40:00Z" : null, recordCount: 24, retirement: null }),
    api("GET", visitaApi, detail(rows.visita)), api("POST", `${visitaApi}/deactivation`, { deactivatedAtUtc: "2026-10-16T15:00:00Z" })];
}
/** Borrar desde la lista: lo que se lee al abrir (envíos abiertos, respuestas y retiro) y la ficha, con la versión con que borra. */
function removeResponses(item, extra = []) {
  const published = item.activeVersionNumber !== null;
  return [...extra, api("GET", `${formApi(item.id)}/lifecycle`, { openSends: 0, lastExpiresAtUtc: null, recordCount: 0,
    retirement: published ? retirements.pending : null }), api("GET", formApi(item.id), detail(item))];
}
/** Copiar «Visita a cliente»: el nombre y el prefijo que propone el servidor. */
function copyResponses(extra = []) {
  return [...extra, api("GET", `${visitaApi}/copy-proposal`, { name: "Visita a cliente (copia)", prefix: "VIS2" })];
}
const fromList = (form, option) => [menu(`Acciones de ${form}`), click(option, "menuitem")];

/** FRM-Dar-De-Baja: con y sin envíos abiertos, mientras lee, mientras da de baja y cuando no se sabe si salió y no salió. */
function deactivateStates() {
  const on = (name, options) => entry(name, { route: formsPath, actions: fromList("Visita a cliente", "Dar de baja"), readySelector: ready.dialog, ...options });
  const deactivate = dialog("Dar de baja «Visita a cliente»");
  const confirm = clickIn(deactivate, "Dar de baja");
  return [
    on("Con envíos abiertos", { responses: listScreen({ extra: deactivateResponses() }), readyText: texts.openSendsValue }),
    on("Sin envíos abiertos", { responses: listScreen({ extra: deactivateResponses({ openSends: 0 }) }), readyText: texts.noOpenSends }),
    on("Consultando", { responses: listScreen({ extra: deactivateResponses() }), readySelector: ready.skeleton,
      hang: { path: `${visitaApi}/lifecycle`, method: "GET" } }),
    on("Mientras se da de baja", { responses: listScreen({ extra: deactivateResponses() }), actions: [...fromList("Visita a cliente", "Dar de baja"), confirm],
      readySelector: ready.pending, hang: { path: `${visitaApi}/deactivation`, method: "POST" } }),
    // Un 500 no dice si salió: se relee la ficha, que sigue sin la baja, y el diálogo lo dice con su texto.
    on("No se pudo", { responses: listScreen({ extra: deactivateResponses({ extra: [api("POST", `${visitaApi}/deactivation`, unexpected(), 500)] }) }),
      actions: [...fromList("Visita a cliente", "Dar de baja"), confirm], readyText: texts.deactivateFailed }),
  ];
}

/** FRM-Reactivar-Eliminar: reactivar desde el editor del dado de baja; borrar un borrador y un publicado sin respuestas desde la lista. */
function reactivateRemoveStates() {
  const reactivate = (name, options) => entry(name, { route: surveyPath, actions: [click("Reactivar")], readySelector: ready.dialog, ...options });
  const withCheck = (check) => editorScreen({ extra: [api("POST", checkApi, check)] });
  const reactivateDialog = dialog("Reactivar «Relevamiento de obra»");
  const remove = (name, item, options) => entry(name, { route: formsPath, actions: fromList(item.name, "Borrar"), readySelector: ready.dialog,
    responses: listScreen({ active: item === rows.herramientas ? [...activeRows, rows.herramientas] : activeRows, extra: removeResponses(item) }), ...options });
  const removeDialog = dialog("¿Borrar «Reclamo»?");
  const reclamoApi = formApi(rows.reclamo.id);
  return [
    reactivate("Reactivar", { responses: withCheck(reactivateCheck()), readyTexts: ["Próxima respuesta", "REL-000013", "Reactivar con la versión 3"] }),
    reactivate("Reactivar con cambios", { responses: withCheck(reactivateCheck({ changes: [{ kind: "Changed", fieldId: "q-motivo", label: "Motivo de la demora" }] })),
      readyTexts: ["Cambiadas", "REL-000013"] }),
    reactivate("Comprobando", { responses: editorScreen(), readySelector: ready.pending, hang: { path: checkApi, method: "POST" } }),
    reactivate("Reactivar con algo que corregir", { responses: withCheck(reactivateCheck({ issues: [tooLongOption] })),
      readyText: `La opción «${longOption}»: hasta 30 caracteres; tiene ${longOption.length}.` }),
    reactivate("Reactivando", { responses: withCheck(reactivateCheck()), actions: [click("Reactivar"), clickIn(reactivateDialog, "Reactivar con la versión 3")],
      readySelector: ready.pending, hang: { path: `${surveyApi}/publications`, method: "POST" } }),
    remove("Borrar un borrador", rows.reclamo, { readyText: "el prefijo REC queda reservado" }),
    remove("Borrar un publicado", rows.herramientas, { readyTexts: ["el prefijo HER queda reservado", texts.removeWhatsApp] }),
    remove("Borrando", rows.reclamo, { actions: [...fromList("Reclamo", "Borrar"), clickIn(removeDialog, "Borrar")], readySelector: ready.pending,
      hang: { path: `${reclamoApi}?**`, method: "DELETE" } }),
    // Entre abrir y confirmar llegó un envío: el servidor responde 409 y la franja lo dice, con «Borrar» apagado.
    remove("No se pudo borrar", rows.reclamo, { actions: [...fromList("Reclamo", "Borrar"), clickIn(removeDialog, "Borrar")], readyText: texts.removeChanged,
      responses: listScreen({ extra: removeResponses(rows.reclamo, [api("DELETE", reclamoApi,
        problem(409, "Forms.Definition.HasOpenSends", "El formulario tiene envíos abiertos."), 409)]) }) }),
  ];
}

/** FRM-Copiar: lo que propone el servidor, el nombre vacío, el prefijo ocupado y mientras copia. */
function copyStates() {
  const copy = dialog("Copiar «Visita a cliente»");
  const on = (name, options) => entry(name, { route: formsPath, responses: listScreen({ extra: copyResponses() }), readySelector: ready.dialog, ...options });
  const open = fromList("Visita a cliente", "Copiar");
  const confirm = clickIn(copy, "Copiar");
  return [
    on("Copiar", { actions: open, readySelector: ready.fields, readyText: "Copiar «Visita a cliente»" }),
    on("Falta el nombre", { actions: [...open, fill("Nombre", "", { within: copy }), confirm], readyText: texts.required }),
    on("Prefijo ocupado", { actions: [...open, fill("Prefijo de numeración", "VIS", { within: copy }), confirm], readyText: texts.prefixTaken,
      responses: listScreen({ extra: copyResponses([api("POST", `${visitaApi}/copies`,
        problem(409, "Forms.Definition.PrefixTaken", "Another form already uses this prefix.", { errors: { prefix: ["Another form already uses this prefix."] } }), 409)]) }) }),
    on("Copiando", { actions: [...open, confirm], readySelector: ready.pending, hang: { path: `${visitaApi}/copies`, method: "POST" } }),
  ];
}

export const boardStates = {
  "FRM-Formularios-17": () => listStates(false), "M-FRM-Formularios-17": () => listStates(true),
  "FRM-Editor-Baja": () => editorStates(false), "M-FRM-Editor-Baja": () => editorStates(true),
  "FRM-Dar-De-Baja": deactivateStates, "FRM-Reactivar-Eliminar": reactivateRemoveStates, "FRM-Copiar": copyStates,
};

const appPath = (route) => `/src/test/etapa8VisualApp.html?${new URLSearchParams({ as: "visual-owner", route })}`;

export function buildGallery() {
  const cases = [];
  const pending = [];
  for (const [board, group] of galleryBoards) {
    for (const state of boardStates[board]()) {
      for (const width of boardWidths(board)) {
        const base = { id: caseId(board, state.name, width), group, board };
        if (state.pending) { pending.push({ ...base, viewport: viewports[width], label: state.name, reason: state.pending }); continue; }
        const app = { path: appPath(state.route), captureMode: "harness", site: "main", userFixture: "visual-owner", now: state.now ?? galleryNow,
          actions: state.actions, readySelector: state.readySelector,
          ...(state.readyText ? { readyText: state.readyText } : {}), ...(state.readyTexts ? { readyTexts: state.readyTexts } : {}),
          ...(state.hang ? { hang: state.hang } : {}),
          responses: [...shell(state.me ?? meOwner), ...state.responses] };
        cases.push({ ...base, state: state.name, stateKey: "estado", props: { estado: state.name }, viewport: viewports[width], label: state.name,
          captureExtent: "viewport", app });
      }
    }
  }
  return {
    version: 1, stage: "17", issuer: "http://localtest.me:5192",
    evidence: "E17 · Ciclo de vida y copiar: API y sesión ficticias para comparar con los siete tableros de la verificación (la lista con «Dados de baja» y el ⋮ de cada fila, el editor de un dado de baja con su ⓘ y «Reactivar», y los diálogos de dar de baja, reactivar, borrar y copiar); no acredita E2E ni el back.",
    cases, pending,
  };
}

export const galleryText = () => `${JSON.stringify(buildGallery(), null, 2)}\n`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(path.join(root, galleryFile), galleryText(), "utf8");
  console.info(`Escribí ${galleryFile}.`);
}
