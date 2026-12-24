// Galería de la E15 · Respuestas, planilla y Excel (scripts/capturas/etapa-15.json): los once tableros de la spec, a 1440,
// 390 y 320. La app se fotografía en el arnés visual con estas respuestas ficticias, armadas con los contratos del back y
// los datos de los tableros («Visita a cliente», versión 4, con 24 respuestas, y «Pedir repuesto», con «elegir varias» y los
// campos sellados de «Proveedores»); no acredita el back. `node scripts/galeria-etapa-15.mjs` vuelve a escribir el JSON;
// galeria-etapa-15.test.mjs comprueba que el archivo es el que sale de acá y que cada estado de cada tablero está una vez
// por ancho, como caso o pendiente con su motivo.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { boardWidths, caseId, meOf } from "./galeria-etapa-12.mjs";

export const galleryFile = "scripts/capturas/etapa-15.json";
export const galleryNow = "2026-10-15T20:00:00Z";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Los once tableros de la spec (15-respuestas.md), con su grupo: los M- se fotografían a 390 y a 320. */
export const galleryBoards = [
  ["FRM-Formularios-15", "formularios-15"], ["M-FRM-Formularios-15", "formularios-15"],
  ["FRM-Respuestas", "respuestas"], ["M-FRM-Respuestas", "respuestas"],
  ["FRM-Respuestas-Filtros", "respuestas-filtros"],
  ["FRM-Respuesta", "respuesta"], ["M-FRM-Respuesta", "respuesta"],
  ["FRM-Respuesta-Completa", "respuesta-completa"],
  ["FRM-Respuestas-Exportar", "exportar"],
  ["FRM-Tablero", "tablero"], ["M-FRM-Tablero", "tablero"],
];
const viewports = { 1440: { width: 1440, height: 900 }, 390: { width: 390, height: 844 }, 320: { width: 320, height: 844 } };

// ── Sesión ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const formsPermissions = ["forms.read", "forms.manage", "forms.publish"];
const recordsPermissions = ["formrecords.create", "formrecords.read", "formrecords.export"];
/** Lucía, Dueña de Grupo Delta, con los permisos de Formularios y de Respuestas que se pidan (por omisión, todos). */
export function meE15({ forms = formsPermissions, records = recordsPermissions } = {}) {
  const base = meOf();
  const organization = [...base.effectivePermissions.organization, ...forms, ...records];
  return { ...base, effectivePermissions: { ...base.effectivePermissions, organization }, permissions: organization };
}
const readOnly = meE15({ forms: ["forms.read"], records: ["formrecords.read"] });
const recordsOnly = meE15({ forms: [], records: ["formrecords.read"] });
const formsOnly = meE15({ forms: ["forms.read"], records: [] });
const noForms = meE15({ forms: [], records: [] });

// ── Respuestas de la API ───────────────────────────────────────────────────────────────────────────────────────────────
const api = (method, apiPath, body, status = 200, extra = {}) => ({ method, path: apiPath, status, ...(body === undefined ? {} : { body }), ...extra });
const problem = (status, code, detail) => ({ type: "about:blank", title: status === 404 ? "No encontrado" : status === 409 ? "Conflicto" : "Error",
  status, detail, code, traceId: "00-galeria-etapa-15-00" });
const paged = (items, totalCount = items.length, page = 1, pageSize = 10) => {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  return { items, page, pageSize, totalCount, totalPages, hasPrevious: page > 1, hasNext: page < totalPages };
};
const formsApi = "/api/organization/forms";
const shell = (me) => [api("GET", "/api/me", me), api("GET", "/api/organization/whatsapp/untaken", { customers: 0, internal: null })];

/** Identificadores con forma de GUID, como los manda el back: preguntas, respuestas, personas, empresas y opciones. */
const guid = (base, n) => `00000000-0000-4000-8000-${String(base + n).padStart(12, "0")}`;
const fieldGuid = (n) => guid(100_000, n);
export const recordGuid = (n) => guid(300_000, n);
const personGuid = (n) => guid(400_000, n);
const companyGuid = (n) => guid(500_000, n);
const optionGuid = (n) => guid(600_000, n);

// «Visita a cliente» (VIS), versión 4, y «Pedir repuesto» (REP), versión 2 (FRM-Respuestas).
export const visitFields = { cliente: fieldGuid(1), venta: fieldGuid(2), monto: fieldGuid(3), fallas: fieldGuid(4), observaciones: fieldGuid(5),
  contacto: fieldGuid(6), motivo: fieldGuid(7), fecha: fieldGuid(8) };
export const partFields = { fallas: fieldGuid(11), proveedor: fieldGuid(12), observaciones: fieldGuid(13) };
const cuitField = { id: guid(200_000, 1), key: "cuit", name: "CUIT" };
const termField = { id: guid(200_000, 2), key: "plazo_de_pago", name: "Plazo de pago" };

const column = (fieldId, label, type, extra = {}) => ({ key: `field:${fieldId}`, fieldId, label, type, retired: false, sortable: type !== "MultiChoice",
  decimals: null, catalogField: null, ...extra });
const sealedColumn = (fieldId, label, field) => ({ ...column(fieldId, `${label} · ${field.name}`, "Choice"), key: `field:${fieldId}:${field.key}`, catalogField: field });
export const visitColumns = {
  formName: "Visita a cliente", prefix: "VIS", activeVersionNumber: 4, versions: [4, 3], searchLabels: ["Observaciones"],
  columns: [column(visitFields.cliente, "Cliente", "Choice"), column(visitFields.venta, "¿Se concretó la venta?", "YesNo"),
    column(visitFields.monto, "Monto estimado", "Number", { decimals: 2 }), column(visitFields.motivo, "Motivo", "Choice"),
    column(visitFields.fallas, "Fallas", "MultiChoice"), column(visitFields.observaciones, "Observaciones", "LongText"),
    column(visitFields.contacto, "Contacto en el local", "ShortText", { retired: true })],
};
export const partColumns = {
  formName: "Pedir repuesto", prefix: "REP", activeVersionNumber: 2, versions: [2, 1], searchLabels: ["Observaciones"],
  columns: [column(partFields.fallas, "Fallas", "MultiChoice"), column(partFields.proveedor, "Proveedor", "Choice"),
    sealedColumn(partFields.proveedor, "Proveedor", cuitField), sealedColumn(partFields.proveedor, "Proveedor", termField),
    column(partFields.observaciones, "Observaciones", "LongText")],
};

const choice = (id, label, extra = {}) => ({ id, label, code: null, detail: null, value: null, catalogName: null, fields: [], ...extra });
const clientNames = ["Corralón El Puente", "Obra Centro", "Distribuidora Norte", "Ferretería Sur", "Ferretería Rosales", "Corralón San Martín",
  "Materiales del Oeste", "Obra Puerto Madero", "Sanitarios Belgrano", "Pinturería Rivadavia"];
const clients = Object.fromEntries(clientNames.map((label, index) => [label, choice(optionGuid(index + 1), label, { catalogName: "Clientes" })]));
const reasons = Object.fromEntries(["Venta nueva", "Reclamo", "Seguimiento"]
  .map((label, index) => [label, choice(optionGuid(21 + index), label, { catalogName: "Motivos de visita" })]));
const faults = Object.fromEntries(["Frío", "Ruido", "Puerta", "Luz"].map((label, index) => [label, choice(optionGuid(31 + index), label)]));
const sealed = (cuit, term) => [{ key: cuitField.key, name: cuitField.name, type: "Text", value: cuit, text: null },
  { key: termField.key, name: termField.name, type: "Text", value: term, text: null }];
const providerRows = [["Abrasivos del Sur", "PRV-0001", "30-71234567-1", "30 días"], ["Aceros Rosario", "PRV-0002", "30-70988123-4", "30 días"],
  ["Aislantes Norte", "PRV-0003", "33-71011223-9", "60 días"], ["Bulonera Central", "PRV-0004", "30-70345678-9", "15 días"]];
/** Una opción de «Proveedores»: con sus campos sellados (versión 2) o sin ellos (las de la versión 1, de antes de los campos). */
const provider = (label, withFields = true) => {
  const [, code, cuit, term] = providerRows.find(([name]) => name === label);
  const index = providerRows.findIndex(([name]) => name === label);
  return choice(optionGuid(41 + index), label, { code, catalogName: "Proveedores", fields: withFields ? sealed(cuit, term) : [] });
};

const text = (value) => ({ kind: "text", text: value });
const number = (value) => ({ kind: "number", number: value });
const yesNo = (value) => ({ kind: "bool", bool: value });
const day = (value) => ({ kind: "date", date: value });
const picked = (...choices) => ({ kind: "choices", choices });

const member = (n, name) => ({ kind: "Member", id: personGuid(n), name });
const people = { paula: member(1, "Paula Méndez"), florencia: member(2, "Florencia Fernández de la Fuente"), martin: member(3, "Martín Paz"),
  tomas: member(4, "Tomás Acosta"), lucia: member(6, "Lucía Fernández") };
const customer = { kind: "Contact", id: personGuid(5), name: "Marta Gil" };
const unknownPerson = { kind: "Member", id: null, name: null };
const companies = { delta: { id: companyGuid(1), name: "Delta S.A." }, norte: { id: companyGuid(2), name: "Delta Norte S.A." },
  sur: { id: companyGuid(3), name: "Delta Sur S.R.L." } };

// La primera página de «Visita a cliente» (hora local −3): número, recibida, versión, quién, empresas, cliente, venta, monto,
// motivo, fallas (sin la pregunta: no se pidió), observaciones y el contacto de la versión 3, retirado.
const visitData = [
  [130, "2026-10-15T19:20:00Z", 4, people.paula, [companies.delta], "Corralón El Puente", false, null, "Seguimiento", ["Frío"], "Pidieron presupuesto para la ampliación."],
  [129, "2026-10-15T14:47:00Z", 4, people.florencia, [companies.norte], "Obra Centro", true, "48000.00", "Venta nueva", ["Frío", "Ruido"], "Falta material en planta para la segunda etapa."],
  [128, "2026-10-14T20:02:00Z", 4, people.martin, [companies.delta, companies.sur], "Distribuidora Norte", true, "212000.00", "Venta nueva", ["Ruido"], "Firmaron el pedido de noviembre."],
  [127, "2026-10-14T12:30:00Z", 4, customer, [], "Ferretería Sur", false, "0.00", "Reclamo", ["Puerta"], "Reclamo por demora en la entrega."],
  [126, "2026-10-13T18:30:00Z", 4, people.tomas, [companies.delta], "Ferretería Rosales", true, "125500.00", "Venta nueva", ["Frío", "Ruido"], "Cerramos el pedido de octubre."],
  [125, "2026-10-13T17:10:00Z", 4, unknownPerson, [], "Obra Centro", false, null, "Seguimiento", undefined, "Revisión del avance de obra."],
  [124, "2026-10-13T15:20:00Z", 4, people.paula, [companies.delta], "Corralón El Puente", true, "96300.00", "Venta nueva", undefined, null],
  [123, "2026-10-13T14:04:00Z", 3, people.tomas, [companies.delta], "Ferretería Rosales", false, "0.00", "Seguimiento", undefined, null],
  [122, "2026-10-12T20:40:00Z", 3, people.martin, [companies.delta, companies.sur], "Distribuidora Norte", true, "54200.00", "Venta nueva", undefined, "Entrega parcial, falta un pallet.", "Juan Ortiz"],
  [121, "2026-10-12T13:02:00Z", 3, people.paula, [companies.delta], "Obra Centro", false, "15750.00", "Seguimiento", undefined, "Visita de rutina.", "Marta Gil"],
];
function visitRow([n, submittedAtUtc, versionNumber, respondent, rowCompanies, client, sale, amount, reason, chosenFaults, notes, contact]) {
  const values = {
    [visitFields.cliente]: picked(clients[client]), [visitFields.venta]: yesNo(sale), [visitFields.monto]: amount === null ? null : number(amount),
    [visitFields.motivo]: picked(reasons[reason]), [visitFields.observaciones]: notes === null ? null : text(notes),
    ...(chosenFaults ? { [visitFields.fallas]: picked(...chosenFaults.map((label) => faults[label])) } : {}),
    ...(contact ? { [visitFields.contacto]: text(contact) } : {}),
  };
  return { id: recordGuid(n), displayNumber: `VIS-000${n}`, versionNumber, submittedAtUtc, channel: "whatsapp", respondent, companies: rowCompanies, values };
}
export const visitRows = visitData.map(visitRow);

// «Pedir repuesto»: las de la versión 2 sellan el CUIT y el plazo del proveedor; las de la versión 1, no («—»).
const partData = [
  [18, "2026-10-15T13:12:00Z", 2, people.tomas, [companies.delta], ["Frío", "Ruido"], "Aceros Rosario", "Cambiar el compresor."],
  [17, "2026-10-14T19:40:00Z", 2, people.paula, [companies.delta], ["Ruido"], "Aislantes Norte", null],
  [16, "2026-10-14T12:05:00Z", 2, people.martin, [companies.sur], ["Puerta", "Frío", "Luz"], "Abrasivos del Sur", "Urgente: la cámara no enfría."],
  [15, "2026-10-13T15:30:00Z", 1, people.tomas, [companies.delta], ["Luz"], "Aceros Rosario", null],
  [14, "2026-10-12T21:15:00Z", 1, people.paula, [companies.delta], ["Frío"], "Aislantes Norte", "Se pidió el burlete."],
  [13, "2026-10-12T14:50:00Z", 1, people.florencia, [companies.norte], ["Puerta"], "Bulonera Central", null],
  [12, "2026-10-11T18:05:00Z", 1, people.martin, [companies.sur], ["Ruido", "Luz"], "Abrasivos del Sur", "Ruido en el ventilador."],
  [11, "2026-10-10T16:30:00Z", 1, people.tomas, [companies.delta], ["Frío"], "Aceros Rosario", null],
  [10, "2026-10-09T13:20:00Z", 1, people.paula, [companies.delta], ["Luz"], "Aislantes Norte", null],
  [9, "2026-10-08T19:45:00Z", 1, people.lucia, [companies.delta], ["Puerta", "Ruido"], "Bulonera Central", "Bisagra floja."],
];
function partRow([n, submittedAtUtc, versionNumber, respondent, rowCompanies, chosenFaults, providerName, notes]) {
  return {
    id: recordGuid(1000 + n), displayNumber: `REP-${String(n).padStart(6, "0")}`, versionNumber, submittedAtUtc, channel: "whatsapp", respondent,
    companies: rowCompanies,
    values: { [partFields.fallas]: picked(...chosenFaults.map((label) => faults[label])), [partFields.proveedor]: picked(provider(providerName, versionNumber === 2)),
      [partFields.observaciones]: notes === null ? null : text(notes) },
  };
}
export const partRows = partData.map(partRow);
/** Por el CUIT sellado, de la A a la Z: las que lo tienen primero y lo vacío al final. */
export const partRowsByCuit = [...partRows].sort((left, right) => {
  const cuitOf = (row) => row.values[partFields.proveedor].choices[0].fields.find((field) => field.key === "cuit")?.value ?? null;
  const [a, b] = [cuitOf(left), cuitOf(right)];
  return a === b ? 0 : a === null ? 1 : b === null ? -1 : a.localeCompare(b);
});
const clientOf = (row) => row.values[visitFields.cliente].choices[0].label;
export const visitRowsByClient = [...visitRows].sort((left, right) => clientOf(left).localeCompare(clientOf(right), "es"));
/** Las de «Motivo: Venta nueva» (todas de los últimos 7 días): lo que devuelve la búsqueda con esos filtros. */
export const isSale = (row) => row.values[visitFields.motivo].choices[0].label === "Venta nueva";

const formDetail = (id, name, prefix, version) => ({
  id, name, prefix, prefixLocked: true, audience: "Both", submitLabel: "Enviar", questions: [], titles: [],
  activeVersion: { id: `${id}-v${version}`, number: version, publishedAtUtc: "2026-10-08T17:20:00Z" }, publication: null, canManage: true, canPublish: true,
  hasConnectedNumber: true, modifiedAtUtc: "2026-10-08T17:20:00Z", modifiedBy: "Lucía Fernández", version,
});
const facetOption = (value, label, count) => ({ value, label, count, retired: false });
const companyFacet = { key: "company", hasMore: false, options: [facetOption(companies.delta.id, "Delta S.A.", 14), facetOption(companies.norte.id, "Delta Norte S.A.", 4),
  facetOption(companies.sur.id, "Delta Sur S.R.L.", 3)] };
const respondentFacet = { key: "respondent", hasMore: false, options: [[people.paula, 7], [people.tomas, 6], [people.florencia, 4], [people.lucia, 3],
  [people.martin, 2], [customer, 2]].map(([person, count]) => facetOption(`${person.kind}:${person.id}`, person.name, count)) };
const optionsFacet = (fieldId, entries, extra = {}) => ({ key: `field:${fieldId}`, hasMore: false,
  options: entries.map(([option, count]) => facetOption(option.id, option.label, count)), ...extra });
// «Cliente» tiene más opciones que las primeras de la faceta: se buscan en el servidor («Una pregunta del servidor»).
const clientFacetOptions = clientNames.map((label, index) => facetOption(clients[label].id, label, [6, 5, 4, 3, 2, 1, 1, 1, 1, 0][index]));

export const forms = {
  visita: {
    id: "f-visita", columns: visitColumns, rows: visitRows, total: 24, detail: formDetail("f-visita", "Visita a cliente", "VIS", 4),
    serverOptions: clientFacetOptions,
    facets: (total) => ({ total, dimensions: [companyFacet, respondentFacet,
      optionsFacet(visitFields.cliente, clientNames.slice(0, 5).map((label, index) => [clients[label], [6, 5, 4, 3, 2][index]]), { hasMore: true, answered: 24, unanswered: 0, notAsked: 0 }),
      optionsFacet(visitFields.motivo, [[reasons["Venta nueva"], 15], [reasons.Reclamo, 4], [reasons.Seguimiento, 4]], { answered: 23, unanswered: 1, notAsked: 0 }),
      optionsFacet(visitFields.fallas, [[faults.Luz, 12], [faults["Frío"], 8], [faults.Ruido, 8], [faults.Puerta, 5]], { answered: 18, unanswered: 2, notAsked: 4 })] }),
  },
  repuesto: {
    id: "f-repuesto", columns: partColumns, rows: partRows, total: 18, detail: formDetail("f-repuesto", "Pedir repuesto", "REP", 2),
    serverOptions: [],
    facets: (total) => ({ total, dimensions: [companyFacet, respondentFacet,
      optionsFacet(partFields.fallas, [[faults["Frío"], 7], [faults.Ruido, 6], [faults.Luz, 5], [faults.Puerta, 4]], { answered: 18, unanswered: 0, notAsked: 0 }),
      optionsFacet(partFields.proveedor, providerRows.map(([label], index) => [provider(label), [6, 5, 4, 3][index]]), { answered: 18, unanswered: 0, notAsked: 0 })] }),
  },
};
const recordsApi = (form) => `${formsApi}/${form.id}/records`;

/** La planilla: el formulario, sus columnas, las facetas (el total y las de la barra) y la búsqueda; las opciones del servidor. */
function sheet(form, { rows = form.rows, total = form.total, facetsTotal = form.total } = {}) {
  return [api("GET", `${formsApi}/${form.id}`, form.detail), api("GET", `${recordsApi(form)}/columns`, form.columns),
    api("POST", `${recordsApi(form)}/facets`, form.facets(facetsTotal)), api("POST", `${recordsApi(form)}/search`, paged(rows, total)),
    api("POST", `${recordsApi(form)}/facet-options`, paged(form.serverOptions, form.serverOptions.length, 1, 20))];
}

// ── El detalle de una respuesta (FRM-Respuesta, M-FRM-Respuesta y FRM-Respuesta-Completa) ─────────────────────────────────
const question = (fieldId, type, label, extra = {}) => ({ fieldId, type, label, maxLength: null, decimals: null, catalogFields: null, ...extra });
const visitQuestions = {
  4: [question(visitFields.cliente, "Choice", "Cliente"), question(visitFields.fecha, "Date", "Fecha de la visita"),
    question(visitFields.venta, "YesNo", "¿Se concretó la venta?"), question(visitFields.monto, "Number", "Monto estimado", { decimals: 2 }),
    question(visitFields.motivo, "Choice", "Motivo"), question(visitFields.fallas, "MultiChoice", "Fallas"),
    question(visitFields.observaciones, "LongText", "Observaciones", { maxLength: 500 })],
  3: [question(visitFields.cliente, "Choice", "Cliente"), question(visitFields.venta, "YesNo", "¿Se concretó la venta?"),
    question(visitFields.monto, "Number", "Monto estimado", { decimals: 2 }), question(visitFields.motivo, "Choice", "Motivo"),
    question(visitFields.observaciones, "LongText", "Observaciones", { maxLength: 500 }), question(visitFields.contacto, "ShortText", "Contacto en el local", { maxLength: 80 })],
};
const resultZone = { titleId: guid(700_000, 1), text: "Resultado de la visita", start: 2 };
const hoursBefore = (at, hours) => new Date(Date.parse(at) - hours * 3_600_000).toISOString().replace(".000Z", "Z");
const conversationOf = (row) => row.respondent.id
  ? { conversationId: `c-${row.respondent.id.slice(-6)}`, conversationInbox: row.respondent.kind === "Contact" ? "customers" : "internal" }
  : { conversationId: null, conversationInbox: null };
/** La respuesta como la devuelve el detalle: la forma de su versión, la fecha de la visita (la del día) y quién la mandó. */
export function visitDetail(n, sentHoursBefore = 4) {
  const row = visitRows.find((item) => item.id === recordGuid(n));
  const v4 = row.versionNumber === 4;
  return {
    ...row, formName: "Visita a cliente", questions: visitQuestions[row.versionNumber], titles: v4 ? [resultZone] : [],
    values: { ...row.values, ...(v4 ? { [visitFields.fecha]: day(hoursBefore(row.submittedAtUtc, 3).slice(0, 10)) } : {}) },
    sentBy: { name: "Lucía Fernández", atUtc: hoursBefore(row.submittedAtUtc, sentHoursBefore) }, ...conversationOf(row),
  };
}
export function partDetail(n) {
  const row = partRows.find((item) => item.id === recordGuid(1000 + n));
  return {
    ...row, formName: "Pedir repuesto",
    questions: [question(partFields.fallas, "MultiChoice", "Fallas"),
      question(partFields.proveedor, "Choice", "Proveedor", { catalogFields: row.versionNumber === 2 ? [cuitField, termField] : null }),
      question(partFields.observaciones, "LongText", "Observaciones", { maxLength: 500 })],
    titles: [], sentBy: { name: "Lucía Fernández", atUtc: hoursBefore(row.submittedAtUtc, 2) }, ...conversationOf(row),
  };
}
const navigation = (position, total, previousId, nextId) => ({ previousId: previousId ?? null, nextId: nextId ?? null, position, total });
/** Lo que pide una respuesta abierta: su detalle y la anterior y la siguiente con los filtros y el orden de la planilla. */
const reading = (form, record, nav) => [api("GET", `${recordsApi(form)}/${record.id}`, record), api("POST", `${recordsApi(form)}/${record.id}/navigation`, nav)];
const fullPage = (form, record, nav) => [api("GET", `${formsApi}/${form.id}`, form.detail), api("GET", `${recordsApi(form)}/columns`, form.columns), ...reading(form, record, nav)];

// Las cinco respuestas que se abren en los tableros: con su posición en la lista de la planilla.
const opened = {
  respuesta: [forms.visita, visitDetail(126, 7), navigation(2, 4, recordGuid(127), recordGuid(125))],
  primera: [forms.visita, visitDetail(130, 10), navigation(1, 4, null, recordGuid(129))],
  anterior: [forms.visita, visitDetail(123), navigation(8, 24, recordGuid(124), recordGuid(122))],
  varias: [forms.repuesto, partDetail(18), navigation(1, 18, null, recordGuid(1017))],
  enlace: [forms.visita, visitDetail(126, 7), navigation(5, 24, recordGuid(127), recordGuid(125))],
};

// ── El tablero ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// Cuántas llegaron cada día (21 días, 24 en total) y el monto de cada día; la última semana es la de la primera página.
const dailyCounts = [["2026-09-25", 1], ["2026-09-26", 1], ["2026-09-27", 0], ["2026-09-28", 1], ["2026-09-29", 2], ["2026-09-30", 1], ["2026-10-01", 0],
  ["2026-10-02", 1], ["2026-10-03", 2], ["2026-10-04", 0], ["2026-10-05", 2], ["2026-10-06", 1], ["2026-10-07", 0], ["2026-10-08", 1], ["2026-10-09", 1],
  ["2026-10-10", 0], ["2026-10-11", 0], ["2026-10-12", 2], ["2026-10-13", 4], ["2026-10-14", 2], ["2026-10-15", 2]];
const monthDays = { "2026-10-12": 69_950, "2026-10-13": 221_800, "2026-10-14": 212_000, "2026-10-15": 48_000 };
const earlierAmounts = [38_500, 61_200, 45_000, 87_300, 52_000, 74_900, 33_150, 91_400, 58_700, 66_000, 57_481];
export const amountTotal = 1_217_381;
const dailyAmounts = (() => {
  let earlier = 0;
  return dailyCounts.map(([start, count]) => {
    if (monthDays[start] !== undefined) return [start, monthDays[start]];
    if (count === 0) return [start, 0];
    return [start, earlierAmounts[earlier++]];
  });
})();
const money = (value) => value.toFixed(2);
const weekOf = (start) => {
  const date = new Date(`${start}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
};
const byWeek = (entries) => [...entries.reduce((weeks, [start, value]) => weeks.set(weekOf(start), (weeks.get(weekOf(start)) ?? 0) + value), new Map())];
const breakdown = (label, count, total, extra = {}) => ({ label, count, share: Math.round((count / total) * 10_000) / 10_000, sums: {}, sumShares: {}, kind: null, ...extra });
/** El tablero de «Visita a cliente» por día o por semana, como FRM-Tablero. */
export function visitDashboard(period = "Day") {
  const counts = period === "Week" ? byWeek(dailyCounts) : dailyCounts;
  const amounts = period === "Week" ? byWeek(dailyAmounts) : dailyAmounts;
  return {
    period, total: 24, buckets: counts.map(([start, count]) => ({ start, count })),
    numbers: [{ fieldId: visitFields.monto, label: "Monto estimado", decimals: 2, sum: money(amountTotal), average: "50724.21", min: "0.00", max: "212000.00",
      buckets: amounts.map(([start, total]) => ({ start, total: money(total) })) }],
    choices: [
      { fieldId: visitFields.venta, label: "¿Se concretó la venta?", type: "YesNo", catalogName: null, answered: 22,
        options: [breakdown("true", 14, 22), breakdown("false", 8, 22)], others: null },
      { fieldId: visitFields.motivo, label: "Motivo", type: "Choice", catalogName: "Motivos de visita", answered: 23,
        options: [breakdown("Venta nueva", 15, 23), breakdown("Reclamo", 4, 23), breakdown("Seguimiento", 4, 23)], others: null },
      { fieldId: visitFields.fallas, label: "Fallas", type: "MultiChoice", catalogName: null, answered: 18,
        options: [breakdown("Luz", 12, 18), breakdown("Frío", 8, 18), breakdown("Ruido", 8, 18), breakdown("Puerta", 5, 18)], others: null },
    ],
    respondents: [["Paula Méndez", 7], ["Tomás Acosta", 6], ["Florencia Fernández de la Fuente", 4], ["Lucía Fernández", 3], ["Martín Paz", 2]]
      .map(([name, count]) => breakdown(name, count, 24, { kind: "Member" })),
    respondentsOthers: breakdown("Otras", 2, 24),
  };
}
const emptyDashboard = { period: "Day", total: 0, buckets: [], numbers: [], choices: [], respondents: [], respondentsOthers: null };
const dashboardApi = (form) => `${recordsApi(form)}/dashboard`;
function dashboard(form, { board = visitDashboard(), facetsTotal = form.total } = {}) {
  return [api("GET", `${formsApi}/${form.id}`, form.detail), api("GET", `${recordsApi(form)}/columns`, form.columns),
    api("POST", `${recordsApi(form)}/facets`, form.facets(facetsTotal)), api("POST", dashboardApi(form), board),
    api("GET", `${formsApi}/${form.id}/dashboard-settings`, { hiddenCards: [], countBy: {} })];
}

// ── El listado (FRM-Formularios-15) ────────────────────────────────────────────────────────────────────────────────────
const last = (id, displayNumber, submittedAtUtc) => ({ id, displayNumber, submittedAtUtc });
export const listRows = [
  { id: "f-vehiculo", name: "Control de vehículo", prefix: "VEH", audience: "Employees", status: "Published", questionCount: 7, updatedAtUtc: "2026-10-12T20:40:00Z",
    activeVersionNumber: 2, publishedAtUtc: "2026-09-20T12:00:00Z", publication: { state: "Failed", versionNumber: 3 }, recordCount: 31,
    lastRecord: last(recordGuid(2031), "VEH-000031", "2026-10-12T21:05:00Z") },
  { id: "f-entrega", name: "Entrega de pedido", prefix: "ENT", audience: "Customers", status: "Published", questionCount: 5, updatedAtUtc: "2026-10-02T12:15:00Z",
    activeVersionNumber: 1, publishedAtUtc: "2026-10-02T12:15:00Z", publication: null, recordCount: 48, lastRecord: last(recordGuid(3048), "ENT-000048", "2026-10-14T13:05:00Z") },
  { id: "f-reclamo", name: "Reclamo", prefix: "REC", audience: "Customers", status: "Draft", questionCount: 4, updatedAtUtc: "2026-10-14T14:05:00Z",
    activeVersionNumber: null, publishedAtUtc: null, publication: null, recordCount: 0, lastRecord: null },
  { id: "f-visita", name: "Visita a cliente", prefix: "VIS", audience: "Employees", status: "Published", questionCount: 7, updatedAtUtc: "2026-10-08T17:20:00Z",
    activeVersionNumber: 4, publishedAtUtc: "2026-10-08T17:20:00Z", publication: null, recordCount: 24, lastRecord: last(recordGuid(130), "VIS-000130", "2026-10-15T19:20:00Z") },
];
const list = (rows = listRows, all = 4) => [api("GET", `${formsApi}/filter-counts`, { all }), api("GET", formsApi, paged(rows))];
const overview = (rows) => [api("GET", `${formsApi}/overview`, paged(rows.map(({ id, name, prefix, recordCount, lastRecord }) => ({ id, name, prefix, recordCount, lastRecord }))))];

// ── Acciones ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const dialog = (name) => ({ role: "dialog", name });
const click = (name, role = "button", extra = {}) => ({ type: "click", role, name, exact: true, ...extra });
const clickIn = (within, name, role = "button", extra = {}) => click(name, role, { within, ...extra });
/** La pieza para elegir por el rótulo: su nombre suma lo elegido («Fallas Todas»), así que se busca por una parte. */
const piece = (label, extra = {}) => ({ type: "click", role: "button", name: label, exact: false, ...extra });
const choose = (name) => ({ type: "click", role: "option", name, exact: false });
const menu = (name) => ({ type: "press", role: "button", name, exact: true, key: "Enter" });
const press = (role, name, key, extra = {}) => ({ type: "press", role, name, exact: true, key, ...extra });

const filtersDialog = dialog("Filtros");
const exportDialog = dialog("Exportar respuestas a Excel");
/** «Filtros»: con filtros aplicados, el botón suma la cantidad a su nombre («Filtros 1»). */
const openFilters = (phone, applied = 0) => [click(phone ? "Filtros de respuestas" : applied ? `Filtros ${applied}` : "Filtros")];
/** En «Filtros» de la compu, la pestaña de una dimensión y su pieza; en el teléfono, las piezas van apiladas en la hoja. */
const filterPiece = (phone, label) => [...openFilters(phone), ...(phone ? [] : [clickIn(filtersDialog, label, "tab")]), piece(label, { within: filtersDialog })];
const lastWeek = [piece("Recibida", { within: filtersDialog }), choose("Últimos 7 días")];
const salesOnly = [clickIn(filtersDialog, "Motivo", "tab"), piece("Motivo", { within: filtersDialog }), choose("Venta nueva")];
const recordSort = "Ordenar por: Recibida, más reciente primero";
const openExport = (phone) => phone ? [click("Acciones de Visita a cliente"), click("Exportar a Excel", "menuitem")] : [click("Exportar a Excel")];
const runExport = (phone) => [...openExport(phone), clickIn(exportDialog, "Exportar a Excel")];

// ── Estados ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const ready = { main: "main", dialog: '[role="dialog"]', listbox: '[role="listbox"]', menu: '[role="menu"]', firstLoad: '[data-slot="first-load"]',
  loading: '[role="status"][aria-label="Cargando…"]' };
const formsPath = "/org/formularios";
const recordsPath = (form, query = "") => `${formsPath}/${form.id}/respuestas${query}`;
const fullPath = (form, record) => `${formsPath}/${form.id}/respuestas/${record.id}/completa`;
const dashboardPath = (form, query = "") => `${formsPath}/${form.id}/tablero${query}`;
/** Un estado: su ruta, sus respuestas, sus pasos y lo que tiene que verse; `me` y `hang` si hacen falta. */
const state = (name, route, responses, actions, readySelector, extra = {}) => ({ ...extra, name, route, responses, actions, readySelector });
const searchFails = (form) => api("POST", `${recordsApi(form)}/search`, problem(500, "Errors.Unexpected", "Algo salió mal."), 500);
const hangSearch = (form) => ({ path: `${recordsApi(form)}/search`, method: "POST" });
const emptySheet = (form, facetsTotal) => sheet(form, { rows: [], total: 0, facetsTotal });
const visit = forms.visita;
const part = forms.repuesto;
const byClient = `?sort=${encodeURIComponent(`field:${visitFields.cliente}`)}`;
const byCuit = `?sort=${encodeURIComponent(`field:${partFields.proveedor}:cuit`)}`;
const versionThree = "?versions=3";

/** FRM-Formularios-15 y M-FRM-Formularios-15: el listado con «Respuestas», «Última respuesta» y «Recibida». */
function listStates(phone) {
  const base = (name, responses, actions, readySelector, extra = {}) => state(name, formsPath, responses, actions, readySelector, extra);
  const loading = base("Cargando", [api("GET", `${formsApi}/filter-counts`, { all: 4 })], [], '[role="status"]', { hang: { path: `${formsApi}?**`, method: "GET" } });
  const failed = base("No se pudo cargar", [api("GET", `${formsApi}/filter-counts`, { all: 4 }), api("GET", formsApi, problem(500, "Errors.Unexpected", "Algo salió mal."), 500)], [],
    ready.main, { readyText: "No pudimos cargar los formularios." });
  const sortOpen = (name) => base(name, list(), [click(phone ? "Filtros de formularios" : "Ordenar por: Formulario, de la A a la Z")], ready.dialog, { readyText: "Columna" });
  if (phone) {
    return [
      base("Lista", list(), [], ready.main, { readyTexts: ["Visita a cliente", "Versión 4"] }),
      base("Filtros", list(), [click("Filtros de formularios")], ready.dialog, { readyText: "Estado" }),
      loading, failed, sortOpen("Ordenar por"),
    ];
  }
  const publishing = listRows.map((row) => row.id === "f-visita" ? { ...row, activeVersionNumber: 3, publication: { state: "Publishing", versionNumber: 4 } } : row);
  return [
    base("Lista", list(), [], ready.main, { readyTexts: ["Visita a cliente", "Versión 4"] }),
    base("Estado: menú", list(), [click("Estado")], ready.listbox, { readyText: "Publicados" }),
    state("Publicados", `${formsPath}?status=Published`, list(listRows.filter((row) => row.status === "Published")), [], ready.main, { readyText: "Entrega de pedido" }),
    state("Borradores", `${formsPath}?status=Drafts`, list(listRows.filter((row) => row.status === "Draft")), [], ready.main, { readyText: "Reclamo" }),
    sortOpen("Ordenar por abierto"),
    state("Ordenado por Respuestas", `${formsPath}?sort=-recordCount`, list([...listRows].sort((left, right) => right.recordCount - left.recordCount)), [], ready.main,
      { readyText: "Ordenar por: Respuestas" }),
    base("Publicando", list(publishing), [], ready.main, { readyText: "Publicando la versión 4" }),
    base("Solo lectura", list(), [], ready.main, { readyText: "Visita a cliente", me: readOnly }),
    base("Quien solo ve respuestas", overview(listRows.filter((row) => row.status === "Published")), [], ready.main, { readyText: "Visita a cliente", me: recordsOnly }),
    state("Sin coincidencias", `${formsPath}?search=inspeccion`, list([]), [], ready.main, { readyText: "Ningún formulario coincide" }),
    loading,
    base("Todavía no hay formularios", list([], 0), [], ready.main, { readyText: "Todavía no hay formularios." }),
    failed,
    base("Sin permiso", [], [], ready.main, { readyText: "No tenés permiso", me: noForms }),
  ];
}

/** FRM-Respuestas: la planilla de «Visita a cliente» y la de «Pedir repuesto», con sus menús, sus órdenes y sus avisos. */
function recordsStates() {
  const base = (name, responses, actions, readySelector, extra = {}) => state(name, recordsPath(visit), responses, actions, readySelector, extra);
  return [
    base("Planilla", [...sheet(visit), api("POST", `${formsApi}/documents/facets`, { total: 0, states: [], forms: [], companies: [] })], [], ready.main,
      { readyTexts: ["VIS-000130", "Marta Gil", "Sin respuesta"] }),
    base("Columnas", sheet(visit), [click("Columnas")], ready.listbox, { readyText: "Contacto en el local" }),
    base("Empresa: menú", sheet(visit), [click("Empresa")], ready.listbox, { readyText: "Todas las empresas" }),
    base("Ordenar por abierto", sheet(visit), [click(recordSort)], ready.dialog, { readyText: "Columna" }),
    state("Con filtros", recordsPath(visit, byClient), sheet(visit, { rows: visitRowsByClient.filter(isSale), total: visitRows.filter(isSale).length }),
      [...openFilters(false), ...lastWeek, ...salesOnly, press("tab", "Motivo", "Escape", { within: filtersDialog })], ready.main,
      { readyTexts: ["Recibida: últimos 7 días", "Motivo: Venta nueva"] }),
    state("Ordenada por Cliente", recordsPath(visit, byClient), sheet(visit, { rows: visitRowsByClient }), [], ready.main,
      { readyText: "Ordenar por: Cliente, de la A a la Z" }),
    state("Elegir varias y campos", recordsPath(part), sheet(part), [], ready.main, { readyTexts: ["REP-000018", "30-70988123-4", "Frío, Ruido"] }),
    state("Ordenada por un dato del catálogo", recordsPath(part, byCuit), sheet(part, { rows: partRowsByCuit }), [], ready.main,
      { readyText: "Ordenar por: Proveedor · CUIT, de la A a la Z" }),
    base("Elegir varias: el filtro", sheet(visit), filterPiece(false, "Fallas"), ready.listbox, { readyText: "Puerta" }),
    state("Elegir varias y campos: columnas", recordsPath(part), sheet(part), [click("Columnas")], ready.listbox, { readyText: "Proveedor · Plazo de pago" }),
    { name: "Vuelve a leer", pending: "La planilla atenuada mientras relee necesita que la primera búsqueda responda y la segunda quede colgada; el arnés cuelga todos los pedidos a una ruta (`hang`) o ninguno, y la primera carga quedaría en «Cargando». Se ve en el recorrido y en FormRecordsPage.test.tsx (tabla-relee)." },
    base("Cargando", sheet(visit), [], ready.firstLoad, { hang: hangSearch(visit) }),
    base("Todavía no hay respuestas", emptySheet(visit, 0), [], ready.main, { readyText: "Todavía no llegaron respuestas." }),
    state("Sin coincidencias", recordsPath(visit, versionThree), emptySheet(visit, 24), [], ready.main, { readyText: "Ninguna respuesta coincide con los filtros." }),
    base("No se pudo cargar", [searchFails(visit), ...sheet(visit)], [], ready.main, { readyText: "No pudimos cargar las respuestas." }),
    // La primera búsqueda responde; la que sale al ordenar por «Cliente» falla, y siguen las filas de antes.
    base("No se pudo actualizar", [{ ...searchFails(visit), afterResponse: { method: "POST", path: `${recordsApi(visit)}/search` } }, ...sheet(visit)],
      [click("Cliente")], ready.main, { readyText: "No pudimos actualizar las respuestas. Siguen las de antes." }),
    base("Sin permiso", [], [], ready.main, { readyText: "No tenés permiso", me: formsOnly }),
    base("Sin permiso para exportar", sheet(visit), [], ready.main, { readyTexts: ["VIS-000130", "Marta Gil"], me: readOnly }),
  ];
}

/** M-FRM-Respuestas: las tarjetas del teléfono, la hoja de «Filtros», «Ordenar por» y «Exportar a Excel» desde el ⋮. */
function phoneRecordsStates() {
  const base = (name, responses, actions, readySelector, extra = {}) => state(name, recordsPath(visit), responses, actions, readySelector, extra);
  return [
    base("Respuestas", sheet(visit), [], ready.main, { readyTexts: ["VIS-000130", "24 respuestas"] }),
    base("Filtros", sheet(visit), openFilters(true), ready.dialog, { readyText: "Versión del formulario" }),
    base("Filtros: una pregunta", sheet(visit), filterPiece(true, "Fallas"), ready.listbox, { readyText: "Puerta" }),
    base("Filtros: una pregunta del servidor", sheet(visit), filterPiece(true, "Cliente"), ready.listbox, { readyText: "Pinturería Rivadavia" }),
    base("Con filtros", sheet(visit, { rows: visitRows.filter(isSale), total: visitRows.filter(isSale).length }),
      [...filterPiece(true, "Motivo"), choose("Venta nueva"), clickIn(filtersDialog, "Listo")], ready.main, { readyTexts: ["Motivo: Venta nueva", "5 de 24 respuestas"] }),
    base("Ordenar por", sheet(visit), [click(recordSort)], ready.dialog, { readyText: "Columna" }),
    base("Más acciones", sheet(visit), [click("Acciones de Visita a cliente")], ready.dialog, { readyText: "Exportar a Excel" }),
    base("Exportar", sheet(visit), openExport(true), ready.dialog, { readyText: "Exportar respuestas a Excel" }),
    base("Exportado", [exported(visit), ...sheet(visit)], runExport(true), ready.main, { readyText: `Se descargó «${exportFileName(visit)}».` }),
    base("Cargando", sheet(visit), [], ready.firstLoad, { hang: hangSearch(visit) }),
    base("Todavía no hay respuestas", emptySheet(visit, 0), [], ready.main, { readyText: "Todavía no llegaron respuestas." }),
    state("Sin coincidencias", recordsPath(visit, versionThree), emptySheet(visit, 24), [], ready.main, { readyText: "Ninguna respuesta coincide con los filtros." }),
    base("No se pudo cargar", [searchFails(visit), ...sheet(visit)], [], ready.main, { readyText: "No pudimos cargar las respuestas." }),
    base("Sin permiso", [], [], ready.main, { readyText: "No tenés permiso", me: formsOnly }),
  ];
}

/** FRM-Respuestas-Filtros: «Filtros» de la compu, con una pestaña por dimensión, las opciones de la faceta y las del servidor. */
function filtersStates() {
  const base = (name, responses, actions, readySelector, extra = {}) => state(name, recordsPath(visit), responses, actions, readySelector, extra);
  const facetOptionsApi = `${recordsApi(visit)}/facet-options`;
  const serverClient = filterPiece(false, "Cliente");
  return [
    base("Filtros", sheet(visit), openFilters(false), ready.dialog, { readyText: "Todas las fechas" }),
    base("Una pregunta con opciones", sheet(visit), filterPiece(false, "Motivo"), ready.listbox, { readyText: "Seguimiento" }),
    base("Una pregunta del servidor", sheet(visit), serverClient, ready.listbox, { readyText: "Pinturería Rivadavia" }),
    base("Del servidor: buscando", sheet(visit), serverClient, ready.listbox, { hang: { path: facetOptionsApi, method: "POST" } }),
    // La lista llega al abrir; lo que se busca después ya no coincide con ninguna.
    base("Del servidor: ninguna coincide", [api("POST", facetOptionsApi, paged([], 0, 1, 20), 200, { afterResponse: { method: "POST", path: facetOptionsApi } }), ...sheet(visit)],
      [...serverClient, { type: "fill", role: "combobox", name: "Buscar en Cliente", value: "Zárate", exact: true }], ready.listbox, { readyText: "Ninguna opción coincide" }),
    base("Con filtros aplicados", sheet(visit, { rows: visitRows.filter(isSale), total: visitRows.filter(isSale).length }),
      [...openFilters(false), ...lastWeek, ...salesOnly], ready.dialog, { readyText: "Últimos 7 días" }),
    state("Ninguna coincide", recordsPath(visit, versionThree), emptySheet(visit, 24), openFilters(false, 1), ready.dialog,
      { readyText: "Ninguna respuesta coincide con los filtros." }),
  ];
}

/** FRM-Respuesta: la vista rápida, al costado de la planilla (`?respuesta=`). */
function quickViewStates() {
  const base = (name, [form, record, nav], actions, readySelector, extra = {}) => state(name, recordsPath(form, `?respuesta=${record.id}`),
    [...reading(form, record, nav), ...sheet(form)], actions, readySelector, extra);
  const [form, record] = opened.respuesta;
  const recordApi = `${recordsApi(form)}/${record.id}`;
  return [
    base("Respuesta", opened.respuesta, [], ready.dialog, { readyTexts: ["VIS-000126", "2 de 4", "Ferretería Rosales"] }),
    base("Actividad", opened.respuesta, [click("Actividad", "tab")], ready.dialog, { readyText: "Al recibirla" }),
    base("La primera de la lista", opened.primera, [], ready.dialog, { readyTexts: ["VIS-000130", "1 de 4"] }),
    base("De una versión anterior", opened.anterior, [], ready.dialog, { readyTexts: ["Versión 3", "8 de 24"] }),
    base("Elegir varias y campos", opened.varias, [], ready.dialog, { readyTexts: ["REP-000018", "30-70988123-4"] }),
    base("Una zona plegada", opened.respuesta, [click("Plegar Resultado de la visita")], ready.dialog, { readyText: "5 de 5 respondidas" }),
    base("Cargando", opened.respuesta, [], `${ready.dialog} ${ready.loading}`, { hang: { path: recordApi, method: "GET" } }),
    state("No encontramos esa respuesta", recordsPath(form, `?respuesta=${record.id}`),
      [api("GET", recordApi, problem(404, "Forms.Record.NotFound", "No encontramos esa respuesta."), 404),
        api("POST", `${recordApi}/navigation`, problem(404, "Forms.Record.NotFound", "No encontramos esa respuesta."), 404), ...sheet(form)],
      [], ready.dialog, { readyText: "No encontramos esta respuesta." }),
  ];
}

/** FRM-Respuesta-Completa y M-FRM-Respuesta: la respuesta en su pantalla (`/completa`), con la actividad debajo. */
function fullPageStates(phone) {
  const base = (name, [form, record, nav], actions, readySelector, extra = {}) => state(name, fullPath(form, record), fullPage(form, record, nav), actions, readySelector, extra);
  const [form, record, nav] = opened.respuesta;
  const recordApi = `${recordsApi(form)}/${record.id}`;
  const notFound = problem(404, "Forms.Record.NotFound", "No encontramos esa respuesta.");
  const loading = base("Cargando", opened.respuesta, [], ready.loading, { hang: { path: recordApi, method: "GET" } });
  const missing = state("No encontramos esa respuesta", fullPath(form, record),
    [api("GET", recordApi, notFound, 404), api("POST", `${recordApi}/navigation`, notFound, 404), api("GET", `${formsApi}/${form.id}`, form.detail),
      api("GET", `${recordsApi(form)}/columns`, form.columns)], [], ready.main, { readyText: "No encontramos esta respuesta." });
  const shared = [
    base("Respuesta", opened.respuesta, [], ready.main, { readyTexts: ["VIS-000126", "2 de 4", "Ferretería Rosales"] }),
    base("De una versión anterior", opened.anterior, [], ready.main, { readyTexts: ["Versión 3", "8 de 24"] }),
    base("Elegir varias y campos", opened.varias, [], ready.main, { readyTexts: ["REP-000018", "30-70988123-4"] }),
    base("Una zona plegada", opened.respuesta, [click("Plegar Resultado de la visita")], ready.main, { readyText: "5 de 5 respondidas" }),
    loading, missing,
  ];
  if (phone) {
    return [shared[0],
      base("La actividad", [form, record, nav], [{ type: "scroll", role: "heading", name: "Actividad", exact: true, block: "start" }], ready.main, { readyText: "Al recibirla" }),
      base("La primera de la lista", opened.primera, [], ready.main, { readyTexts: ["VIS-000130", "1 de 4"] }),
      ...shared.slice(1)];
  }
  return [shared[0], shared[1], base("Abierta desde un enlace", opened.enlace, [], ready.main, { readyTexts: ["VIS-000126", "5 de 24"] }), ...shared.slice(2)];
}

/** «Exportar a Excel»: el archivo que baja, con el nombre que dice el diálogo. */
export const exportFileName = (form) => `${form.columns.formName}-${galleryNow.slice(0, 10)}.xlsx`;
const xlsxType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
function exported(form) {
  const name = exportFileName(form);
  return api("POST", `${recordsApi(form)}/export`, undefined, 200, { rawBody: "PK", contentType: xlsxType,
    headers: { "Content-Disposition": `attachment; filename="${name}"; filename*=UTF-8''${encodeURIComponent(name)}` } });
}

/** FRM-Respuestas-Exportar: el diálogo de la compu, con «Columnas», el tope, mientras exporta, lo bajado y sus avisos. */
function exportStates() {
  const base = (name, responses, actions, readySelector, extra = {}) => state(name, recordsPath(visit), responses, actions, readySelector, extra);
  const exportApi = `${recordsApi(visit)}/export`;
  // Por su nombre entero («Columnas» y lo elegido): por una parte también coincide la ⓘ, «Más información sobre Columnas».
  const columnsPiece = clickIn(exportDialog, "Columnas Todas las preguntas");
  const hiddenNotes = `?columns=${encodeURIComponent(`field:${visitFields.observaciones}`)}`;
  return [
    base("Exportar", sheet(visit), openExport(false), ready.dialog, { readyTexts: ["Exportar respuestas a Excel", exportFileName(visit)] }),
    base("Columnas abierta", sheet(visit), [...openExport(false), columnsPiece], ready.listbox, { readyText: "Solo las visibles" }),
    state("Solo las columnas visibles", recordsPath(visit, hiddenNotes), sheet(visit), [...openExport(false), columnsPiece, choose("Solo las visibles")], ready.dialog,
      { readyText: "Solo las visibles" }),
    base("Más de 10.000", sheet(visit, { total: 12_480 }), openExport(false), ready.dialog, { readyText: "12.480" }),
    base("Exportando", sheet(visit), runExport(false), ready.dialog, { readyText: "Exportando…", hang: { path: exportApi, method: "POST" } }),
    base("Exportado", [exported(visit), ...sheet(visit)], runExport(false), ready.main, { readyText: `Se descargó «${exportFileName(visit)}».` }),
    base("Ya hay una exportación en curso", [api("POST", exportApi, problem(409, "Forms.RecordExport.Busy", "Ya tenés una exportación en curso. Esperá a que termine."), 409),
      ...sheet(visit)], runExport(false), ready.dialog, { readyText: "Ya tenés una exportación en curso." }),
    base("No se pudo exportar", [api("POST", exportApi, problem(503, "Forms.RecordExport.TimedOut", "No pudimos armar el archivo. Probá de nuevo."), 503),
      ...sheet(visit)], runExport(false), ready.dialog, { readyText: "No pudimos armar el archivo. Probá de nuevo." }),
    state("Elegir varias y campos", recordsPath(part), sheet(part), [click("Exportar a Excel")], ready.dialog,
      { readyTexts: ["Exportar respuestas a Excel", exportFileName(part)] }),
  ];
}

/** FRM-Tablero y M-FRM-Tablero: el tablero de «Visita a cliente», por día y por semana, con sus tarjetas. */
function dashboardStates(phone) {
  const base = (name, responses, actions, readySelector, extra = {}) => state(name, dashboardPath(visit), responses, actions, readySelector, extra);
  const grid = '[data-slot="dashboard-grid"]';
  const cardMenu = (title) => menu(`Acciones de ${title}`);
  const asTable = (title) => [cardMenu(title), click("Ver como tabla", "menuitem")];
  const shared = {
    day: base("Por día", dashboard(visit), [], grid, { readyTexts: ["Cuántas llegaron, por día", "1.217.381,00"] }),
    tip: base("Una barra: su cartel", dashboard(visit), [press("list", "Cuántas llegaron, por día", "ArrowLeft")], '[data-slot="dashboard-bar-tip"]'),
    menu: base("Una tarjeta: menú", dashboard(visit), [cardMenu("Fallas")], phone ? ready.dialog : ready.menu, { readyText: "Ver como tabla" }),
    table: base("Una tarjeta como tabla", dashboard(visit), asTable("Fallas"), grid, { readyText: "Opción" }),
    empty: base("Sin respuestas", dashboard(visit, { board: emptyDashboard, facetsTotal: 0 }), [], ready.main, { readyText: "Todavía no hay respuestas" }),
  };
  if (phone) return [shared.day, shared.tip, shared.menu, shared.table, shared.empty];
  return [
    shared.day, shared.tip,
    base("Por semana", [api("POST", dashboardApi(visit), visitDashboard("Week"), 200, { afterResponse: { method: "POST", path: dashboardApi(visit) } }), ...dashboard(visit)],
      [click("Semana")], grid, { readyText: "Cuántas llegaron, por semana" }),
    shared.menu, shared.table,
    base("La tabla, ordenada por persona", dashboard(visit), [...asTable("Quién cargó"), click("Persona")], grid, { readyText: "Persona" }),
    base("Agregar gráfico: menú", dashboard(visit), [menu("Agregar gráfico")], ready.menu, { readyText: "Volver al automático" }),
    shared.empty,
    state("Ninguna coincide", dashboardPath(visit, versionThree), dashboard(visit, { board: emptyDashboard }), [], ready.main,
      { readyText: "Ninguna respuesta con estos filtros" }),
    base("Cargando", dashboard(visit), [], '[data-slot="dashboard-loading"]', { hang: { path: dashboardApi(visit), method: "POST" } }),
  ];
}

export const boardStates = {
  "FRM-Formularios-15": () => listStates(false), "M-FRM-Formularios-15": () => listStates(true),
  "FRM-Respuestas": recordsStates, "M-FRM-Respuestas": phoneRecordsStates,
  "FRM-Respuestas-Filtros": filtersStates,
  "FRM-Respuesta": quickViewStates, "M-FRM-Respuesta": () => fullPageStates(true),
  "FRM-Respuesta-Completa": () => fullPageStates(false),
  "FRM-Respuestas-Exportar": exportStates,
  "FRM-Tablero": () => dashboardStates(false), "M-FRM-Tablero": () => dashboardStates(true),
};

const appPath = (route) => `/src/test/etapa8VisualApp.html?${new URLSearchParams({ as: "visual-owner", route })}`;

export function buildGallery() {
  const cases = [];
  const pending = [];
  for (const [board, group] of galleryBoards) {
    for (const entry of boardStates[board]()) {
      for (const width of boardWidths(board)) {
        const base = { id: caseId(board, entry.name, width), group, board };
        if (entry.pending) { pending.push({ ...base, viewport: viewports[width], label: entry.name, reason: entry.pending }); continue; }
        const app = { path: appPath(entry.route), captureMode: "harness", site: "main", userFixture: "visual-owner", now: galleryNow,
          actions: entry.actions, readySelector: entry.readySelector,
          ...(entry.readyText ? { readyText: entry.readyText } : {}), ...(entry.readyTexts ? { readyTexts: entry.readyTexts } : {}),
          ...(entry.hang ? { hang: entry.hang } : {}),
          responses: [...shell(entry.me ?? meE15()), ...entry.responses] };
        cases.push({ ...base, state: entry.name, stateKey: "estado", props: { estado: entry.name }, viewport: viewports[width], label: entry.name,
          captureExtent: "viewport", app });
      }
    }
  }
  return {
    version: 1, stage: "15", issuer: "http://localtest.me:5192",
    evidence: "E15 · Respuestas, planilla y Excel: API y sesión ficticias para comparar con los once tableros de la spec (lista, planilla, filtros, respuesta, pantalla completa, exportar y tablero, con sus teléfonos); no acredita E2E ni el back.",
    cases, pending,
  };
}

export const galleryText = () => `${JSON.stringify(buildGallery(), null, 2)}\n`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(path.join(root, galleryFile), galleryText(), "utf8");
  console.info(`Escribí ${galleryFile}.`);
}
