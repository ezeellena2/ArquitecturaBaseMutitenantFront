// Galería de la E16 · Datos de las personas y filtros (scripts/capturas/etapa-16.json): los siete tableros de la verificación y
// sus teléfonos, a 1440, 390 y 320. La app se fotografía en el arnés visual con estas respuestas ficticias, armadas con los
// contratos del back y los datos de los tableros («Zona», de «Zonas», y «Sucursal»; seis personas, dos sin «Zona»; «Proveedores a
// consultar» de «Visita a cliente», con «Zona según quien lo recibe»); no acredita el back. Los campos de «Proveedores» salen de la
// galería de la E13 con su papel, la planilla de la E15 con la subcolumna de un filtro y los chats de la E14 con el motivo de no
// poder mandar. `node scripts/galeria-etapa-16.mjs` vuelve a escribir el JSON; galeria-etapa-16.test.mjs comprueba que el archivo
// es el que sale de acá y que cada estado de cada tablero está una vez por ancho, como caso o pendiente con su motivo.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { boardWidths, caseId, meOf } from "./galeria-etapa-12.mjs";
import { boardStates as catalogStates13, galleryNow as now13, fieldKey, proveedores, providerItems } from "./galeria-etapa-13.mjs";
import { boardStates as recordsStates15, forms as forms15, galleryNow as now15, meE15, partColumns, partFields, partRows, visitFields } from "./galeria-etapa-15.mjs";

export const galleryFile = "scripts/capturas/etapa-16.json";
/** La hora de los chats y del editor (la de la galería de la E14): la ventana de Tomás sigue abierta. */
export const galleryNow = "2026-10-15T14:00:00Z";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Los siete tableros de la verificación (backlog, «Verificación de la etapa 16») y sus teléfonos; no hay M-FRM-Publicar-16. */
export const galleryBoards = [
  ["FRM-Datos-Personas", "datos-personas"], ["M-FRM-Datos-Personas", "datos-personas"],
  ["FRM-Usuario-Datos", "usuario-datos"], ["M-FRM-Usuario-Datos", "usuario-datos"],
  ["FRM-Catalogo-16", "catalogo-16"], ["M-FRM-Catalogo-16", "catalogo-16"],
  ["FRM-Editor-16", "editor-16"], ["M-FRM-Editor-16", "editor-16"],
  ["FRM-Publicar-16", "publicar-16"],
  ["WA-Chats-Formulario-16", "chats-formulario-16"], ["M-WA-Chats-Formulario-16", "chats-formulario-16"],
  ["FRM-Respuestas-16", "respuestas-16"], ["M-FRM-Respuestas-16", "respuestas-16"],
];
const viewports = { 1440: { width: 1440, height: 900 }, 390: { width: 390, height: 844 }, 320: { width: 320, height: 844 } };

// ── Respuestas de la API ───────────────────────────────────────────────────────────────────────────────────────────────
const api = (method, apiPath, body, status = 200, extra = {}) => ({ method, path: apiPath, status, ...(body === undefined ? {} : { body }), ...extra });
const problem = (status, code, detail, extra = {}) => ({ type: "about:blank", title: status === 409 ? "Conflicto" : "Error", status, detail, code,
  traceId: "00-galeria-etapa-16-00", ...extra });
const paged = (items, totalCount = items.length, page = 1, pageSize = 10) => {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  return { items, page, pageSize, totalCount, totalPages, hasPrevious: page > 1, hasNext: page < totalPages };
};
const shell = (me) => [api("GET", "/api/me", me), api("GET", "/api/organization/whatsapp/untaken", { customers: 0, internal: null })];
const formsApi = "/api/organization/forms";
const catalogsApi = `${formsApi}/catalogs`;
export const personDataApi = `${formsApi}/person-data`;
const unexpected = () => problem(500, "General.Unexpected", "Algo salió mal.");

// ── Sesión ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const without = (me, drop, add = []) => {
  const organization = [...me.effectivePermissions.organization.filter((permission) => !drop(permission)), ...add];
  return { ...me, effectivePermissions: { ...me.effectivePermissions, organization }, permissions: organization };
};
/** Lucía con «Datos de las personas» y los permisos de Usuarios que se pidan (por omisión, ver y administrar). */
export const mePersonData = (users = ["users.read", "users.manage"]) =>
  without(meOf(), (permission) => permission.startsWith("users."), ["formpersondata.manage", ...users]);
/** Lucía en el editor: Formularios, Respuestas y «Datos de las personas»; `forms` y `users` cambian lo que puede. */
export const meEditor = ({ forms = ["forms.read", "forms.manage", "forms.publish"], users = ["users.read", "users.manage"] } = {}) =>
  without(meE15({ forms }), (permission) => permission.startsWith("users."), ["formpersondata.manage", ...users]);

// ── Datos de las personas (FRM-Datos-Personas, M-FRM-Datos-Personas) ───────────────────────────────────────────────────
const dataRow = (id, name, extra = {}) => ({ id, key: fieldKey(name), name, type: "Text", catalogId: null, catalogName: null, isActive: true, usedBy: [],
  usedByCount: 0, valueCount: 0, version: 3, ...extra });
// Tablero: «Zona», de «Zonas», con cuatro personas y en «Visita a cliente»; «Sucursal», de texto; «Legajo», dado de baja.
export const zona = dataRow("pd-zona", "Zona", { type: "Catalog", catalogId: "c-zonas", catalogName: "Zonas", usedBy: ["Visita a cliente"], usedByCount: 1, valueCount: 4 });
const sucursal = dataRow("pd-sucursal", "Sucursal", { valueCount: 5 });
const legajo = dataRow("pd-legajo", "Legajo", { isActive: false });
const freeZona = { ...zona, usedBy: [], usedByCount: 0 };
// «20 datos: la tabla a lo ancho»: los veinte activos, en el orden del tablero.
const moreData = ["Área", "Cargo", "Turno", "Centro de costo", "Región", "Canal", "Equipo", "Supervisor", "Categoría", "Nivel", "Idioma", "Vehículo",
  "Depósito", "Línea de producto", "Ruta", "Planta", "Legajo", "Proyecto"];
export const twentyData = [zona, sucursal, ...moreData.map((name) => dataRow(`pd-${fieldKey(name).replace(/_/gu, "-")}`, name))];

const zoneValue = (label) => ({ value: `z-${fieldKey(label)}`, label, inactive: false });
const textValue = (label) => ({ value: label, label, inactive: false });
const person = (memberId, name, zone, branch, more = {}) => ({ memberId, name, roles: [], status: "Active", version: 1,
  values: { ...(zone ? { [zona.id]: zoneValue(zone) } : {}), ...(branch ? { [sucursal.id]: textValue(branch) } : {}), ...more } });
/** Los valores de los otros dieciocho, de la fila de Juan y de la de Lucía del tablero («—» es sin valor). */
const wideValues = (values) => Object.fromEntries(values.flatMap((label, index) => (label ? [[twentyData[index + 2].id, textValue(label)]] : [])));
const juanWide = wideValues(["Ventas", "Vendedor", "Mañana", "CC-101", "AMBA", "Mayorista", "Equipo A", "Paula Méndez", "B", "Senior", "Español", null, "Central",
  "Frío", "R-12", null, "1042", null]);
const luciaWide = wideValues(["Administración", "Gerenta", "Mañana", "CC-100", "AMBA", null, "Dirección", null, "A", "Senior", "Español", null, "Central"]);
export const people = [
  person("m-juan", "Juan Gómez", "Centro", "Casa central"), person("m-lucia", "Lucía Fernández", "Centro", "Casa central"),
  person("m-martin", "Martín Paz", "Sur", "Casa central"), person("m-paula", "Paula Méndez", "Norte", "Planta Norte"),
  person("m-sofia", "Sofía Herrera", null, null), person("m-tomas", "Tomás Acosta", null, "Planta Norte"),
];
const widePeople = people.map((row) => row.memberId === "m-juan" ? { ...row, values: { ...row.values, ...juanWide } }
  : row.memberId === "m-lucia" ? { ...row, values: { ...row.values, ...luciaWide } } : row);
/** «Personas» por «Zona»: el texto de su opción, de la A a la Z, con lo vacío al final (lo hace el servidor). */
export const peopleByZone = [...people].sort((left, right) => {
  const [a, b] = [left.values[zona.id]?.label ?? null, right.values[zona.id]?.label ?? null];
  return a === b ? left.name.localeCompare(right.name, "es") : a === null ? 1 : b === null ? -1 : a.localeCompare(b, "es");
});
// El combo del catálogo de un dato (precisión 2): los catálogos a mano activos, con sus opciones activas.
const dataCatalogs = [["c-motivos", "Motivos de visita", 3], ["c-productos", "Productos", 10], ["c-recargo", "Recargo por zona", 6], ["c-tipos", "Tipos de producto", 12],
  ["c-zonas", "Zonas", 6]].map(([id, name, optionsCount]) => ({ id, name, optionsCount }));

/** La pantalla: los datos activos (columnas, tope y resumen), la tabla «Datos», «Personas» y el combo. `extra` va primero: gana. */
function personDataScreen({ data = [zona, sucursal], active = data.filter((row) => row.isActive), activeTotal = active.length, values = people, extra = [] } = {}) {
  return [...extra,
    api("GET", personDataApi, paged(active, activeTotal, 1, 50), 200, { query: { status: "Active" } }),
    api("GET", personDataApi, paged(data)),
    api("GET", `${personDataApi}/values`, paged(values)),
    api("GET", `${personDataApi}/catalogs`, paged(dataCatalogs, dataCatalogs.length, 1, 20))];
}
const searchPeople = (text, rows) => api("GET", `${personDataApi}/values`, paged(rows), 200, { query: { search: text } });

// ── Acciones ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const dialog = (name) => ({ role: "dialog", name });
const click = (name, role = "button", extra = {}) => ({ type: "click", role, name, exact: true, ...extra });
const clickIn = (within, name, role = "button", extra = {}) => click(name, role, { within, ...extra });
/** La pieza para elegir por una parte de su nombre (el rótulo y lo elegido, con el asterisco si es obligatoria). */
const piece = (label, extra = {}) => ({ type: "click", role: "button", name: label, exact: false, ...extra });
const choose = (name) => ({ type: "click", role: "option", name, exact: false });
const menu = (name) => ({ type: "press", role: "button", name, exact: true, key: "Enter" });
const fill = (name, value, extra = {}) => ({ type: "fill", role: "textbox", name, value, exact: true, ...extra });

const ready = { main: "main", dialog: '[role="dialog"]', alert: '[role="alertdialog"]', listbox: '[role="listbox"]', menu: '[role="menu"]',
  tooltip: '[role="tooltip"]', status: '[role="status"]', pending: "[data-pending]" };
/** Un estado: su ruta, sus respuestas, sus pasos y lo que tiene que verse; `me`, `hang` y `now` si hacen falta. */
const state = (name, route, responses, actions, readySelector, extra = {}) => ({ ...extra, name, route, responses, actions, readySelector });
/**
 * Una tabla atenuada mientras relee necesita que la primera lectura responda y la segunda quede colgada; el arnés cuelga todos
 * los pedidos a una ruta (`hang`) o ninguno (el mismo motivo que la planilla de la E15).
 */
const rereadPending = (where) => `${where} El arnés cuelga todos los pedidos a una ruta (\`hang\`) o ninguno: la primera carga quedaría en «Cargando». Se ve en el recorrido y en los tests de la pantalla.`;

const personDataRoute = "/org/datos-de-las-personas";
const peopleRoute = `${personDataRoute}?tab=people`;
const addData = dialog("Agregar dato");
const editData = dialog("Editar dato");
const openEdit = (name) => [menu(`Acciones de ${name}`), click("Editar", "menuitem")];
const peopleSortName = "Ordenar por: Persona, de la A a la Z";
/** La ayuda de «Clave» del diálogo de un dato nuevo (el nombre solo tiene su texto de ejemplo, que no es texto de la página). */
const newDataHelp = "No cambia después de guardar.";

/** FRM-Datos-Personas: «Datos» y «Personas» en la compu, con el diálogo del dato, los órdenes, la búsqueda y los permisos. */
function personDataStates() {
  const at = (route) => (name, actions, readySelector, extra = {}) => state(name, route, personDataScreen(extra.screen), actions, readySelector,
    { ...extra, screen: undefined });
  const base = at(personDataRoute);
  const inPeople = at(peopleRoute);
  const newZone = [click("Agregar dato"), fill("Nombre", "Zona", { within: addData })];
  return [
    base("Los datos", [], ready.main, { readyTexts: ["Zona", "Sucursal", "2 datos activos"] }),
    base("Acciones de un dato", [menu("Acciones de Zona")], ready.menu, { readyText: "Editar" }),
    inPeople("Acciones de una persona", [menu("Acciones de Juan Gómez")], ready.menu, { readyText: "Editar" }),
    inPeople("Ordenar por abierto", [click(peopleSortName)], ready.dialog, { readyText: "Columna" }),
    state("Ordenado por Zona", `${peopleRoute}&sort=${zona.id}`,
      personDataScreen({ extra: [api("GET", `${personDataApi}/values`, paged(peopleByZone), 200, { query: { sortAttributeId: zona.id } })] }), [], ready.main,
      { readyText: "Ordenar por: Zona, de la A a la Z" }),
    base("Agregar un dato", [click("Agregar dato")], ready.dialog, { readyText: newDataHelp }),
    base("Elegir el tipo", [click("Agregar dato"), piece("Tipo", { within: addData })], ready.listbox, { readyText: "Texto" }),
    base("Un dato de texto", [click("Agregar dato"), fill("Nombre", "Sucursal", { within: addData }), piece("Tipo", { within: addData }), choose("Texto")],
      ready.dialog, { readyText: "Agregar dato" }),
    base("Elegir el catálogo", [...newZone, piece("Elegí un catálogo", { within: addData })], ready.listbox, { readyText: "5 catálogos" }),
    base("Guardando", [...newZone, piece("Elegí un catálogo", { within: addData }), choose("Zonas"), clickIn(addData, "Guardar")],
      `${ready.dialog} ${ready.pending}`, { hang: { path: personDataApi, method: "POST" } }),
    base("Editar un dato", openEdit("Sucursal"), ready.dialog, { readyText: "Dato activo" }),
    base("Cambiar el tipo con valores", [...openEdit("Zona"), piece("Tipo", { within: editData }), choose("Texto")], ready.dialog,
      { readyText: "Sí, cambiar el dato y borrar los valores de 4 personas", screen: { data: [freeZona, sucursal] } }),
    base("Un dato en uso", openEdit("Zona"), ready.dialog, { readyText: "Se usa en estos formularios." }),
    base("Un dato dado de baja", [], ready.main, { readyText: "De baja", screen: { data: [zona, sucursal, legajo] } }),
    // Con el tope, «Agregar dato» queda apagado y su motivo se abre con Enter: con el mouse encima, el arnés lo cerraría al
    // apartarlo antes de la captura.
    base("20 datos", [menu("Agregar dato")], ready.tooltip, { readyText: "Llegó a 20 datos, el máximo de una organización.",
      screen: { activeTotal: 20 } }),
    inPeople("20 datos: la tabla a lo ancho", [], ready.main, { readyTexts: ["Línea de producto", "CC-101"],
      screen: { active: twentyData, values: widePeople } }),
    inPeople("Buscar personas", [{ type: "fill", role: "searchbox", name: "Buscar personas", value: "lucía", exact: true }], ready.main,
      { readyText: "1 persona", screen: { extra: [searchPeople("lucía", people.filter((row) => row.memberId === "m-lucia"))] } }),
    inPeople("Ninguna persona coincide", [{ type: "fill", role: "searchbox", name: "Buscar personas", value: "zzz", exact: true }], ready.main,
      { readyText: "No hay personas para mostrar.", screen: { extra: [searchPeople("zzz", [])] } }),
    inPeople("Sin ver usuarios", [], ready.main, { readyText: "Para ver las personas necesitás «Ver usuarios».", me: mePersonData([]) }),
    inPeople("Sin editar los valores", [], ready.main, { readyTexts: ["6 personas · 2 sin Zona", "Casa central"], me: mePersonData(["users.read"]) }),
    { name: "Vuelve a leer", pending: rereadPending("«Personas» atenuada mientras relee al cambiar el orden o la búsqueda.") },
    base("Cargando", [], ready.status, { hang: { path: `${personDataApi}?**`, method: "GET" } }),
    base("Todavía no hay datos", [], ready.main, { readyText: "Todavía no hay datos.", screen: { data: [] } }),
    state("No se pudo cargar", personDataRoute, [api("GET", personDataApi, unexpected(), 500)], [], ready.main, { readyText: "No pudimos cargar los datos." }),
  ];
}

/** M-FRM-Datos-Personas: «Datos» y «Personas» son pestañas de tarjetas; «Agregar dato» es el «+» de la barra. */
function phonePersonDataStates() {
  const base = (name, actions, readySelector, extra = {}) => state(name, personDataRoute, personDataScreen(extra.screen), actions, readySelector,
    { ...extra, screen: undefined });
  const add = click("Agregar dato", "button", { nth: 0 });
  const peopleTab = click("Personas", "tab");
  return [
    base("Datos", [], ready.main, { readyTexts: ["Zona", "Sucursal"] }),
    base("Un dato dado de baja", [], ready.main, { readyText: "De baja", screen: { data: [zona, sucursal, legajo] } }),
    base("Acciones de un dato", [menu("Acciones de Zona")], ready.dialog, { readyText: "Editar" }),
    base("Personas", [peopleTab], ready.main, { readyTexts: ["Juan Gómez", "Planta Norte"] }),
    base("Ordenar por", [peopleTab, click("Buscar y ordenar personas")], ready.dialog, { readyText: "Columna" }),
    base("Sin editar los valores", [peopleTab], ready.main, { readyTexts: ["Juan Gómez", "Planta Norte"], me: mePersonData(["users.read"]) }),
    base("Agregar un dato", [add], ready.dialog, { readyText: newDataHelp }),
    base("Elegir el tipo", [add, piece("Tipo", { within: addData })], ready.listbox, { readyText: "Texto" }),
    base("Elegir el catálogo", [add, piece("Elegí un catálogo", { within: addData })], ready.listbox, { readyText: "5 catálogos" }),
    base("Cargando", [], ready.status, { hang: { path: `${personDataApi}?**`, method: "GET" } }),
    state("No se pudo cargar", personDataRoute, [api("GET", personDataApi, unexpected(), 500)], [], ready.main, { readyText: "No pudimos cargar los datos." }),
  ];
}

// ── La pestaña «Datos» de la ficha (FRM-Usuario-Datos, M-FRM-Usuario-Datos) ────────────────────────────────────────────
const memberId = "member-tomas";
const roleRow = (id, name, description, extra = {}) => ({ id, name, description, scope: "Organization", companyId: null, isSystemRole: false, userCount: 1,
  permissions: [], version: 1, createdAtUtc: "2026-01-12T15:00:00Z", grantable: true, ...extra });
const orgRoles = [roleRow("role-owner", "Dueño", "Tiene todos los permisos de la organización.", { isSystemRole: true }),
  roleRow("role-sales", "Ventas", "Atiende a los clientes por WhatsApp.")];
const companyRows = [["company-delta", "Delta S.A.", 6], ["company-delta-sur", "Delta Sur S.R.L.", 4]].map(([id, name, memberCount]) => ({ id, name, taxId: null,
  timeZoneId: "America/Argentina/Buenos_Aires", status: "Active", memberCount, version: 1, createdAtUtc: "2026-01-12T15:00:00Z" }));
/** Tomás, activo, con «Ventas» y sin empresas (FRM-Usuario-Datos, «Tomás (activo)»). */
const tomas = { memberId, userId: "user-tomas", displayName: "Tomás Acosta", email: "tomas.acosta@delta.ejemplo.com", state: "Active", hasManagedEmail: false,
  roles: [{ id: "role-sales", name: "Ventas", isSystemRole: false, scope: "Organization", companyId: null }], companies: [], invitationId: null,
  invitationIssuedAtUtc: null, invitationExpiresAtUtc: null, version: 2, createdAtUtc: "2026-02-03T15:00:00Z", deletionScheduledForUtc: null };
// La pestaña: «Zona», de un catálogo, y «Sucursal», de texto; las seis zonas activas de «Zonas».
const memberDefinitions = [{ id: zona.id, name: "Zona", type: "Catalog" }, { id: sucursal.id, name: "Sucursal", type: "Text" }];
export const zones = ["Centro", "Litoral", "Norte", "Oeste", "Patagonia", "Sur"].map((text) => ({ id: `z-${fieldKey(text)}`, text }));
const memberReading = (zone) => ({ definitions: memberDefinitions, values: { [zona.id]: zone, [sucursal.id]: textValue("Casa central") }, version: 3 });
const memberDataApi = `${personDataApi}/members/${memberId}`;
function memberScreen({ zone = zoneValue("Centro"), extra = [] } = {}) {
  return [...extra, api("GET", `/api/users/${memberId}`, tomas), api("GET", "/api/roles/paged", paged(orgRoles)), api("GET", "/api/companies/paged", paged(companyRows)),
    api("GET", memberDataApi, memberReading(zone)), api("GET", `${personDataApi}/${zona.id}/options`, paged(zones, zones.length, 1, 20))];
}

/** FRM-Usuario-Datos y su teléfono: «Acceso» y «Datos», que se guarda aparte, con lo que cambió, mientras guarda y si falla. */
function memberDataStates(phone) {
  const route = `/org/usuarios/${memberId}`;
  const panel = { role: "tabpanel", name: "Datos" };
  const openData = click("Datos", "tab");
  const toNorte = [openData, piece("Zona", { within: panel }), choose("Norte")];
  const save = clickIn(panel, "Guardar cambios");
  const base = (name, actions, readySelector, extra = {}) => state(name, route, memberScreen(extra.screen), actions, readySelector, { ...extra, screen: undefined });
  const names = phone
    ? { data: "Datos", changed: "Con cambios", saving: "Guardando", inactive: "Una opción dada de baja" }
    : { data: "Datos", changed: "Datos: con cambios", saving: "Datos: guardando", inactive: "Datos: una opción dada de baja" };
  // «Casa central», el valor de «Sucursal», va dentro de su caja de texto, que getByText no lee: listo es «Sucursal» y «Centro», la zona elegida.
  const states = [
    base("Acceso", [], ready.main, { readyText: "No está en ninguna empresa." }),
    base(names.data, [openData], ready.main, { readyTexts: ["Sucursal", "Centro"] }),
    base(names.changed, toNorte, ready.main, { readyText: "Norte" }),
    base(names.saving, [...toNorte, save], `[role="tabpanel"] ${ready.pending}`, { hang: { path: memberDataApi, method: "PUT" } }),
    base(names.inactive, [openData, piece("Zona", { within: panel })], ready.listbox, { readyText: "De baja",
      screen: { zone: { value: "z-cuyo", label: "Cuyo", inactive: true } } }),
  ];
  if (phone) return [states[1], states[2], states[3], states[4], states[0]];
  return [...states.slice(0, 4),
    base("Datos: no se guardó", [...toNorte, save], ready.main, { readyText: "No pudimos guardar los datos. Lo escrito se conserva.",
      screen: { extra: [api("PUT", memberDataApi, unexpected(), 500)] } }),
    states[4]];
}

// ── «Papel» de los campos (FRM-Catalogo-16, M-FRM-Catalogo-16), sobre la galería de la E13 ─────────────────────────────
/** Un campo de «Proveedores» con su papel: «Zona» y «Rubro» filtran; los demás se muestran con la opción («Dato»). */
const filterKeys = new Set(["zona", "rubro"]);
const withRole = (field) => ({ inUse: false, ...field, role: filterKeys.has(field.key) ? "Filter" : "Data" });
const withRoles = (responses) => responses.map((response) => response.method === "GET" && response.path === `${catalogsApi}/c-prov` && Array.isArray(response.body?.fields)
  ? { ...response, body: { ...response.body, fields: response.body.fields.map(withRole) } } : response);
/** Un estado de la E13 con otro nombre, sus pasos de más, sus respuestas de más (primero: ganan) y el papel en cada campo. */
function reuse13(entry, name, { actions = [], responses = [], ...rest } = {}) {
  return { ...entry, me: entry.me ?? meOf(), now: now13, ...rest, name, actions: [...entry.actions, ...actions], responses: withRoles([...responses, ...entry.responses]) };
}
const byName = (entries) => Object.fromEntries(entries.map((entry) => [entry.name, entry]));
const fieldsOfProveedores = dialog("Campos de «Proveedores»");
export const filterReason = "Lo usa un filtro de «Proveedores a consultar», de Visita a cliente.";
// El servidor rechaza cambiarle el papel a un campo que usa un filtro (`uses: filters`), con la pregunta que lo usa.
const fieldInUse = problem(409, "Forms.Catalog.FieldInUse", "Un formulario usa este campo.", {
  errors: { "fields.1": ["Un formulario usa este campo."] }, uses: ["filters"],
  forms: [{ formId: "f-visita", formName: "Visita a cliente", fieldId: "q-prov", questionLabel: "Proveedores a consultar", version: "Active" }] });

function catalogRoleStates() {
  const fields = byName(catalogStates13["FRM-Catalogo-Campos"]());
  const zoneRole = clickIn(fieldsOfProveedores, "Papel Filtro");
  return [
    reuse13(fields["Un campo de un catálogo"], "Un campo de filtro", { readyText: "Campo 2 de 2" }),
    reuse13(fields["Un campo de un catálogo"], "Elegir el papel", { actions: [zoneRole], readySelector: ready.listbox, readyText: "Dato" }),
    reuse13(fields["Los campos"], "Un campo de dato", { readyText: "Campo 1 de 2" }),
    // Cambiarle el papel a «Zona» y guardar: el rechazo va en la franja, y «Revisar» abre el campo con el motivo debajo de «Papel».
    reuse13(fields["Un campo de un catálogo"], "Un campo en uso", { actions: [zoneRole, choose("Dato"), clickIn(fieldsOfProveedores, "Listo"), click("Guardar cambios"),
      click("Revisar")], responses: [api("PUT", `${catalogsApi}/c-prov`, fieldInUse, 409)], readySelector: ready.dialog, readyText: filterReason }),
    reuse13(fields["Solo lectura"], "Solo lectura", { actions: [clickIn(fieldsOfProveedores, "Zona", "button", { exact: false })], readyText: "Campo 2 de 2" }),
  ];
}

function phoneCatalogRoleStates() {
  const fields = byName(catalogStates13["M-FRM-Catalogo-Campos"]());
  const same = (name) => reuse13(fields[name], name);
  return [same("La lista"), same("Un campo"), same("Un campo de un catálogo"),
    reuse13(fields["Un campo de un catálogo"], "Elegir el papel", { actions: [clickIn(dialog("Campo 2 de 2"), "Papel Filtro")], readySelector: ready.listbox, readyText: "Dato" }),
    same("Elegir el catálogo"), same("Un campo nuevo"), same("Elegir el tipo"), same("Quitar un campo")];
}

// ── «Qué opciones ve cada persona» (FRM-Editor-16, M-FRM-Editor-16) y publicar (FRM-Publicar-16) ───────────────────────
const question = (fieldId, type, label, extra = {}) => ({ fieldId, type, label, help: null, required: false, maxLength: null, decimals: null, minSelections: null,
  maxSelections: null, catalogId: null, presentation: null, options: [], recipientFilters: null, ...extra });
export const providersLabel = "Proveedores a consultar";
export const zoneRecipient = { fieldId: "f-zona", fieldName: "Zona", mode: "recipient", personDataId: zona.id, personDataName: "Zona", value: null, valueLabel: null };
export const rubroFixed = { fieldId: "f-rubro", fieldName: "Rubro", mode: "fixed", personDataId: null, personDataName: null, value: "r-frio", valueLabel: "Frío" };
/** «Visita a cliente», versión 3, con «Proveedores a consultar» de «Proveedores» y sus filtros (por omisión, Zona según quien lo recibe). */
export function visitForm({ filters = [zoneRecipient], audience = "Employees" } = {}) {
  return {
    id: "f-visita", name: "Visita a cliente", prefix: "VIS", prefixLocked: true, audience, submitLabel: "Enviar",
    questions: [question("q-cliente", "ShortText", "Cliente", { required: true }), question("q-fecha", "Date", "Fecha de la visita"),
      question("q-venta", "YesNo", "¿Se concretó la venta?"), question("q-monto", "Number", "Monto estimado", { decimals: 2 }),
      question("q-prov", "Choice", providersLabel, { catalogId: "c-prov", recipientFilters: filters }),
      // Como la devuelve el back: una de «Varias opciones» trae su mínimo y su máximo, y es obligatoria si el mínimo pasa de cero (FormDraft).
      question("q-fallas", "MultiChoice", "Fallas", { required: true, minSelections: 1, maxSelections: 3,
        options: ["Frío", "Ruido", "Puerta", "Luz"].map((label) => ({ choiceId: `o-${fieldKey(label)}`, label })) }),
      question("q-obs", "LongText", "Observaciones")],
    titles: [{ titleId: "t-resultado", text: "Resultado de la visita", start: 2 }],
    activeVersion: { id: "v3", number: 3, publishedAtUtc: "2026-09-20T12:00:00Z" }, publication: null, canManage: true, canPublish: true, hasConnectedNumber: true,
    modifiedAtUtc: "2026-09-27T13:38:00Z", modifiedBy: "Lucía Fernández", version: 3,
  };
}
// «Proveedores»: el CUIT se muestra con la opción; «Zona» (de «Zonas») y «Rubro» (de «Rubros») filtran.
const rubro = { id: "f-rubro", key: "rubro", name: "Rubro", type: "Catalog", sourceCatalogId: "c-rubros", sourceCatalogName: "Rubros", required: false, unique: false,
  maxLength: null, min: null, max: null, isActive: true, valuesCount: 1097 };
const providersCatalog = (role = withRole) => ({ ...proveedores, usedByCount: 1, fields: [...proveedores.fields, rubro].map(role) });
const allData = (field) => ({ ...withRole(field), role: "Data" });
const zoneOnlyCatalog = { ...proveedores, usedByCount: 1, fields: proveedores.fields.map(withRole) };
const sourceItem = (id, position, text, code) => ({ id, position, text, code, detail: null, value: null, isActive: true, textRepeated: false, fields: {}, presentationIssue: null });
const zoneItems = zones.map((zone, index) => sourceItem(zone.id, index + 1, zone.text, zone.text.slice(0, 3).toUpperCase()));
const rubroItems = [["r-frio", "Frío"], ["r-ferreteria", "Ferretería"], ["r-construccion", "Construcción"]].map(([id, text], index) => sourceItem(id, index + 1, text, text.slice(0, 3).toUpperCase()));
/** Los datos de las personas de tipo catálogo: «Zona» elige de «Zonas»; «Sucursal», de otro. */
export const personDataChoices = [{ id: zona.id, name: "Zona", catalogId: "c-zonas" }, { id: sucursal.id, name: "Sucursal", catalogId: "c-sucursales" }];
const sampleMembers = people.map((row) => ({ memberId: row.memberId, name: row.name, companies: [], roles: ["Ventas"] }));
const missingZone = [{ personDataId: zona.id, name: "Zona", count: 2 }];
export const fitsMax = { max: 18, maxLabel: "Centro", limit: 200, peopleWithoutData: missingZone };
const providerNames = ["Abrasivos del Sur", "Aceros Rosario", "Aislantes Norte", "Alambres Patagónicos", "Andamios Litoral", "Arenas del Paraná", "Bulonera Central",
  "Caños y Conexiones", "Cementos del Plata", "Cerámicos Neuquén", "Chapas del Litoral", "Durlock Centro", "Eléctrica Centro", "Ferretería Industrial"];
const preview = (status, total = 0) => ({ status, total, options: status === "Ready" ? providerNames.map((text) => ({ text, detail: null })) : [],
  missingData: status === "RecipientDataMissing" ? "Zona" : null });
const catalogList = paged([["c-clientes", "Clientes", "Contacts", null], ["c-motivos", "Motivos de visita", "Manual", 4], ["c-prov", "Proveedores", "Manual", 1097]]
  .map(([id, name, source, optionsCount]) => ({ id, name, description: null, source, valueType: "Text", optionsCount, usedByCount: 1, isActive: true, usable: true,
    unusableReason: null })));

/** El editor de «Visita a cliente» con la pregunta del catálogo: el catálogo, sus fuentes, los datos, las personas, el máximo y la vista previa. */
function editorScreen({ form = visitForm(), catalog = providersCatalog(), maximums = fitsMax, sample = preview("Ready", 14), choices = personDataChoices, extra = [] } = {}) {
  return [...extra,
    api("GET", `${formsApi}/f-visita`, form), api("POST", `${formsApi}/f-visita/records/facets`, { total: 12, dimensions: [] }),
    api("GET", `${catalogsApi}/filter-counts`, { all: 3, active: 3 }), api("GET", catalogsApi, catalogList),
    api("GET", `${catalogsApi}/c-prov`, catalog), api("GET", `${catalogsApi}/c-prov/items`, paged(providerItems(), 1097)),
    api("GET", `${catalogsApi}/c-zonas/items`, paged(zoneItems, zoneItems.length, 1, 100)), api("GET", `${catalogsApi}/c-rubros/items`, paged(rubroItems, rubroItems.length, 1, 100)),
    api("GET", `${personDataApi}/options`, paged(choices, choices.length, 1, 20)), api("GET", `${catalogsApi}/sample-members`, paged(sampleMembers, sampleMembers.length, 1, 20)),
    api("POST", `${catalogsApi}/c-prov/offer-maximums`, maximums), api("POST", `${catalogsApi}/c-prov/offer-previews`, sample)];
}
const editorRoute = "/org/formularios/f-visita";
const openQuestion = [click(`Editar ${providersLabel}`)];
const expand = click("Expandir «Qué opciones ve cada persona»");
const sampleAs = (name) => [piece("Como si lo recibiera"), choose(name)];
const addFilter = { type: "click", role: "button", name: "Agregar filtro", exact: false };

/** FRM-Editor-16 y su teléfono: la zona plegada y abierta, el menú, los filtros, «Como si lo recibiera» y los permisos. */
function editorStates(phone) {
  const base = (name, actions, readySelector, extra = {}) => state(name, editorRoute, editorScreen(extra.screen), actions, readySelector,
    { me: meEditor(), ...extra, screen: undefined });
  const juan = [...openQuestion, expand, ...sampleAs("Juan Gómez")];
  // Sin «forms.manage» ni «forms.publish», el back devuelve el formulario sin poder cambiarlo ni publicarlo: el editor va en solo lectura.
  const readOnly = base("Solo lectura", [click(`Ver pregunta ${providersLabel}`), expand, ...sampleAs("Juan Gómez")], ready.main,
    { readyText: "14 opciones", me: meEditor({ forms: ["forms.read"] }), screen: { form: { ...visitForm(), canManage: false, canPublish: false } } });
  const noLoad = base("Sin permiso para cargar los datos", juan, ready.main, { readyTexts: ["14 opciones", "2 personas sin Zona"], me: meEditor({ users: ["users.read"] }) });
  const shared = {
    folded: base("Zonas plegadas", openQuestion, ready.main, { readyText: "Zona según quien lo recibe" }),
    open: base("Qué opciones ve cada persona", juan, ready.main, { readyTexts: ["14 opciones", "Como mucho 18 por persona (Centro, la más grande)"] }),
    add: base("Agregar filtro", [...juan, addFilter], ready.menu, { readyText: "Filtro fijo" }),
    missing: base("Le falta el dato", [...openQuestion, expand, ...sampleAs("Sofía Herrera")], ready.main,
      { readyText: "La persona no tiene el dato necesario", screen: { sample: preview("RecipientDataMissing") } }),
    person: base("Elegir la persona", [...juan, piece("Como si lo recibiera")], ready.listbox, { readyText: "Tomás Acosta" }),
  };
  if (phone) {
    return [shared.folded, shared.open, shared.add, shared.missing, shared.person, readOnly, noLoad,
      base("Las preguntas", [], ready.main, { readyTexts: [providersLabel, "Resultado de la visita"] })];
  }
  const recipientGroup = { role: "group", name: "Según quien lo recibe" };
  return [
    shared.folded, shared.open, shared.add,
    base("Elegir el dato de la persona", [...juan, piece("Dato de la persona", { within: recipientGroup })], ready.listbox, { readyText: "Sucursal" }),
    base("Con un filtro fijo", juan, ready.main, { readyTexts: ["14 opciones", "Valor fijo"], screen: { form: visitForm({ filters: [zoneRecipient, rubroFixed] }) } }),
    shared.person, shared.missing,
    base("El filtro no funciona", juan, ready.main, { readyText: "El filtro no está disponible", screen: { sample: preview("FilterUnavailable") } }),
    // Con el máximo por encima del tope, la zona se abre sola: no se toca «Expandir».
    base("Más opciones que el tope", [...openQuestion, ...sampleAs("Juan Gómez")], ready.main, { readyTexts: ["Supera el límite de 200 opciones", "no entra en el desplegable (200)"],
      screen: { maximums: { ...fitsMax, max: 240 }, sample: preview("Ready", 240) } }),
    readOnly, noLoad,
    // «Agregar filtro» apagado, con su motivo abierto con Enter (como «20 datos»).
    base("Sin campos de filtro", [...openQuestion, expand, menu("Agregar filtro")], ready.tooltip, { readyText: "Este catálogo no tiene campos de filtro.",
      screen: { form: visitForm({ filters: [] }), catalog: providersCatalog(allData) } }),
    // Sin «Rubro», el único campo de filtro es «Zona», de «Zonas», y ningún dato elige de ahí.
    base("Una opción apagada", [...openQuestion, expand, addFilter], ready.menu, { readyText: "Ningún dato de las personas elige de «Zonas».",
      screen: { form: visitForm({ filters: [] }), catalog: zoneOnlyCatalog, choices: personDataChoices.filter((row) => row.id !== zona.id) } }),
  ];
}

/** Lo que vuelve a revisar el servidor al abrir «Publicar en WhatsApp»: lo que cambia, los problemas y los avisos. */
export function publicationCheck(warnings, issues = []) {
  return { contentHash: "sha256-vis-v4", canPublish: issues.length === 0, nextVersionNumber: 4, hasConnectedNumber: true, hasAccountWithoutFlow: false, issues,
    changes: [{ kind: "Added", fieldId: "q-obs", label: "Observaciones" }, { kind: "Changed", fieldId: "q-prov", label: providersLabel },
      { kind: "Changed", fieldId: "q-fallas", label: "Fallas" }], warnings };
}
const warning = (code, extra = {}) => ({ fieldId: "q-prov", code, max: null, maxLabel: null, limit: null, people: null, dataName: null, ...extra });
const withoutZone = warning("PeopleWithoutData", { people: 2, dataName: "Zona" });
export const peopleWithoutText = "2 personas sin Zona. No se les va a poder mandar hasta que tengan el dato.";

/** FRM-Publicar-16: la zona «Avisos», que no frena, sola o con «Problemas», y el máximo solo si no entra o da cero (157). */
function publishStates() {
  const base = (name, check, readyTexts, form = visitForm()) => state(name, editorRoute,
    editorScreen({ form, extra: [api("POST", `${formsApi}/f-visita/publication-checks`, check)] }), [click("Publicar en WhatsApp")], ready.dialog,
    { me: meEditor(), readyTexts });
  const tooLarge = { fieldId: "q-prov", titleId: null, choiceId: null, path: "questions.4.catalogId", code: "Forms.Draft.CatalogTooLarge", limit: 200, length: 240 };
  return [
    base("Solo avisos", publicationCheck([withoutZone]), ["Avisos", peopleWithoutText]),
    // El texto del filtro que deja demasiadas opciones sale de la pregunta con un solo filtro fijo, «Rubro es Frío».
    base("Problemas y avisos", publicationCheck([withoutZone], [tooLarge]), ["El filtro «Rubro es Frío» deja 240 opciones", peopleWithoutText],
      visitForm({ filters: [rubroFixed] })),
    base("Para los dos: un cliente", publicationCheck([withoutZone, warning("NotForCustomers")]),
      ["No se le va a poder mandar a un cliente: depende de un dato de la persona."], visitForm({ audience: "Both" })),
    base("El máximo no entra", publicationCheck([warning("MaxOptionsPerRecipient", { max: 240, maxLabel: "Centro", limit: 200 }), withoutZone]),
      ["Como mucho 240 opciones por persona (Centro), de un límite de 200."]),
    base("Nadie ve ninguna opción", publicationCheck([warning("NoOptionsForRecipients", { max: 0, limit: 200 })]), ["Con estos filtros nadie ve ninguna opción."]),
  ];
}

// ── Mandar desde un chat (WA-Chats-Formulario-16 y su teléfono), sobre los chats de la galería de la E14 ─────────────────
const e14 = JSON.parse(readFileSync(path.join(root, "scripts/capturas/etapa-14.json"), "utf8"));
/** Las respuestas de un caso de la E14, sin la sesión: la conversación, su bandeja y sus equipos. */
function e14Responses(id) {
  const found = e14.cases.find((entry) => entry.id === id);
  if (!found) throw new Error(`Falta el caso ${id} de la galería de la E14.`);
  return found.app.responses.filter((response) => response.path !== "/api/me" && response.path !== "/api/organization/whatsapp/untaken");
}
export const chats = {
  internal: { id: "c-tomas", inbox: "internal", name: "Tomás Acosta", route: "/org/whatsapp/chats/c-tomas?inbox=internal", template: "wa-chats-formulario-elegir-el-formulario" },
  customer: { id: "c-cliente", inbox: "customers", name: "Martina López", route: "/org/whatsapp/chats/c-cliente", template: "wa-chats-formulario-cliente-elegir-el-formulario",
    rename: ["Valeria Gómez", "Martina López"] },
};
/** «Visita a cliente» en la lista de lo que se le puede mandar, con el motivo por el que no se le puede mandar a esta persona. */
export const sendableVisit = (problem) => ({ definitionId: "f-visita", versionId: "v-vis-3", versionNumber: 3, name: "Visita a cliente", prefix: "VIS", questionCount: 7,
  optionCounts: [{ fieldId: "q-prov", label: providersLabel, count: 0 }], offerProblems: [{ fieldId: "q-prov", label: providersLabel, minSelections: null, maxOptions: null,
    dataName: null, ...problem }] });
function chatScreen(chat, problemRow) {
  const formsPath = `/api/organization/whatsapp/${chat.inbox}/conversations/${chat.id}/forms`;
  const renamed = (response) => (chat.rename ? JSON.parse(JSON.stringify(response).replaceAll(chat.rename[0], chat.rename[1])) : response);
  return [api("GET", formsPath, { available: true, reason: null, culture: "es-AR", forms: paged([sendableVisit(problemRow)], 1, 1, 20) }),
    ...e14Responses(chat.template).filter((response) => response.path !== formsPath).map(renamed)];
}
function chatStates(phone) {
  const base = (name, chat, problemRow, readyText) => {
    const open = phone ? [menu(`Acciones de ${chat.name}`), click("Enviar formulario", "menuitem")] : [click("Enviar formulario")];
    return state(name, chat.route, chatScreen(chat, problemRow), [...open, piece("Elegí un formulario"), choose("Visita a cliente")], ready.dialog, { me: meEditor(), readyText });
  };
  return [
    base("Le falta el dato", chats.internal, { code: "Forms.Offer.RecipientDataMissing", dataName: "Zona" }, "le falta el dato «Zona»"),
    base("El filtro no funciona", chats.internal, { code: "Forms.Offer.FilterUnavailable" }, "El filtro dejó de funcionar."),
    base("A un cliente", chats.customer, { code: "Forms.Offer.NotForCustomers" }, "no se le puede mandar a un cliente"),
  ];
}

// ── La subcolumna de un filtro en la planilla (FRM-Respuestas-16, M-FRM-Respuestas-16), sobre la galería de la E15 ──────
const zoneField = { id: "00000000-0000-4000-8000-000000200003", key: "zona", name: "Zona" };
const zoneOfProvider = { "Abrasivos del Sur": "Sur", "Aceros Rosario": "Centro", "Aislantes Norte": "Norte", "Bulonera Central": "Centro" };
const sealedZone = (zone) => ({ key: "zona", name: "Zona", type: "Catalog", value: `z-${fieldKey(zone)}`, text: zone });
/** La columna sellada de «Zona» de una pregunta, con papel «Filtro», al lado de una columna de esa pregunta. */
const zoneColumnOf = (column, label) => ({ ...column, key: `field:${column.fieldId}:zona`, label: `${label} · Zona`, type: "Choice", sortable: true,
  catalogField: { ...zoneField, role: "Filter" } });
export const zoneKeyOf = (fieldId) => `field:${fieldId}:zona`;
/** «Pedir repuesto»: CUIT y plazo con papel «Dato», y «Proveedor · Zona», de un filtro, después del plazo. */
export const partColumns16 = { ...partColumns, columns: partColumns.columns.flatMap((column) => {
  if (!column.catalogField) return [column];
  const own = { ...column, catalogField: { ...column.catalogField, role: "Data" } };
  return column.catalogField.key === "plazo_de_pago" ? [own, zoneColumnOf(column, "Proveedor")] : [own];
}) };
/** Las de la versión 2 sellan también la zona del proveedor; las de la versión 1, nada («—»). */
export const partRows16 = partRows.map((row) => {
  const value = row.values[partFields.proveedor];
  const [chosen] = value.choices;
  if (!chosen.fields.length) return row;
  return { ...row, values: { ...row.values, [partFields.proveedor]: { ...value, choices: [{ ...chosen, fields: [...chosen.fields, sealedZone(zoneOfProvider[chosen.label])] }] } } };
});
const part = forms15.repuesto;
const partRecords = `${formsApi}/${part.id}/records`;
const partSheet = () => [api("GET", `${formsApi}/${part.id}`, part.detail), api("GET", `${partRecords}/columns`, partColumns16),
  api("POST", `${partRecords}/facets`, part.facets(part.total)), api("POST", `${partRecords}/search`, paged(partRows16, part.total)),
  api("POST", `${partRecords}/facet-options`, paged([], 0, 1, 20))];
const partPath = `/org/formularios/${part.id}/respuestas`;

/** FRM-Respuestas-16: «Columnas» con «Proveedor · Zona» apagada por defecto, y prendida (solo esa diferencia va en la dirección). */
function recordsStates() {
  const extra = { me: meE15(), now: now15 };
  return [
    state("Columnas", partPath, partSheet(), [click("Columnas")], ready.listbox, { ...extra, readyText: "Proveedor · Zona" }),
    state("Prendida", `${partPath}?columns=${encodeURIComponent(zoneKeyOf(partFields.proveedor))}`, partSheet(), [], ready.main,
      { ...extra, readyTexts: ["Proveedor · Zona", "Centro"] }),
  ];
}

// En el teléfono, «Cliente» de «Visita a cliente» trae su zona, de un filtro: no hay «Columnas» y la tarjeta no la muestra.
const visitRecords = `${formsApi}/${forms15.visita.id}/records`;
const zoneOfClient = (label) => ["Centro", "Norte", "Sur"][label.length % 3];
function withClientZone(response) {
  if (response.method === "GET" && response.path === `${visitRecords}/columns`) {
    const columns = response.body.columns.flatMap((column) => (column.fieldId === visitFields.cliente && !column.catalogField ? [column, zoneColumnOf(column, "Cliente")] : [column]));
    return { ...response, body: { ...response.body, columns } };
  }
  if (response.method === "POST" && response.path === `${visitRecords}/search` && Array.isArray(response.body?.items)) {
    const items = response.body.items.map((row) => {
      const value = row.values[visitFields.cliente];
      const choices = value.choices.map((choice) => ({ ...choice, fields: [...choice.fields, sealedZone(zoneOfClient(choice.label))] }));
      return { ...row, values: { ...row.values, [visitFields.cliente]: { ...value, choices } } };
    });
    return { ...response, body: { ...response.body, items } };
  }
  return response;
}
function phoneRecordsStates() {
  return recordsStates15["M-FRM-Respuestas"]().map((entry) => (entry.pending ? entry
    : { ...entry, me: entry.me ?? meE15(), now: now15, responses: entry.responses.map(withClientZone) }));
}

export const boardStates = {
  "FRM-Datos-Personas": personDataStates, "M-FRM-Datos-Personas": phonePersonDataStates,
  "FRM-Usuario-Datos": () => memberDataStates(false), "M-FRM-Usuario-Datos": () => memberDataStates(true),
  "FRM-Catalogo-16": catalogRoleStates, "M-FRM-Catalogo-16": phoneCatalogRoleStates,
  "FRM-Editor-16": () => editorStates(false), "M-FRM-Editor-16": () => editorStates(true),
  "FRM-Publicar-16": publishStates,
  "WA-Chats-Formulario-16": () => chatStates(false), "M-WA-Chats-Formulario-16": () => chatStates(true),
  "FRM-Respuestas-16": recordsStates, "M-FRM-Respuestas-16": phoneRecordsStates,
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
        const app = { path: appPath(entry.route), captureMode: "harness", site: "main", userFixture: "visual-owner", now: entry.now ?? galleryNow,
          actions: entry.actions, readySelector: entry.readySelector,
          ...(entry.readyText ? { readyText: entry.readyText } : {}), ...(entry.readyTexts ? { readyTexts: entry.readyTexts } : {}),
          ...(entry.hang ? { hang: entry.hang } : {}),
          responses: [...shell(entry.me ?? mePersonData()), ...entry.responses] };
        cases.push({ ...base, state: entry.name, stateKey: "estado", props: { estado: entry.name }, viewport: viewports[width], label: entry.name,
          captureExtent: "viewport", app });
      }
    }
  }
  return {
    version: 1, stage: "16", issuer: "http://localtest.me:5192",
    evidence: "E16 · Datos de las personas y filtros: API y sesión ficticias para comparar con los siete tableros de la verificación y sus teléfonos (la pantalla de los datos, la pestaña «Datos» de la ficha, «Papel» de los campos, «Qué opciones ve cada persona», los avisos de publicar, el motivo al mandar desde un chat y la subcolumna de un filtro en la planilla); no acredita E2E ni el back.",
    cases, pending,
  };
}

export const galleryText = () => `${JSON.stringify(buildGallery(), null, 2)}\n`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(path.join(root, galleryFile), galleryText(), "utf8");
  console.info(`Escribí ${galleryFile}.`);
}
