import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validateManifest } from "./capturar-etapa.mjs";
import { gallery, galleryFile, galleryText } from "./galeria-etapa-mcp.mjs";

test("los casos publicados del MCP coinciden con el generador y con los estados del F0", () => {
  assert.equal(readFileSync(galleryFile, "utf8"), galleryText());
  assert.equal(validateManifest(gallery), gallery);
  assert.equal(gallery.pending.length, 0);
  for (const group of ["listado", "alta", "secreto", "rotacion", "baja", "comentarios", "plataforma", "modulos", "roles", "operadores", "retencion", "campana"]) {
    const widths = new Set(gallery.cases.filter((entry) => entry.group === group).map((entry) => entry.viewport.width));
    assert.deepEqual([...widths].sort((a, b) => a - b), [320, 390, 1440], group);
  }
});
