import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validateManifest } from "./capturar-etapa.mjs";
import { buildGallery, galleryFile, galleryText } from "./galeria-etapa-21.mjs";

test("la galería E21 se regenera y cada caso elige un estado real del lienzo", () => {
  const manifest = buildGallery();
  assert.equal(readFileSync(galleryFile, "utf8").replace(/\r\n/gu, "\n"), galleryText());
  validateManifest(manifest);
  for (const item of manifest.cases) {
    const board = readFileSync(new URL(`../docs/design/lienzo/${item.board}.dc.html`, import.meta.url), "utf8");
    const metadata = JSON.parse(/data-dc-script data-props='([^']+)'/u.exec(board)[1]);
    assert.ok(metadata[item.stateKey].options.includes(item.state), `${item.board} no tiene el estado ${item.state}`);
  }
});

test("la corrección a 320 conserva los mismos campos y navegación que a 390", () => {
  const manifest = buildGallery();
  const narrow = manifest.cases.find((item) => item.viewport.width === 320 && item.board === "M-FRM-Respuesta-Corregir");
  assert.ok(narrow.app.readyTexts.includes("Guardar corrección"));
  assert.deepEqual(narrow.app, manifest.cases.find((item) => `${item.id}-320` === narrow.id).app);
});
