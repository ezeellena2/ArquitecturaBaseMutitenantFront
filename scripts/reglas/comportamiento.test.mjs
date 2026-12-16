import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { catalogo, seleccionar } from "./comportamiento.mjs";

test("solo las fuentes vinculadas activan Vitest", () => {
  assert.deepEqual(seleccionar(["src/shared/api/generated/index.ts","docs/rules/formatos.md",
    "src/other/useEditForm.ts","src/shared/hooks/useEditForm.test.tsx"]), []);
  assert.deepEqual(seleccionar(["src/shared/hooks/useEditForm.ts"]).map(p=>p.caso), [7]);
  assert.deepEqual(seleccionar(["src/shared/api/useIdempotentMutation.ts"]).map(p=>p.caso), [14]);
  assert.deepEqual(seleccionar(["src/shared/ui/fields/PercentField.tsx"]).map(p=>p.caso), [18]);
});

test("cada prueba existe y dos cambios del mismo caso la seleccionan una sola vez", () => {
  for (const {fuentes, prueba} of catalogo) {
    for (const ruta of [...fuentes,prueba]) assert.ok(existsSync(ruta),ruta);
    assert.equal(seleccionar([...fuentes,...fuentes]).filter(p => p.prueba === prueba).length,1);
  }
});
