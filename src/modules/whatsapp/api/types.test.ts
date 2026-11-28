import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, expectTypeOf, it } from "vitest";
import type { WhatsAppBotScheduleDay, WhatsAppBotScheduleDayInput } from "./types";

// Lee el schema generado del propio front, así corre también en el CI, que baja un solo repo.
const generated = readFileSync(path.resolve(import.meta.dirname, "../../../shared/api/generated/schema.d.ts"), "utf8");

function schemaBody(name: string): string {
  const match = new RegExp(String.raw`\n\s*${name}: \{(?<body>[\s\S]*?)\n\s*\};`, "u").exec(generated);
  if (!match?.groups) throw new Error(`${name} not found in schema.d.ts`);
  return match.groups.body;
}

// KAN-104: el back publicaba las horas civiles (`TimeOnly`) sin tipo y el front las recibía como `unknown`.
describe("contrato del horario del bot de WhatsApp", () => {
  it("las horas de cada día llegan y se mandan como texto («09:00:00»), sin un cast", () => {
    const day = schemaBody("WhatsAppBotScheduleDay");
    const input = schemaBody("WhatsAppBotScheduleDayInput");
    for (const field of ["from", "to"]) {
      expect(day).toMatch(new RegExp(String.raw`\b${field}: string;`, "u"));
      expect(input).toMatch(new RegExp(String.raw`\b${field}\?: null \| string;`, "u"));
    }
    expectTypeOf<WhatsAppBotScheduleDay["from"]>().toEqualTypeOf<string>();
    expectTypeOf<WhatsAppBotScheduleDay["to"]>().toEqualTypeOf<string>();
    expectTypeOf<WhatsAppBotScheduleDayInput["from"]>().toEqualTypeOf<string | null | undefined>();
    expectTypeOf<WhatsAppBotScheduleDayInput["to"]>().toEqualTypeOf<string | null | undefined>();
  });
});
