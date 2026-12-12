import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validateManifest } from "./capturar-etapa.mjs";
import { buildGallery, galleryFile, galleryText } from "./galeria-etapa-22.mjs";

test("la galería E22 se regenera con los paneles y estados de los tableros vigentes", () => {
  const manifest = buildGallery();
  assert.equal(readFileSync(galleryFile, "utf8").replace(/\r\n/gu, "\n"), galleryText());
  validateManifest(manifest);
  for (const item of manifest.cases) {
    const board = readFileSync(new URL(`../docs/design/lienzo/${item.board}.dc.html`, import.meta.url), "utf8");
    const metadata = JSON.parse(/data-dc-script data-props='([^']+)'/u.exec(board)[1]);
    for (const [panel, chosen] of Object.entries(item.props))
      assert.ok(metadata[panel].options.includes(chosen), `${item.board} no tiene ${panel}=${chosen}`);
  }
});

test("los casos de 320 prueban los recorridos de 390 con los mismos datos y acciones", () => {
  const manifest = buildGallery();
  const narrow = manifest.cases.filter(({ viewport }) => viewport.width === 320);
  assert.ok(narrow.length >= 5);
  for (const item of narrow) {
    const phone = manifest.cases.find(({ id }) => `${id}-320` === item.id);
    assert.equal(phone.viewport.width, 390);
    assert.deepEqual(item.app, phone.app);
  }
});
