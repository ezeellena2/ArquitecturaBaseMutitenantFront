import assert from "node:assert/strict";
import { test } from "node:test";
import { parseJourneyArguments, stageJourneyOf } from "./recorrido-usuario.mjs";

test("V7B selecciona solo Usuarios e invitaciones en los dos anchos", () => {
  const { stage, widths } = parseJourneyArguments(["--etapa=v7b-usuarios"]);
  assert.deepEqual(widths, [1440, 390]);
  const journey = stageJourneyOf(stage);
  assert.deepEqual(journey.definitions.map(({ id }) => id), ["V7B-01", "V7B-02", "V7B-03"]);
  assert.equal(typeof journey.run, "function");
  assert.ok(journey.manual.length > 0);
});
