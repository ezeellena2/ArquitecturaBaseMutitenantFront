import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { boardChoices, canvas, validateManifest } from "./capturar-etapa.mjs";
import { boardWidths } from "./galeria-etapa-12.mjs";
import {
  amountTotal, buildGallery, exportFileName, forms, galleryBoards, galleryFile, galleryNow, galleryText, isSale, listRows, partColumns, partFields,
  partRows, partRowsByCuit, recordGuid, visitColumns, visitDashboard, visitDetail, visitFields, visitRows, visitRowsByClient,
} from "./galeria-etapa-15.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const gallery = buildGallery();
const entries = [...gallery.cases, ...gallery.pending];
const routeOf = (entry) => new URLSearchParams(entry.app.path.split("?")[1]).get("route");
const permissionsOf = (entry) => entry.app.responses[0].body.effectivePermissions.organization;

test("el JSON de la galería es el que arma el generador: nadie lo editó a mano ni quedó viejo", () => {
  assert.equal(readFileSync(path.join(root, galleryFile), "utf8").replace(/\r\n/gu, "\n"), galleryText(),
    "Volvé a escribirlo con node scripts/galeria-etapa-15.mjs.");
});

test("la galería pasa la validación de capturar-etapa: estados del lienzo, anchos aprobados y arnés visual", () => {
  assert.doesNotThrow(() => validateManifest(gallery));
  assert.equal(gallery.stage, "15");
});

test("son los once tableros que nombra la spec de la E15, cada compu con su teléfono", () => {
  assert.deepEqual(galleryBoards.map(([board]) => board), ["FRM-Formularios-15", "M-FRM-Formularios-15", "FRM-Respuestas", "M-FRM-Respuestas",
    "FRM-Respuestas-Filtros", "FRM-Respuesta", "M-FRM-Respuesta", "FRM-Respuesta-Completa", "FRM-Respuestas-Exportar", "FRM-Tablero", "M-FRM-Tablero"]);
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
  // Solo queda afuera la planilla que relee: el arnés cuelga todos los pedidos a una ruta o ninguno.
  assert.deepEqual(gallery.pending.map((entry) => entry.id), ["frm-respuestas-vuelve-a-leer"]);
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

test("cada caso tiene la sesión de la Dueña con Formularios, la hora del tablero y solo rutas de la API simuladas", () => {
  for (const entry of gallery.cases) {
    const [me, untaken] = entry.app.responses;
    assert.equal(me.path, "/api/me", entry.id);
    assert.ok(me.body.features.includes("forms"), entry.id);
    assert.equal(untaken.path, "/api/organization/whatsapp/untaken", entry.id);
    assert.equal(entry.app.now, galleryNow);
    assert.match(routeOf(entry), /^\/org\/formularios(\?|\/f-(visita|repuesto)\/|$)/u, entry.id);
    for (const response of entry.app.responses) assert.match(response.path, /^\/api\//u, entry.id);
    // Un error simulado es ProblemDetails con su código y su traceId, como el back.
    for (const response of entry.app.responses.filter((item) => item.status >= 400)) {
      assert.ok(response.body.code && response.body.traceId && response.body.status === response.status, `${entry.id}: ${response.path}`);
    }
  }
});

test("la planilla, el tablero y la respuesta piden lo que la pantalla lee, y lo propio del estado va antes que lo de siempre", () => {
  const needs = {
    respuestas: ["GET columns", "POST facets", "POST search"],
    tablero: ["GET columns", "POST facets", "POST dashboard", "GET dashboard-settings"],
    completa: ["GET columns", "GET record", "POST navigation"],
  };
  for (const entry of gallery.cases) {
    const route = routeOf(entry);
    const formId = route.match(/\/f-(visita|repuesto)\//u)?.[0].slice(1, -1);
    if (!formId || /^No tenés permiso$/u.test(entry.app.readyText ?? "")) continue;
    const records = `/api/organization/forms/${formId}/records`;
    const named = (response) => {
      if (response.path === `/api/organization/forms/${formId}/dashboard-settings`) return `${response.method} dashboard-settings`;
      const rest = response.path.startsWith(`${records}/`) ? response.path.slice(records.length + 1) : null;
      if (rest === null) return null;
      return `${response.method} ${/^[0-9a-f-]{36}$/u.test(rest) ? "record" : /^[0-9a-f-]{36}\/navigation$/u.test(rest) ? "navigation" : rest}`;
    };
    const mocked = new Set(entry.app.responses.map(named));
    const screen = route.includes("/completa") ? "completa" : route.includes("/tablero") ? "tablero" : "respuestas";
    for (const need of needs[screen]) assert.ok(mocked.has(need), `${entry.id}: ${need}`);
    if (route.includes("respuesta=")) for (const need of ["GET record", "POST navigation"]) assert.ok(mocked.has(need), `${entry.id}: ${need}`);
    // El arnés usa la primera respuesta que coincide: la que espera a otra va antes que la de siempre de esa ruta.
    entry.app.responses.forEach((response, index) => {
      if (!response.afterResponse) return;
      const usual = entry.app.responses.findIndex((other) => other !== response && other.method === response.method && other.path === response.path && !other.afterResponse);
      assert.ok(usual > index, `${entry.id}: ${response.path}`);
    });
  }
});

test("los permisos de cada variante: sin exportar, solo respuestas, solo formularios y sin Formularios", () => {
  const byState = (board, name) => gallery.cases.find((entry) => entry.board === board && entry.state === name);
  assert.ok(permissionsOf(byState("FRM-Respuestas", "Planilla")).includes("formrecords.export"));
  assert.ok(!permissionsOf(byState("FRM-Respuestas", "Sin permiso para exportar")).includes("formrecords.export"));
  assert.ok(permissionsOf(byState("FRM-Respuestas", "Sin permiso para exportar")).includes("formrecords.read"));
  const onlyRecords = permissionsOf(byState("FRM-Formularios-15", "Quien solo ve respuestas"));
  assert.ok(onlyRecords.includes("formrecords.read") && !onlyRecords.includes("forms.read"));
  assert.ok(byState("FRM-Formularios-15", "Quien solo ve respuestas").app.responses.some((response) => response.path === "/api/organization/forms/overview"));
  const onlyForms = permissionsOf(byState("FRM-Respuestas", "Sin permiso"));
  assert.ok(onlyForms.includes("forms.read") && !onlyForms.some((permission) => permission.startsWith("formrecords.")));
  const none = permissionsOf(byState("FRM-Formularios-15", "Sin permiso"));
  assert.ok(!none.some((permission) => permission.startsWith("forms.") || permission.startsWith("formrecords.")));
});

test("las filas siguen al contrato: cada valor es de una columna, la versión 1 de «Pedir repuesto» no sella el CUIT y lo vacío va al final", () => {
  const known = (columns) => new Set(columns.columns.map((column) => column.fieldId));
  for (const [rows, columns] of [[visitRows, visitColumns], [partRows, partColumns]]) {
    for (const row of rows) for (const fieldId of Object.keys(row.values)) assert.ok(known(columns).has(fieldId), `${row.displayNumber}: ${fieldId}`);
    const times = rows.map((row) => Date.parse(row.submittedAtUtc));
    assert.deepEqual(times, [...times].sort((left, right) => right - left), "La planilla llega de la más reciente a la más vieja.");
  }
  assert.equal(visitRows.length, 10, "Una página de 10.");
  assert.ok(visitRows.some((row) => row.respondent.kind === "Contact"), "Con un cliente en la página va «Es cliente».");
  assert.ok(visitRows.some((row) => row.values[visitFields.monto] === null), "Una opcional sin respuesta.");
  assert.ok(visitRows.some((row) => !(visitFields.fallas in row.values)), "Una de antes de la pregunta: «—».");
  for (const row of partRows) {
    const fields = row.values[partFields.proveedor].choices[0].fields;
    assert.equal(fields.length, row.versionNumber === 2 ? 2 : 0, row.displayNumber);
  }
  const cuits = partRowsByCuit.map((row) => row.values[partFields.proveedor].choices[0].fields[0]?.value ?? null);
  assert.deepEqual(cuits.slice(0, 3), ["30-70988123-4", "30-71234567-1", "33-71011223-9"]);
  assert.ok(cuits.slice(3).every((cuit) => cuit === null));
  assert.deepEqual(visitRowsByClient.map((row) => row.values[visitFields.cliente].choices[0].label).slice(0, 2), ["Corralón El Puente", "Corralón El Puente"]);
  assert.ok(visitRows.filter(isSale).length > 0 && visitRows.filter(isSale).every((row) => Date.parse(row.submittedAtUtc) >= Date.parse(galleryNow) - 7 * 86_400_000));
  assert.equal(visitDetail(126).values[visitFields.fecha].date, "2026-10-13", "La fecha de la visita es la del día, en la hora de Buenos Aires.");
  assert.equal(recordGuid(126), visitRows.find((row) => row.displayNumber === "VIS-000126").id);
});

test("el tablero suma lo que dice: los días y las semanas cuentan 24 y los montos dan el total y el promedio", () => {
  for (const period of ["Day", "Week"]) {
    const board = visitDashboard(period);
    assert.equal(board.buckets.reduce((sum, bucket) => sum + bucket.count, 0), board.total, period);
    const [amounts] = board.numbers;
    assert.equal(amounts.buckets.reduce((sum, bucket) => sum + Number(bucket.total), 0), amountTotal, period);
    assert.equal(Number(amounts.sum), amountTotal);
    assert.equal(amounts.average, (amountTotal / board.total).toFixed(2));
    assert.equal(board.respondents.reduce((sum, row) => sum + row.count, 0) + board.respondentsOthers.count, board.total);
  }
  assert.deepEqual(visitDashboard("Week").buckets.map((bucket) => bucket.start), ["2026-09-21", "2026-09-28", "2026-10-05", "2026-10-12"],
    "Las semanas empiezan el lunes.");
  assert.equal(visitDashboard("Week").buckets.at(-1).count, visitRows.length, "La última semana es la primera página.");
});

test("el listado y el Excel: la última respuesta de «Visita a cliente» es la primera de la planilla y el archivo lleva el nombre y el día", () => {
  const visit = listRows.find((row) => row.id === "f-visita");
  assert.equal(visit.lastRecord.id, visitRows[0].id);
  assert.equal(visit.recordCount, forms.visita.total);
  assert.equal(exportFileName(forms.visita), "Visita a cliente-2026-10-15.xlsx");
  const exported = gallery.cases.filter((entry) => entry.state === "Exportado");
  assert.equal(exported.length, 3, "En la compu y en los dos anchos del teléfono.");
  for (const entry of exported) {
    const response = entry.app.responses.find((item) => item.path.endsWith("/records/export"));
    assert.ok(response.rawBody && response.contentType.includes("spreadsheetml") && response.headers["Content-Disposition"].includes("Visita%20a%20cliente"), entry.id);
  }
});

test("cada clic nombra el botón entero: «Filtros 1» con un filtro aplicado y «Columnas» del Excel con lo elegido, no su ⓘ", () => {
  // En la verificación de la E15, «Filtros» exacto no encontró «Filtros 1» y «Columnas» por una parte encontró también
  // «Más información sobre Columnas»: Playwright cortó por modo estricto.
  const clicks = gallery.cases.flatMap((entry) => entry.app.actions.filter((action) => action.type === "click").map((action) => ({ entry, action })));
  const sheetFilters = clicks.filter(({ action }) => /^Filtros( \d+)?$/u.test(action.name) && !action.within);
  assert.ok(sheetFilters.length > 0);
  for (const { entry, action } of sheetFilters) {
    const applied = new URLSearchParams(routeOf(entry)?.split("?")[1] ?? "").has("versions") ? 1 : 0;
    assert.equal(action.name, applied ? `Filtros ${applied}` : "Filtros", entry.id);
  }
  const columns = clicks.filter(({ action }) => action.within?.name === "Exportar respuestas a Excel" && action.name.startsWith("Columnas"));
  assert.ok(columns.length >= 2);
  for (const { entry, action } of columns) assert.deepEqual([action.name, action.exact], ["Columnas Todas las preguntas", true], entry.id);
});

test("las respuestas de la galería llevan el canal como lo guarda el back («whatsapp», contrato de la E14)", () => {
  const channels = new Set(JSON.stringify(gallery).match(/"channel":"[^"]*"/gu));
  assert.deepEqual([...channels], ['"channel":"whatsapp"']);
});

test("«Por semana» aprieta «Semana» en el segmentado «Día | Semana | Mes» de FRM-Tablero, sin la lista de «Agrupar por»", () => {
  const weekly = gallery.cases.filter((entry) => entry.app.actions.some((action) => action.name === "Semana"));
  assert.equal(weekly.length, 1);
  assert.deepEqual(weekly[0].app.actions.map(({ type, role, name, exact }) => ({ type, role, name, exact })),
    [{ type: "click", role: "button", name: "Semana", exact: true }]);
  assert.ok(!JSON.stringify(gallery).includes("Agrupar por:"));
});
