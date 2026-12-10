import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { boardChoices, canvas, validateManifest } from "./capturar-etapa.mjs";
import { boardStates, buildGallery, galleryFile, galleryText } from "./galeria-etapa-18.mjs";

const gallery = buildGallery();
const byState = (board, state) => {
  const entry = gallery.cases.find((item) => item.board === board && item.state === state);
  assert.ok(entry, board + " · " + state);
  return entry;
};

test("el manifiesto E18 generado pasa la validación del capturador", () => {
  assert.equal(readFileSync(galleryFile, "utf8").replace(/\r\n/gu, "\n"), galleryText());
  assert.doesNotThrow(() => validateManifest(gallery));
  assert.equal(gallery.stage, "18");
  assert.deepEqual(gallery.pending, []);
});

test("la galería cubre una vez los estados E18 de los tableros aprobados en los anchos aplicables", () => {
  assert.equal(Object.keys(boardStates).length, 18);
  for (const board of Object.keys(boardStates)) {
    const expected = boardChoices(path.join(canvas, board + ".dc.html")).estado.filter((state) => !state.startsWith("E25:"));
    const widths = board.startsWith("M-") ? [390, 320] : [1440];
    const inBoard = gallery.cases.filter((entry) => entry.board === board);
    assert.deepEqual([...new Set(inBoard.map((entry) => entry.viewport.width))], widths, board);
    for (const width of widths) {
      const actual = inBoard.filter((entry) => entry.viewport.width === width).map((entry) => entry.state);
      assert.deepEqual(actual.sort(), expected.toSorted(), board + " a " + width);
    }
  }
  for (const narrow of gallery.cases.filter((entry) => entry.viewport.width === 320)) {
    const phone = gallery.cases.find((entry) => entry.id + "-320" === narrow.id);
    assert.ok(phone);
    assert.equal(phone.viewport.width, 390);
    assert.deepEqual(narrow.app, phone.app);
  }
});

test("los estados de publicación y del visor reproducen sus respuestas API específicas", () => {
  for (const [state, status, code] of [
    ["Más de 10 archivos", 400, "Forms.Draft.TooManyFiles"],
    ["Sin almacenamiento", 503, "Forms.Publication.FilesUnavailable"],
  ]) {
    const entry = byState("FRM-Publicar-18", state);
    const check = entry.app.responses.find((response) => response.path.endsWith("/publication-checks"));
    assert.equal(check.status, status);
    assert.equal(check.body.code, code);
  }

  const denied = byState("M-WA-Chats-Visor", "Sin permiso").app;
  const nextPhoto = byState("WA-Chats-Visor", "Foto 2 de 2").app;
  const forbiddenOriginal = denied.responses.find((response) => response.path.endsWith("/foto-1/content"));
  assert.equal(forbiddenOriginal.status, 404);
  assert.equal(forbiddenOriginal.body.code, "Forms.Record.FileNotFound");
  assert.ok(denied.readySelector.includes("not(:has([role=dialog]))"));
  assert.equal(nextPhoto.actions.at(-1).name, "Foto siguiente");
  const original = nextPhoto.responses.find((response) => response.path.endsWith("/foto-2/content"));
  assert.equal(original.contentType, "image/jpeg");
  assert.deepEqual([...Buffer.from(original.base64Body, "base64").subarray(0, 3)], [255, 216, 255]);
});

test("la planilla muestra archivos sin ofrecer orden y la lista de chats conserva el tipo genérico", () => {
  const planilla = byState("FRM-Respuestas-18", "Planilla").app.responses;
  const columns = planilla.find((response) => response.path.endsWith("/columns")).body.columns;
  assert.deepEqual(columns.filter((column) => ["Photo", "Document"].includes(column.type)).map((column) => column.sortable), [false, false]);
  const inboundError = byState("M-WA-Chats-Adjuntos", "No pudimos bajar la foto").app;
  const messages = inboundError.responses.find((response) => response.path.endsWith("/conversations/c-martina")).body.messages.items;
  assert.ok(messages.some((message) => message.direction === "Inbound" && message.file?.kind === "Image" && message.file.state === "Failed"));

  const sent = byState("WA-Chats-Adjuntos", "Enviado").app.responses;
  const rows = sent.find((response) => response.path.endsWith("/customers/conversations")).body.conversations.items;
  assert.equal(rows[0].lastMessagePreview, "Vos: Documento");
  const upload = byState("M-WA-Chats-Adjuntos", "Enviando").app;
  assert.ok(upload.actions.some((action) => action.type === "upload"));
  assert.equal(upload.hang.method, "POST");
  assert.ok(upload.hang.path.endsWith("/attachments"));
});
