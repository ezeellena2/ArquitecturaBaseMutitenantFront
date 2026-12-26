import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { faltaResumen } from "../../scripts/reglas/resumen.mjs";

// estructura-y-features.md: un archivo con lógica dice arriba para qué existe. Los que no lo decían al nacer el control
// están en `file-summary-baseline.txt`, que solo baja. Es la misma regla que controla `FileSummaryTests` en el back.

/** Cuántos archivos tenía la lista el día que nació el control. Solo baja. */
const baselineCeiling = 486;

const baselineName = "file-summary-baseline.txt";
const root = path.resolve(import.meta.dirname, "../..");

function sourceFiles(): string[] {
  return readdirSync(path.join(root, "src"), { recursive: true, encoding: "utf8" })
    .map((file) => `src/${file.replaceAll("\\", "/")}`)
    .filter((file) => /\.tsx?$/.test(file))
    .sort();
}

/** Una ruta por línea. */
function readBaseline(): Set<string> {
  const lines = readFileSync(path.join(import.meta.dirname, baselineName), "utf8").split(/\r?\n/);
  return new Set(lines.filter((line) => line.length > 0 && !line.startsWith("#")));
}

describe("resumen de cada archivo (estructura-y-features.md)", () => {
  // Lee unos 1.600 archivos y analiza los del producto: un par de segundos, varios con la máquina cargada.
  it("cada archivo con lógica dice arriba para qué existe", () => {
    const pending = readBaseline();
    const failures: string[] = [];
    for (const file of sourceFiles()) {
      const missing = faltaResumen(file, readFileSync(path.join(root, file), "utf8"));
      const listed = pending.delete(file);
      if (missing && !listed) {
        failures.push(`${file} no dice para qué existe. Escribilo ${missing.donde}, en una o dos líneas y con el porqué `
          + `(docs/rules/estructura-y-features.md); no se suma a ${baselineName}.`);
      } else if (!missing && listed) {
        failures.push(`${file} ya dice para qué existe: borrá su línea de ${baselineName}.`);
      }
    }

    for (const file of pending) failures.push(`${file} ya no está: borrá su línea de ${baselineName}.`);

    expect(failures.join("\n")).toBe("");
  }, 30_000);

  it("la línea base solo baja", () => {
    const total = readBaseline().size;
    expect(total, `${baselineName} tiene ${total} archivos y su techo es ${baselineCeiling}: la línea base solo baja.`)
      .toBeLessThanOrEqual(baselineCeiling);
  });

  const card = "src/areas/business/home/Card.tsx";
  const several = "src/areas/business/home/api/home.ts";
  const importLine = 'import { api } from "@/shared/api";\n';
  const summary = "Muestra el saldo sin esperar los movimientos, que tardan más.";
  const component = "export function Card() { return null; }\n";
  const functions = "export function read() { return 1; }\nexport function write() { return 2; }\n";

  it.each([
    ["sobre lo que exporta con su nombre", card, `${importLine}interface CardProps { id: string }\n/** ${summary} */\n${component}`],
    ["sobre lo único que exporta, con cualquier comentario", card, `${importLine}const rows = 3;\n/// ${summary}\nexport const Balance = () => rows;\n`],
    ["sobre lo que exporta al final del archivo", card, `${importLine}// ${summary}\nfunction Card() { return null; }\nconst Other = () => null;\nexport { Card, Other };\n`],
    ["en la primera línea, si exporta varias cosas", several, `/** ${summary} */\n${importLine}\n${functions}`],
    ["debajo de los imports, separado de lo que sigue", several, `${importLine}\n// ${summary}\n\n${functions}`],
    ["si solo declara tipos y constantes", several, `${importLine}export const rows = 3;\nexport interface Home { id: string }\n`],
    ["si es una prueba", card.replace(".tsx", ".test.tsx"), component],
    ["si es soporte de pruebas", "src/areas/business/home/fixtures.ts", `import { server } from "@/test/server";\n${functions}`],
    ["si lo genera el contrato", "src/shared/api/generated/schema.ts", functions],
  ])("pasa %s", (_, file, text) => {
    expect(faltaResumen(file, text)).toBeUndefined();
  });

  it.each([
    ["no hay ninguno", card, `${importLine}${component}`, 2, "sobre Card"],
    ["el comentario es de otra declaración", card, `${importLine}/** ${summary} */\ninterface CardProps { id: string }\n${component}`, 4, "sobre Card"],
    ["repite el nombre", card, `/** La tarjeta del saldo. */\n${component}`, 2, "sobre Card"],
    ["es una nota para el linter", card, `// eslint-disable-next-line react-refresh/only-export-components -- la usa la galería\n${component}`, 2, "sobre Card"],
    ["es la nota de un import", card, `import { api } from "@/shared/api"; // ${summary}\n\n${component}`, 3, "sobre Card"],
    ["exporta varias cosas y solo explica la primera", several, `${importLine}/** ${summary} */\n${functions}`, 1, "en la primera línea del archivo"],
  ])("falla si %s", (_, file, text, linea, donde) => {
    expect(faltaResumen(file, text)).toEqual({ linea, donde });
  });
});
