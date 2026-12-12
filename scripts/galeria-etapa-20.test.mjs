import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validateManifest } from "./capturar-etapa.mjs";
import { buildGallery, galleryFile, galleryText } from "./galeria-etapa-20.mjs";

test("la galería E20 se regenera desde el contrato y usa estados del lienzo vigente", () => {
  const manifest = buildGallery();
  assert.equal(readFileSync(galleryFile, "utf8").replace(/\r\n/gu, "\n"), galleryText());
  assert.doesNotThrow(() => validateManifest(manifest));
  const guided = JSON.parse(readFileSync(new URL("../docs/design/recorridos/cargar-una-respuesta.json", import.meta.url), "utf8"));
  for (const { tablero } of guided.pasos) {
    for (const [width, board] of [[1440, tablero], [390, `M-${tablero}`]]) {
      assert.ok(manifest.cases.some((entry) => entry.board === board && entry.viewport.width === width), board);
    }
  }
});

test("a 320 se encuadra la banda del segundo ítem con los mismos datos que a 390", () => {
  const narrow = buildGallery().cases.filter(({ viewport }) => viewport.width === 320);
  assert.equal(narrow.length, 1);
  const [entry] = narrow;
  assert.equal(entry.board, "M-FRM-Cargar-Respuesta");
  assert.equal(entry.state, "Con dos ítems");
  assert.equal(entry.app.actions.at(-1).name, "Quitar el ítem 2");
  assert.deepEqual(entry.boardActions, [{ type: "scroll", selector: "[aria-label='Quitar el ítem 2']", block: "start" }]);
  assert.ok(entry.app.readyTexts.includes("Ítem 2"));
  assert.deepEqual(entry.app, buildGallery().cases.find(({ id }) => id + "-320" === entry.id).app);
});
