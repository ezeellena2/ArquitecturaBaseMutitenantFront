import assert from "node:assert/strict";
import { test } from "node:test";
import { parseJourneyArguments, stageJourneyOf } from "./recorrido-usuario.mjs";

test("Marca comprueba en ambos anchos la edición, el conflicto, la navegación y la salida", () => {
  const { stage, widths } = parseJourneyArguments(["--etapa=marca"]);
  assert.deepEqual(widths, [1440, 390]);
  const journey = stageJourneyOf(stage);
  assert.deepEqual(journey.definitions.map(({ id }) => id), ["MO-01", "MO-02", "MO-03", "MO-04"]);
  assert.equal(typeof journey.run, "function");
});
