import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runBoardActions, validateManifest } from "./capturar-etapa.mjs";
import { gallery, galleryFile, galleryText } from "./galeria-etapa-vigencias-outbox.mjs";

test("la galería de vigencias corresponde al tablero aprobado y contempla sus tres anchos", () => {
  assert.equal(readFileSync(galleryFile, "utf8").replaceAll("\r\n", "\n"), galleryText());
  assert.equal(validateManifest(gallery), gallery);
  assert.equal(gallery.pending.length, 0);
  for (const state of ["Sin cambios", "La (i) de chat y plantillas", "Con cambios", "Un plazo fuera de rango",
    "Guardar: motivo", "Guardar: confirmá que sos vos", "Otra persona cambió la configuración", "Solo lectura"]) {
    assert.deepEqual(gallery.cases.filter((entry) => entry.state === state).map(({ viewport }) => viewport.width).sort((a, b) => a - b),
      [320, 390, 1440], state);
  }
});

test("en un tablero largo la captura desplaza el elemento visible hasta la posición elegida", async () => {
  const actions = [];
  const page = { locator: (selector) => ({ filter: ({ visible }) => ({ first: () => ({
    evaluate: (move, block) => move({ scrollIntoView: (options) => actions.push({ selector, visible, ...options }) }, block),
  }) }) }) };
  await runBoardActions(page, [{ type: "scroll", selector: ".zona", block: "start" }]);
  assert.deepEqual(actions, [{ selector: ".zona", visible: true, block: "start" }]);
});
