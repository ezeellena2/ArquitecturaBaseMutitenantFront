import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { boardChoices, canvas, validateManifest } from "./capturar-etapa.mjs";
import { boardWidths } from "./galeria-etapa-12.mjs";
import {
  activeRows, buildGallery, formsApi, galleryBoards, galleryFile, galleryNow, galleryText, longOption, mePublishOnly, meReadOnly, meRecordsOnly,
  reactivateCheck, retirements, rows, surveyDetail, texts,
} from "./galeria-etapa-17.mjs";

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
const responsesOf = (entry, method, apiPath) => entry.app.responses.filter((response) => response.method === method && response.path === apiPath);
const responseOf = (entry, method, apiPath) => responsesOf(entry, method, apiPath)[0];
const surveyApi = `${formsApi}/${rows.relevamiento.id}`;

test("el JSON de la galería es el que arma el generador: nadie lo editó a mano ni quedó viejo", () => {
  assert.equal(readFileSync(path.join(root, galleryFile), "utf8").replace(/\r\n/gu, "\n"), galleryText(),
    "Volvé a escribirlo con node scripts/galeria-etapa-17.mjs.");
});

test("la galería pasa la validación de capturar-etapa: estados del lienzo, anchos aprobados y arnés visual", () => {
  assert.doesNotThrow(() => validateManifest(gallery));
  assert.equal(gallery.stage, "17");
});

test("son los siete tableros de la verificación de la E17: la lista y el editor con su teléfono, y los tres diálogos a 1440", () => {
  assert.deepEqual(galleryBoards.map(([board]) => board), ["FRM-Formularios-17", "M-FRM-Formularios-17", "FRM-Editor-Baja", "M-FRM-Editor-Baja",
    "FRM-Dar-De-Baja", "FRM-Reactivar-Eliminar", "FRM-Copiar"]);
  assert.deepEqual([...new Set(entries.map((entry) => entry.board))], galleryBoards.map(([board]) => board));
  for (const board of ["FRM-Dar-De-Baja", "FRM-Reactivar-Eliminar", "FRM-Copiar"])
    assert.deepEqual([...new Set(entries.filter((entry) => entry.board === board).map((entry) => entry.viewport.width))], [1440], board);
});

test("cada estado de cada tablero está una vez por ancho, y ninguno queda pendiente", () => {
  for (const [board] of galleryBoards) {
    const states = boardChoices(path.join(canvas, `${board}.dc.html`)).estado;
    for (const width of boardWidths(board)) {
      const here = entries.filter((entry) => entry.board === board && entry.viewport.width === width);
      assert.deepEqual(here.map((entry) => entry.label).sort(), [...states].sort(), `${board} a ${width}`);
    }
  }
  assert.equal(new Set(entries.map((entry) => entry.id)).size, entries.length, "Los ids no se repiten.");
  assert.deepEqual(gallery.pending, []);
  assert.equal(gallery.cases.length, 105);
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

test("cada caso tiene una sesión con Formularios, la hora de la galería y solo rutas de la API simuladas", () => {
  for (const entry of gallery.cases) {
    const [me, untaken] = entry.app.responses;
    assert.equal(me.path, "/api/me", entry.id);
    assert.ok(me.body.features.includes("forms"), entry.id);
    assert.deepEqual(me.body.permissions, me.body.effectivePermissions.organization, entry.id);
    assert.equal(untaken.path, "/api/organization/whatsapp/untaken", entry.id);
    assert.equal(entry.app.now, galleryNow, entry.id);
    assert.match(routeOf(entry), /^\/org\/formularios(\/f-relevamiento)?(\?|$)/u, entry.id);
    for (const response of entry.app.responses) assert.match(response.path, /^\/api\//u, entry.id);
    // Un error simulado es ProblemDetails con su código y su traceId, como el back.
    for (const response of entry.app.responses.filter((item) => item.status >= 400))
      assert.ok(response.body.code && response.body.traceId && response.body.status === response.status, `${entry.id}: ${response.path}`);
    // Lo que cuelga es una ruta de la API, y la acción que lo dispara va en el caso.
    if (entry.app.hang) assert.match(entry.app.hang.path, /^\/api\//u, entry.id);
  }
});

test("la lista: cinco activos y uno de baja, y lo de cada «Estado» va antes que la lista, que coincide con cualquier consulta", () => {
  const relevamiento = rows.relevamiento;
  assert.ok(relevamiento.deactivatedAtUtc && relevamiento.hasRecords, "«Relevamiento de obra» está de baja y tiene respuestas.");
  assert.deepEqual([relevamiento.openSends, relevamiento.retirement, relevamiento.recordCount, relevamiento.lastRecord.displayNumber],
    [2, retirements.pending, 12, "REL-000012"]);
  assert.ok(!activeRows.includes(relevamiento) && activeRows.every((item) => item.deactivatedAtUtc === null));
  assert.deepEqual(activeRows.map((item) => item.name), [...activeRows.map((item) => item.name)].sort((a, b) => a.localeCompare(b, "es")), "De la A a la Z.");
  // «Borrar» apagado por su motivo: con respuestas, con envíos abiertos; el borrador y «Pedido de herramientas» no tienen ninguno.
  assert.ok(rows.visita.hasRecords && rows.inspeccion.openSends > 0 && !rows.inspeccion.hasRecords);
  for (const item of [rows.reclamo, rows.herramientas]) assert.deepEqual([item.hasRecords, item.openSends, item.recordCount], [false, 0, 0], item.name);
  for (const entry of gallery.cases.filter((item) => item.group === "formularios-17" && responseOf(item, "GET", `${formsApi}/filter-counts`))) {
    const reads = responsesOf(entry, "GET", formsApi);
    if (reads.length === 0 || reads.some((response) => response.status >= 400)) continue;
    const generic = reads.findIndex((response) => !response.query);
    assert.ok(generic >= 0 && reads.slice(generic + 1).every((response) => response.query === undefined), `${entry.id}: la genérica va última`);
    const filterCounts = responseOf(entry, "GET", `${formsApi}/filter-counts`).body;
    assert.equal(filterCounts.all, reads[generic].body.totalCount, entry.id);
    const deactivated = reads.find((response) => response.query?.status === "Deactivated");
    if (deactivated) assert.equal(filterCounts.deactivated, deactivated.body.totalCount, entry.id);
  }
  const publishing = byState("FRM-Formularios-17", "Acciones mientras se publica");
  const visita = responsesOf(publishing, "GET", formsApi).find((response) => !response.query).body.items.find((item) => item.id === rows.visita.id);
  assert.deepEqual(visita.publication, { state: "Publishing", versionNumber: 4 });
  assert.equal(texts.publishing, "Se está publicando la versión 4.");
});

test("los permisos de cada variante: solo publicar, solo lectura y quien solo ve respuestas", () => {
  const forms = (entry) => permissionsOf(entry).filter((permission) => permission.startsWith("forms."));
  assert.deepEqual(forms({ app: { responses: [{ body: mePublishOnly }] } }), ["forms.read", "forms.publish"]);
  assert.deepEqual(forms(byState("FRM-Formularios-17", "Solo puede publicar")), ["forms.read", "forms.publish"]);
  assert.deepEqual(forms(byState("FRM-Formularios-17", "Solo lectura")), ["forms.read"]);
  assert.deepEqual(permissionsOf(byState("FRM-Formularios-17", "Solo lectura")), meReadOnly.effectivePermissions.organization);
  for (const [board, name] of [["FRM-Formularios-17", "Quien solo ve respuestas"], ["FRM-Formularios-17", "Quien solo ve respuestas: dados de baja"],
    ["M-FRM-Formularios-17", "Quien solo ve respuestas"], ["M-FRM-Formularios-17", "Quien solo ve respuestas: filtros"]]) {
    const entry = byState(board, name);
    assert.deepEqual(permissionsOf(entry), meRecordsOnly.effectivePermissions.organization, entry.id);
    assert.deepEqual(forms(entry), [], entry.id);
    // Sin ver formularios, la lista sale de «overview», con el filtro de los de baja antes que la genérica.
    assert.deepEqual(responsesOf(entry, "GET", `${formsApi}/overview`).map((response) => response.query?.status ?? null), ["Deactivated", null], entry.id);
  }
  // «Sin permiso»: ni formularios ni respuestas (los catálogos son de otra pantalla).
  const none = permissionsOf(byState("FRM-Formularios-17", "Sin permiso")).filter((permission) => /^form(s|records)\./u.test(permission));
  assert.deepEqual(none, []);
});

test("el editor del dado de baja: la ficha, su retiro y lo que se lee al abrir la ⓘ", () => {
  const form = surveyDetail();
  assert.deepEqual([form.activeVersion.number, form.deactivated.atUtc, form.retirement], [2, rows.relevamiento.deactivatedAtUtc, retirements.pending]);
  assert.ok(form.questions.some((item) => item.options.some((option) => option.label === longOption)));
  for (const entry of gallery.cases.filter((item) => item.group === "editor-baja")) {
    assert.ok(routeOf(entry).startsWith(`/org/formularios/${rows.relevamiento.id}`), entry.id);
    const detail = responsesOf(entry, "GET", surveyApi);
    assert.ok(detail.length > 0 && detail.every((response) => response.body.deactivated && response.body.activeVersion.number === 2), entry.id);
    assert.deepEqual(responseOf(entry, "GET", `${surveyApi}/lifecycle`).body, { openSends: 2, lastExpiresAtUtc: "2026-10-10T21:40:00Z", recordCount: 12,
      retirement: retirements.pending }, entry.id);
  }
  const retirementOf = (board, name) => responseOf(byState(board, name), "GET", surveyApi).body.retirement;
  assert.deepEqual(retirementOf("FRM-Editor-Baja", "Ya deprecado"), retirements.deprecated);
  assert.deepEqual(retirementOf("M-FRM-Editor-Baja", "Ya deprecado"), retirements.deprecated);
  assert.deepEqual(retirementOf("FRM-Editor-Baja", "Sin confirmar en WhatsApp"), retirements.uncertain);
  assert.deepEqual(retirementOf("FRM-Editor-Baja", "No se pudo deprecar"), retirements.needsAttention);
  // Reactivando: la ficha con la publicación de la versión 3 y su consulta dicen el mismo estado.
  for (const [name, state] of [["Reactivando: publicando", "Publishing"], ["Reactivando: sin confirmar", "Unconfirmed"], ["Reactivando: necesita revisión", "NeedsReview"]]) {
    const entry = byState("FRM-Editor-Baja", name);
    assert.equal(responseOf(entry, "GET", surveyApi).body.publication.state, state, entry.id);
    assert.equal(responseOf(entry, "GET", `${surveyApi}/publications/pub-3`).body.state, state, entry.id);
  }
});

test("reactivar: el chequeo dice que reactiva con la versión 3 y la respuesta siguiente, y lo que sigue a descartar o a una que no salió", () => {
  const check = reactivateCheck();
  assert.equal(check.reactivates, true);
  assert.equal(check.nextVersionNumber, rows.relevamiento.activeVersionNumber + 1);
  assert.equal(check.nextRecordNumber, `REL-${String(rows.relevamiento.recordCount + 1).padStart(6, "0")}`);
  assert.equal(check.canPublish, true);
  assert.equal(reactivateCheck({ issues: [{ code: "WhatsApp.Flow.TextTooLong" }] }).canPublish, false);
  for (const [board, name] of [["FRM-Reactivar-Eliminar", "Reactivar"], ["FRM-Editor-Baja", "Reactivando: no salió"], ["M-FRM-Editor-Baja", "Reactivar"],
    ["M-FRM-Formularios-17", "Reactivar"]]) {
    const entry = byState(board, name);
    assert.equal(responseOf(entry, "POST", `${surveyApi}/publication-checks`).body.reactivates, true, entry.id);
  }
  assert.equal(new URLSearchParams(routeOf(byState("M-FRM-Formularios-17", "Reactivar")).split("?")[1]).get("reactivate"), "1");
  // Descartada: el back responde la descartada como Failed y la ficha, releída después, vuelve a estar de baja sin publicación.
  for (const board of ["FRM-Editor-Baja", "M-FRM-Editor-Baja"]) {
    const entry = byState(board, "Reactivando: descartada");
    const discardPath = `${surveyApi}/publications/pub-3/discard`;
    assert.equal(responseOf(entry, "POST", discardPath).body.state, "Failed", entry.id);
    const [after] = responsesOf(entry, "GET", surveyApi);
    assert.deepEqual([after.afterResponse, after.body.publication], [{ method: "POST", path: discardPath }, null], entry.id);
    assert.equal(entry.app.readyText, texts.discarded, entry.id);
  }
  // No salió: la publicación aceptada (202) que su consulta da por fallida, y la ficha releída después dice Failed.
  const failed = byState("FRM-Editor-Baja", "Reactivando: no salió");
  assert.equal(responseOf(failed, "POST", `${surveyApi}/publications`).status, 202);
  assert.equal(responseOf(failed, "GET", `${surveyApi}/publications/pub-3`).body.state, "Failed");
  const [after] = responsesOf(failed, "GET", surveyApi);
  assert.deepEqual([after.afterResponse, after.body.publication.state], [{ method: "POST", path: `${surveyApi}/publications` }, "Failed"]);
  assert.deepEqual(failed.app.readyTexts, [texts.failed, "No se pudo publicar la versión 3"]);
});

test("dar de baja, borrar y copiar salen del ⋮ de la fila, con lo que el servidor responde a cada uno", () => {
  for (const entry of gallery.cases.filter((item) => ["dar-de-baja", "copiar"].includes(item.group) || (item.group === "reactivar-eliminar" && item.state.startsWith("Borr"))
    || (item.group === "reactivar-eliminar" && item.state === "No se pudo borrar"))) {
    assert.equal(routeOf(entry), "/org/formularios", entry.id);
    assert.equal(entry.app.actions[0].key, "Enter", entry.id);
    assert.match(entry.app.actions[0].name, /^Acciones de /u, entry.id);
  }
  const visitaApi = `${formsApi}/${rows.visita.id}`;
  assert.equal(responseOf(byState("FRM-Dar-De-Baja", "Con envíos abiertos"), "GET", `${visitaApi}/lifecycle`).body.openSends, 2);
  assert.equal(responseOf(byState("FRM-Dar-De-Baja", "Sin envíos abiertos"), "GET", `${visitaApi}/lifecycle`).body.openSends, 0);
  // Un 500 no dice si salió: el que falla va antes que el que da de baja, para que gane.
  const notDone = responsesOf(byState("FRM-Dar-De-Baja", "No se pudo"), "POST", `${visitaApi}/deactivation`);
  assert.deepEqual(notDone.map((response) => response.status), [500, 200]);
  const conflict = responseOf(byState("FRM-Reactivar-Eliminar", "No se pudo borrar"), "DELETE", `${formsApi}/${rows.reclamo.id}`);
  assert.deepEqual([conflict.status, conflict.body.code], [409, "Forms.Definition.HasOpenSends"]);
  // Borrar un publicado: «Pedido de herramientas» está en la lista y su retiro espera; el borrador no tiene Flows.
  const published = byState("FRM-Reactivar-Eliminar", "Borrar un publicado");
  assert.ok(responsesOf(published, "GET", formsApi).find((response) => !response.query).body.items.some((item) => item.id === rows.herramientas.id));
  assert.deepEqual(responseOf(published, "GET", `${formsApi}/${rows.herramientas.id}/lifecycle`).body.retirement, retirements.pending);
  assert.equal(responseOf(byState("FRM-Reactivar-Eliminar", "Borrar un borrador"), "GET", `${formsApi}/${rows.reclamo.id}/lifecycle`).body.retirement, null);
  const taken = responseOf(byState("FRM-Copiar", "Prefijo ocupado"), "POST", `${visitaApi}/copies`);
  assert.deepEqual([taken.status, taken.body.code, Object.keys(taken.body.errors)], [409, "Forms.Definition.PrefixTaken", ["prefix"]]);
  for (const entry of gallery.cases.filter((item) => item.group === "copiar"))
    assert.deepEqual(responseOf(entry, "GET", `${visitaApi}/copy-proposal`).body, { name: "Visita a cliente (copia)", prefix: "VIS2" }, entry.id);
});

test("los textos que se esperan ver son los de forms.json", () => {
  const flat = (node) => (typeof node === "string" ? [node] : Object.values(node).flatMap(flat));
  const strings = flat(JSON.parse(readFileSync(path.join(root, "src/modules/forms/locales/es/forms.json"), "utf8")))
    .filter((text) => text.replace(/\{\{[^}]+\}\}/gu, "").trim().length >= 10);
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const matches = (template, text) => new RegExp(`^${template.split(/\{\{[^}]+\}\}/u).map(escape).join(".+?")}$`, "u").test(text);
  for (const [key, text] of Object.entries(texts)) assert.ok(strings.some((template) => matches(template, text)), `${key}: ${text}`);
});
