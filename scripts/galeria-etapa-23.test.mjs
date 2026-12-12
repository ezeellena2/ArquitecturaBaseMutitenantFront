import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validateManifest } from "./capturar-etapa.mjs";
import { buildGallery, galleryFile, galleryText } from "./galeria-etapa-23.mjs";

test("los casos E23 usan estados publicados de sus tableros y la misma galería se vuelve a generar", () => {
  const manifest = buildGallery();
  assert.equal(readFileSync(galleryFile, "utf8").replace(/\r\n/gu, "\n"), galleryText());
  validateManifest(manifest);
  for (const item of manifest.cases) {
    const html = readFileSync(new URL(`../docs/design/lienzo/${item.board}.dc.html`, import.meta.url), "utf8");
    const metadata = JSON.parse(/data-dc-script data-props='([^']+)'/u.exec(html)[1]);
    for (const [panel, state] of Object.entries(item.props)) {
      assert.ok(metadata[panel].options.includes(state), `${item.board} no tiene ${panel}=${state}`);
    }
  }
});

test("hay tableros de todos los grupos y los casos a 320 comparten datos y acciones con su teléfono", () => {
  const manifest = buildGallery();
  const groups = new Set(manifest.cases.map((item) => item.group));
  assert.deepEqual([...groups].sort(), ["asistente", "chat", "formularios", "plataforma", "temas"]);
  const mobile = manifest.cases.filter(({ viewport }) => viewport.width === 320);
  assert.ok(mobile.length >= 8);
  for (const item of mobile) {
    const phone = manifest.cases.find(({ id }) => `${id}-320` === item.id);
    assert.equal(phone.viewport.width, 390);
    assert.deepEqual(item.app, phone.app);
  }
});
