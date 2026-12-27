import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { validateManifest } from "./capturar-etapa.mjs";
import { cases, selectCases } from "./capturas-manual-funciones.mjs";

test("cada foto tiene un caso de la aplicación, sin capturar el lienzo ni una credencial", () => {
  assert.ok(cases.length > 0);
  assert.equal(new Set(cases.map(([page]) => page)).size, cases.length);
  for (const [page, stage, id] of cases) {
    assert.match(page, /^[a-z-]+\/[a-z-]+$/);
    assert.doesNotMatch(id, /secreto|secret-|password/);
    const manifest = JSON.parse(readFileSync(new URL("./capturas/etapa-" + stage + ".json", import.meta.url)));
    const entry = manifest.cases.find(c => c.id === id && c.viewport.width === 1440);
    assert.match(entry.app.path, /^\/src\/test\//, id);
    assert.ok(entry.app.readySelector, id);
  }
});

test("se puede recapturar solo una tarea y los nombres erróneos no lanzan el navegador", () => {
  assert.deepEqual(selectCases(["formularios/cargar"]).map(([page])=>page), ["formularios/cargar"]);
  assert.throws(()=>selectCases(["formularios/otra"]), /desconocida/);
  assert.deepEqual(selectCases([]), cases);
});

test("los estados del manual de Trabajos existen en los tableros aprobados del Estudio", () => {
  const stage = "paneles-trabajos";
  const root = fileURLToPath(new URL("../docs/design/estudio/ARQ-Trabajos/", import.meta.url));
  const manifest = JSON.parse(readFileSync(new URL("./capturas/etapa-" + stage + ".json", import.meta.url)));
  validateManifest(manifest, root);
  assert.deepEqual(cases.filter(([, name]) => name === stage).map(([, , id]) => id), manifest.cases.map(entry => entry.id));
});
