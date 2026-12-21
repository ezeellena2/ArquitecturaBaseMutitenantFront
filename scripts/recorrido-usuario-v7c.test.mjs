import assert from "node:assert/strict";
import { test } from "node:test";
import { parseJourneyArguments, stageJourneyOf } from "./recorrido-usuario.mjs";

test("V7C separa las lecturas de Plataforma y el permiso revocado de la prueba física", () => {
  const { stage, widths } = parseJourneyArguments(["--etapa=v7c-accesos"]);
  assert.deepEqual(widths, [1440, 390]);
  const journey = stageJourneyOf(stage);
  assert.deepEqual(journey.definitions.map(({ id }) => id), ["V7C-01", "V7C-02", "V7C-03", "V7C-04", "V7C-05", "V7C-06", "V7C-07", "V7C-08"]);
  assert.ok(journey.definitions.every(({ title, expected }) => title && expected));
  assert.ok(journey.definitions.some(({ expected }) => expected.includes("403")));
  assert.equal(typeof journey.run, "function");
  assert.ok(journey.manual.some((step) => step.includes("lector")));
});
