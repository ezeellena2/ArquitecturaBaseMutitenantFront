import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { boardChoices, canvas, validateManifest } from "./capturar-etapa.mjs";
import { boardWidths } from "./galeria-etapa-12.mjs";
import {
  buildGallery, columns, conversationTitle, galleryBoards, galleryFile, galleryNow, galleryText, reportApi, reportId, rows, texts, title,
} from "./galeria-etapa-catalogo-y-reportes.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const back = path.resolve(root, "..", "ArquitecturaBaseMutitenant");
const gallery = buildGallery();
const assistant = JSON.parse(readFileSync(path.join(root, "src", "modules", "assistant", "locales", "es", "assistant.json"), "utf8")).reportCard;
const reportOf = (entry) => entry.app.responses.find((response) => response.method === "GET" && response.path === reportApi);

test("el JSON de la galería es el que arma el generador: nadie lo editó a mano ni quedó viejo", () => {
  assert.equal(readFileSync(path.join(root, galleryFile), "utf8").replace(/\r\n/gu, "\n"), galleryText(),
    "Volvé a escribirlo con node scripts/galeria-etapa-catalogo-y-reportes.mjs.");
});

test("la galería pasa la validación de capturar-etapa: estados del lienzo, anchos aprobados y arnés visual", () => {
  assert.doesNotThrow(() => validateManifest(gallery));
  assert.equal(gallery.stage, "catalogo-y-reportes");
});

test("la tarjeta de reporte está en cada estado del tablero F0, una vez por ancho: 1440, 390 y 320", () => {
  assert.deepEqual(galleryBoards.map(([board]) => board), ["Asistente-Org-Reporte", "M-Asistente-Org-Reporte"]);
  for (const [board] of galleryBoards) {
    const states = boardChoices(path.join(canvas, `${board}.dc.html`)).estado;
    for (const width of boardWidths(board)) {
      const here = gallery.cases.filter((entry) => entry.board === board && entry.viewport.width === width);
      assert.deepEqual(here.map((entry) => entry.label).sort(), [...states].sort(), `${board} a ${width}`);
    }
  }
  assert.deepEqual([...new Set(gallery.cases.map((entry) => entry.viewport.width))].sort(), [1440, 320, 390].sort());
  assert.equal(new Set(gallery.cases.map((entry) => entry.id)).size, gallery.cases.length);
  assert.deepEqual(gallery.pending, []);
  assert.equal(gallery.cases.length, 18);
});

test("a 320 va lo mismo que a 390", () => {
  for (const entry of gallery.cases.filter((item) => item.viewport.width === 320)) {
    const phone = gallery.cases.find((other) => other.id === entry.id.replace(/-320$/u, ""));
    assert.ok(phone && phone.viewport.width === 390, entry.id);
    assert.deepEqual(entry.app, phone.app, entry.id);
  }
});

test("cada caso abre la conversación del reporte con la sesión de las acciones, que tiene WhatsApp y el asistente", () => {
  for (const entry of gallery.cases) {
    const me = entry.app.responses.find((response) => response.path === "/api/me").body;
    assert.ok(me.features.includes("whatsapp") && me.features.includes("assistant"), entry.id);
    for (const permission of ["whatsapp.customers", "whatsapp.internal", "assistant.use"]) assert.ok(me.permissions.includes(permission), entry.id);
    assert.equal(entry.app.now, galleryNow, entry.id);
    assert.equal(entry.app.actions.at(-1).name, conversationTitle, entry.id);
    const route = new URLSearchParams(entry.app.path.split("?")[1]).get("route");
    assert.equal(route, entry.viewport.width === 1440 ? "/org" : "/org/asistente", entry.id);
    const thread = entry.app.responses.find((response) => response.path.endsWith("/conversations/conv-chats")).body;
    assert.deepEqual(thread.messages.items.at(-1).report, { id: reportId, dataset: "whatsapp_chats", version: 1, title }, entry.id);
    for (const response of entry.app.responses.filter((item) => item.status >= 400))
      assert.ok(response.body.code && response.body.traceId && response.body.status === response.status, entry.id);
  }
});

test("cada estado tiene la respuesta del reporte y el texto de la tarjeta que lo dice", () => {
  const byState = (name) => gallery.cases.find((entry) => entry.board === "Asistente-Org-Reporte" && entry.state === name);
  const ready = byState("Reporte listo");
  assert.deepEqual(reportOf(ready).body.columns.map((column) => column.label), ["Equipo", "Bandeja", "Esperando respuesta", "Cantidad"]);
  assert.equal(reportOf(ready).body.totalRows, 128);
  const total = assistant.partial_other.replace("{{shown}}", String(reportOf(ready).body.rows.length)).replace("{{total}}", "128");
  assert.deepEqual(ready.app.readyTexts, [total, assistant.xlsx, assistant.csv]);
  assert.equal(texts.total, total);
  assert.deepEqual(byState("Cargando").app.hang, { path: reportApi, method: "GET" });
  assert.equal(reportOf(byState("Cargando")), undefined);
  assert.equal(texts.loading, assistant.loading);
  for (const [state, reason, text] of [["Ya no disponible: sin el permiso", "permission", assistant.datasets.whatsapp_chats.permission],
    ["Ya no disponible: módulo apagado", "module", assistant.datasets.whatsapp_chats.module],
    ["Ya no disponible: una persona dada de baja", "subject", assistant.reasons.subject]]) {
    const entry = byState(state);
    assert.equal(reportOf(entry).body.unavailable, reason, state);
    assert.deepEqual(entry.app.readyTexts, [assistant.unavailable, text], state);
  }
  const failed = byState("Error al cargar");
  assert.equal(reportOf(failed).status, 500);
  assert.equal(texts.failed, assistant.failed);
});

test("las columnas y los valores del reporte son los del dataset whatsapp_chats@1 del back", () => {
  const resx = readFileSync(path.join(back, "src", "ArquitecturaBaseMultitenant.Application", "Modules", "WhatsApp", "Resources", "WhatsAppTexts.resx"), "utf8");
  for (const column of columns)
    assert.match(resx, new RegExp(`name="Report\\.whatsapp_chats@1\\.Column\\.${column.key}"[^>]*>\\s*<value>${column.label}</value>`, "u"), column.key);
  for (const row of rows) {
    assert.ok(["Customers", "Internal"].includes(row[1]), "La bandeja es un valor del enum.");
    assert.equal(typeof row[2], "boolean");
    assert.ok(Number.isInteger(row[3]));
  }
});
