import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { boardChoices, canvas, validateManifest } from "./capturar-etapa.mjs";
import { boardWidths } from "./galeria-etapa-12.mjs";
import { galleryNow as now13 } from "./galeria-etapa-13.mjs";
import { galleryNow as now15, partFields } from "./galeria-etapa-15.mjs";
import {
  buildGallery, chats, filterReason, galleryBoards, galleryFile, galleryNow, galleryText, partColumns16, partRows16, people, peopleByZone,
  peopleWithoutText, personDataApi, twentyData, zona, zoneKeyOf,
} from "./galeria-etapa-16.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const gallery = buildGallery();
const entries = [...gallery.cases, ...gallery.pending];
const routeOf = (entry) => new URLSearchParams(entry.app.path.split("?")[1]).get("route");
const permissionsOf = (entry) => entry.app.responses[0].body.effectivePermissions.organization;
const byState = (board, name) => {
  const found = gallery.cases.find((entry) => entry.board === board && entry.state === name);
  assert.ok(found, `${board} · ${name}`);
  return found;
};
const responseOf = (entry, method, apiPath) => entry.app.responses.find((response) => response.method === method && response.path === apiPath);

test("el JSON de la galería es el que arma el generador: nadie lo editó a mano ni quedó viejo", () => {
  assert.equal(readFileSync(path.join(root, galleryFile), "utf8").replace(/\r\n/gu, "\n"), galleryText(),
    "Volvé a escribirlo con node scripts/galeria-etapa-16.mjs.");
});

test("la galería pasa la validación de capturar-etapa: estados del lienzo, anchos aprobados y arnés visual", () => {
  assert.doesNotThrow(() => validateManifest(gallery));
  assert.equal(gallery.stage, "16");
});

test("son los siete tableros de la verificación de la E16 y sus teléfonos; publicar no tiene teléfono", () => {
  assert.deepEqual(galleryBoards.map(([board]) => board), ["FRM-Datos-Personas", "M-FRM-Datos-Personas", "FRM-Usuario-Datos", "M-FRM-Usuario-Datos",
    "FRM-Catalogo-16", "M-FRM-Catalogo-16", "FRM-Editor-16", "M-FRM-Editor-16", "FRM-Publicar-16", "WA-Chats-Formulario-16", "M-WA-Chats-Formulario-16",
    "FRM-Respuestas-16", "M-FRM-Respuestas-16"]);
  assert.deepEqual([...new Set(entries.map((entry) => entry.board))], galleryBoards.map(([board]) => board));
});

test("cada estado de cada tablero está una vez por ancho, como caso o como pendiente con su motivo", () => {
  for (const [board] of galleryBoards) {
    const states = boardChoices(path.join(canvas, `${board}.dc.html`)).estado;
    for (const width of boardWidths(board)) {
      const here = entries.filter((entry) => entry.board === board && entry.viewport.width === width);
      assert.deepEqual(here.map((entry) => entry.label).sort(), [...states].sort(), `${board} a ${width}`);
    }
  }
  assert.equal(new Set(entries.map((entry) => entry.id)).size, entries.length, "Los ids no se repiten.");
  // Solo queda afuera «Personas» atenuada mientras relee: el arnés cuelga todos los pedidos a una ruta o ninguno.
  assert.deepEqual(gallery.pending.map((entry) => entry.id), ["frm-datos-personas-vuelve-a-leer"]);
  for (const entry of gallery.pending) assert.ok(entry.reason.length > 60 && !entry.app, entry.id);
});

test("a 320 va lo mismo que a 390", () => {
  const narrow = gallery.cases.filter((entry) => entry.viewport.width === 320);
  assert.ok(narrow.length > 0);
  for (const entry of narrow) {
    const phone = gallery.cases.find((other) => other.id === entry.id.replace(/-320$/u, ""));
    assert.ok(phone && phone.viewport.width === 390, entry.id);
    assert.deepEqual(entry.app, phone.app, entry.id);
  }
});

test("cada caso tiene la sesión de la Dueña con Formularios, la hora de su galería y solo rutas de la API simuladas", () => {
  const nowOf = (board) => (board.includes("Respuestas") ? now15 : board.includes("Catalogo") ? now13 : galleryNow);
  for (const entry of gallery.cases) {
    const [me, untaken] = entry.app.responses;
    assert.equal(me.path, "/api/me", entry.id);
    assert.ok(me.body.features.includes("forms"), entry.id);
    assert.deepEqual(me.body.permissions, me.body.effectivePermissions.organization, entry.id);
    assert.equal(untaken.path, "/api/organization/whatsapp/untaken", entry.id);
    assert.equal(entry.app.now, nowOf(entry.board), entry.id);
    assert.match(routeOf(entry), /^\/org\/(datos-de-las-personas|usuarios\/member-tomas|formularios\/|whatsapp\/chats\/c-)/u, entry.id);
    for (const response of entry.app.responses) assert.match(response.path, /^\/api\//u, entry.id);
    // Un error simulado es ProblemDetails con su código y su traceId, como el back.
    for (const response of entry.app.responses.filter((item) => item.status >= 400)) {
      assert.ok(response.body.code && response.body.traceId && response.body.status === response.status, `${entry.id}: ${response.path}`);
    }
  }
});

test("«Datos de las personas»: seis personas y dos sin «Zona», el orden por «Zona» con lo vacío al final y los veinte datos del tope", () => {
  const withZone = people.filter((row) => row.values[zona.id]);
  assert.equal(people.length, 6);
  assert.equal(zona.valueCount, withZone.length, "«6 personas · 2 sin Zona» sale de cuántas tienen valor.");
  assert.deepEqual(peopleByZone.map((row) => row.values[zona.id]?.label ?? null), ["Centro", "Centro", "Norte", "Sur", null, null]);
  assert.equal(twentyData.length, 20);
  assert.equal(new Set(twentyData.map((row) => row.id)).size, 20);
  assert.equal(new Set(twentyData.map((row) => row.key)).size, 20);
  for (const entry of gallery.cases.filter((item) => item.group === "datos-personas")) {
    const permissions = permissionsOf(entry);
    assert.ok(permissions.includes("formpersondata.manage"), entry.id);
    const reads = entry.app.responses.filter((response) => response.method === "GET" && response.path === personDataApi);
    if (entry.state === "No se pudo cargar") {
      assert.deepEqual(reads.map((response) => response.status), [500], entry.id);
      continue;
    }
    // La de los activos (con `status=Active`) va antes que la lista, que coincide con cualquier consulta.
    assert.deepEqual(reads.map((response) => response.query?.status ?? null), ["Active", null], entry.id);
  }
  assert.equal(responseOf(byState("FRM-Datos-Personas", "20 datos"), "GET", personDataApi).body.totalCount, 20);
  const wide = byState("FRM-Datos-Personas", "20 datos: la tabla a lo ancho");
  assert.equal(responseOf(wide, "GET", personDataApi).body.items.length, 20);
  const sorted = byState("FRM-Datos-Personas", "Ordenado por Zona");
  assert.equal(routeOf(sorted), `/org/datos-de-las-personas?tab=people&sort=${zona.id}`);
  assert.deepEqual(sorted.app.responses.find((response) => response.path === `${personDataApi}/values`).query, { sortAttributeId: zona.id });
});

test("los permisos de cada variante: sin ver usuarios, sin editar los valores, solo lectura y sin cargar los datos", () => {
  const users = (entry) => permissionsOf(entry).filter((permission) => permission.startsWith("users."));
  assert.deepEqual(users(byState("FRM-Datos-Personas", "Los datos")), ["users.read", "users.manage"]);
  assert.deepEqual(users(byState("FRM-Datos-Personas", "Sin ver usuarios")), []);
  assert.deepEqual(users(byState("FRM-Datos-Personas", "Sin editar los valores")), ["users.read"]);
  assert.deepEqual(users(byState("M-FRM-Datos-Personas", "Sin editar los valores")), ["users.read"]);
  for (const board of ["FRM-Editor-16", "M-FRM-Editor-16"]) {
    assert.deepEqual(users(byState(board, "Sin permiso para cargar los datos")), ["users.read"], board);
    const readOnly = permissionsOf(byState(board, "Solo lectura"));
    assert.ok(readOnly.includes("forms.read") && !readOnly.includes("forms.manage"), board);
  }
  // La pestaña «Datos» de la ficha pide administrar usuarios.
  for (const entry of gallery.cases.filter((item) => item.group === "usuario-datos")) assert.ok(permissionsOf(entry).includes("users.manage"), entry.id);
});

test("«Papel» de los campos: «Zona» filtra, lo demás es dato, y el rechazo de cambiarlo dice la pregunta que lo usa", () => {
  for (const entry of gallery.cases.filter((item) => item.group === "catalogo-16")) {
    const detail = entry.app.responses.find((response) => response.method === "GET" && response.path === "/api/organization/forms/catalogs/c-prov");
    assert.ok(detail, entry.id);
    for (const field of detail.body.fields) {
      assert.equal(field.role, field.key === "zona" ? "Filter" : "Data", `${entry.id}: ${field.key}`);
      assert.equal(typeof field.inUse, "boolean", `${entry.id}: ${field.key}`);
    }
  }
  const rejected = responseOf(byState("FRM-Catalogo-16", "Un campo en uso"), "PUT", "/api/organization/forms/catalogs/c-prov");
  assert.equal(rejected.status, 409);
  assert.equal(rejected.body.code, "Forms.Catalog.FieldInUse");
  assert.deepEqual(rejected.body.uses, ["filters"]);
  const [usage] = rejected.body.forms;
  assert.equal(filterReason, `Lo usa un filtro de «${usage.questionLabel}», de ${usage.formName}.`);
  assert.equal(byState("FRM-Catalogo-16", "Un campo en uso").app.readyText, filterReason);
});

test("el editor: «Proveedores a consultar» con «Zona según quien lo recibe», y lo que lee la zona de filtros", () => {
  const catalogs = "/api/organization/forms/catalogs";
  for (const entry of gallery.cases.filter((item) => item.group === "editor-16")) {
    const form = responseOf(entry, "GET", "/api/organization/forms/f-visita").body;
    const providers = form.questions.find((question) => question.fieldId === "q-prov");
    assert.equal(providers.catalogId, "c-prov", entry.id);
    const fields = new Map(responseOf(entry, "GET", `${catalogs}/c-prov`).body.fields.map((field) => [field.id, field]));
    // Cada filtro de la pregunta usa un campo de filtro del catálogo; uno según quien lo recibe, con un dato que elige de su fuente.
    for (const filter of providers.recipientFilters) {
      assert.equal(fields.get(filter.fieldId)?.role, "Filter", `${entry.id}: ${filter.fieldName}`);
      if (filter.mode === "recipient") assert.equal(filter.personDataId, zona.id, entry.id);
    }
    for (const need of [["GET", `${personDataApi}/options`], ["GET", `${catalogs}/sample-members`], ["POST", `${catalogs}/c-prov/offer-maximums`],
      ["POST", `${catalogs}/c-prov/offer-previews`]]) assert.ok(responseOf(entry, ...need), `${entry.id}: ${need.join(" ")}`);
  }
  assert.equal(responseOf(byState("FRM-Editor-16", "Más opciones que el tope"), "POST", `${catalogs}/c-prov/offer-maximums`).body.max, 240);
  assert.equal(responseOf(byState("FRM-Editor-16", "Le falta el dato"), "POST", `${catalogs}/c-prov/offer-previews`).body.status, "RecipientDataMissing");
  assert.equal(responseOf(byState("FRM-Editor-16", "El filtro no funciona"), "POST", `${catalogs}/c-prov/offer-previews`).body.status, "FilterUnavailable");
});

test("«Visita a cliente» es como la devuelve el back: cada «Varias opciones» con su mínimo y su máximo, y lo que puede según los permisos", () => {
  // Con el mínimo en null el editor arma 1 y abre la ficha con cambios: «Publicar en WhatsApp» queda apagado («Primero guardá los cambios.»).
  for (const entry of gallery.cases.filter((item) => item.group === "editor-16" || item.group === "publicar-16")) {
    const form = responseOf(entry, "GET", "/api/organization/forms/f-visita").body;
    for (const question of form.questions.filter((item) => item.type === "MultiChoice")) {
      const { minSelections: min, maxSelections: max } = question;
      assert.ok(Number.isInteger(min) && Number.isInteger(max) && min >= 0 && min <= max, `${entry.id}: ${question.label}`);
      assert.equal(question.required, min > 0, `${entry.id}: ${question.label}`);
    }
    // El back calcula canManage y canPublish con los permisos de quien pide: «Solo lectura» no muestra Editar, Subir, Bajar ni Quitar.
    const permissions = permissionsOf(entry);
    assert.equal(form.canManage, permissions.includes("forms.manage"), entry.id);
    assert.equal(form.canPublish, permissions.includes("forms.publish"), entry.id);
  }
});

test("la pestaña «Datos» espera textos que se leen: el valor de un dato de texto va en su caja, que getByText no lee", () => {
  for (const entry of gallery.cases.filter((item) => item.group === "usuario-datos")) {
    const reading = responseOf(entry, "GET", `${personDataApi}/members/member-tomas`).body;
    const inBoxes = reading.definitions.filter((item) => item.type === "Text").map((item) => reading.values[item.id]?.label).filter(Boolean);
    assert.ok(inBoxes.length > 0, entry.id);
    for (const text of [entry.app.readyText, ...(entry.app.readyTexts ?? [])].filter(Boolean)) assert.ok(!inBoxes.includes(text), `${entry.id}: ${text}`);
  }
});

test("publicar: los avisos no frenan, los problemas sí, y el filtro que deja demasiadas opciones es el único fijo de la pregunta", () => {
  const codes = new Set(["MaxOptionsPerRecipient", "NoOptionsForRecipients", "PeopleWithoutData", "NotForCustomers"]);
  for (const entry of gallery.cases.filter((item) => item.group === "publicar-16")) {
    const check = responseOf(entry, "POST", "/api/organization/forms/f-visita/publication-checks").body;
    assert.equal(check.canPublish, check.issues.length === 0, entry.id);
    assert.ok(check.warnings.length > 0 && check.warnings.every((warning) => codes.has(warning.code) && warning.fieldId === "q-prov"), entry.id);
  }
  const both = byState("FRM-Publicar-16", "Problemas y avisos");
  const [issue] = responseOf(both, "POST", "/api/organization/forms/f-visita/publication-checks").body.issues;
  assert.equal(issue.code, "Forms.Draft.CatalogTooLarge");
  const filters = responseOf(both, "GET", "/api/organization/forms/f-visita").body.questions.find((question) => question.fieldId === issue.fieldId).recipientFilters;
  assert.deepEqual(filters.map((filter) => filter.mode), ["fixed"]);
  assert.ok(both.app.readyTexts.includes(peopleWithoutText));
  assert.equal(responseOf(byState("FRM-Publicar-16", "Para los dos: un cliente"), "GET", "/api/organization/forms/f-visita").body.audience, "Both");
});

test("mandar desde un chat: cada motivo de no poder mandar, en la bandeja de su chat, y el cliente es Martina López", () => {
  const expected = { "Le falta el dato": ["internal", "Forms.Offer.RecipientDataMissing"], "El filtro no funciona": ["internal", "Forms.Offer.FilterUnavailable"],
    "A un cliente": ["customer", "Forms.Offer.NotForCustomers"] };
  for (const entry of gallery.cases.filter((item) => item.group === "chats-formulario-16")) {
    const [chatName, code] = expected[entry.state];
    const chat = chats[chatName];
    assert.equal(routeOf(entry), chat.route, entry.id);
    const list = responseOf(entry, "GET", `/api/organization/whatsapp/${chat.inbox}/conversations/${chat.id}/forms`);
    assert.ok(list, entry.id);
    const forms = list.body.forms.items;
    assert.deepEqual(forms.map((form) => [form.name, form.offerProblems.map((problem) => problem.code)]), [["Visita a cliente", [code]]], entry.id);
    assert.equal(entry.app.responses.filter((response) => response.path === list.path).length, 1, `${entry.id}: la lista de la E14 no queda debajo`);
    assert.ok(!JSON.stringify(entry.app.responses).includes("Valeria Gómez"), entry.id);
  }
});

test("la planilla: la subcolumna de un filtro es «Proveedor · Zona», apagada por defecto, y solo la versión 2 sella la zona", () => {
  const zoneColumn = partColumns16.columns.find((column) => column.key === zoneKeyOf(partFields.proveedor));
  assert.deepEqual([zoneColumn.label, zoneColumn.catalogField.role], ["Proveedor · Zona", "Filter"]);
  for (const column of partColumns16.columns.filter((item) => item.catalogField && item !== zoneColumn)) assert.equal(column.catalogField.role, "Data", column.key);
  for (const row of partRows16) {
    const fields = row.values[partFields.proveedor].choices[0].fields.map((field) => field.key);
    assert.deepEqual(fields, row.versionNumber === 2 ? ["cuit", "plazo_de_pago", "zona"] : [], row.displayNumber);
  }
  const on = byState("FRM-Respuestas-16", "Prendida");
  assert.equal(new URLSearchParams(routeOf(on).split("?")[1]).get("columns"), zoneKeyOf(partFields.proveedor));
  for (const entry of gallery.cases.filter((item) => item.board === "M-FRM-Respuestas-16")) {
    const columns = responseOf(entry, "GET", "/api/organization/forms/f-visita/records/columns");
    if (columns) assert.ok(columns.body.columns.some((column) => column.label === "Cliente · Zona" && column.catalogField.role === "Filter"), entry.id);
  }
});
