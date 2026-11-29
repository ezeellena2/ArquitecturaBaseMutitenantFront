import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// duplicacion.md: la lógica se escribe una vez. Busca la misma secuencia de tokens en dos lugares de `src/`, sin contar
// espacios, comentarios, imports ni JSDoc. Las copias que ya estaban al nacer el detector están en
// `duplicate-code-baseline.txt`, que solo baja. Es el mismo detector que `DuplicateCodeTests` del back.

/** Tokens seguidos iguales desde los que un bloque cuenta como copia: de cinco a diez líneas de TSX. */
const minimumTokens = 100;

/** Lo que sumaba la línea base el día que nació el detector (2026-11-29): 7 pares. Solo baja. */
const baselineCeiling = 1117;

const baselineName = "duplicate-code-baseline.txt";
const root = path.resolve(import.meta.dirname, "../..");
const baselinePath = path.join(import.meta.dirname, baselineName);
const generated = "src/shared/api/generated/";
const hashBases = [1_000_003, 92_821] as const;

interface SourceTokens {
  path: string;
  ids: number[];
  lines: number[];
}

interface CopiedBlock {
  first: SourceTokens;
  firstStart: number;
  second: SourceTokens;
  secondStart: number;
  tokens: number;
}

type TokenTable = Map<string, number>;

// Una clonación con `core.autocrlf=true` trae los archivos con CRLF: se leen con LF.
const readText = (file: string) => readFileSync(file, "utf8").replace(/\r\n/g, "\n");

function allFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const item = path.join(directory, entry.name);
    return entry.isDirectory() ? allFiles(item) : [item];
  });
}

/** Soporte de tests: lo que está en una carpeta `test/` o importa de una (galerías, fixtures, `testSupport`). */
function isTestSupport(file: string, text: string): boolean {
  return file.split("/").slice(0, -1).includes("test")
    || /\bfrom\s+["'](?:@\/test\/|(?:\.\.?\/)+(?:[^"']*\/)?test\/)/.test(text);
}

/** Los `.ts` y `.tsx` de `src/` escritos a mano, ordenados por ruta: sin tests, su soporte ni el contrato generado. */
function productionSources(): SourceTokens[] {
  const table: TokenTable = new Map();
  return allFiles(path.join(root, "src"))
    .map((file) => path.relative(root, file).replaceAll("\\", "/"))
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.startsWith(generated))
    .sort()
    .map((file) => ({ file, text: readText(path.join(root, file)) }))
    .filter(({ file, text }) => !isTestSupport(file, text))
    .map(({ file, text }) => tokenize(file, text, table));
}

/** Una línea por par de archivos: `archivo | archivo | tokens`. */
function readBaseline(): Map<string, number> {
  const entries = readText(baselinePath).split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"))
    .map((line) => line.split("|").map((part) => part.trim()))
    .map(([one, other, tokens]): [string, number] => [pairKey(one, other), Number.parseInt(tokens, 10)]);
  return new Map(entries);
}

/**
 * Los tokens de un archivo como los lee el compilador, cada uno con su línea. Se recorre el árbol y no el scanner suelto:
 * solo el parser sabe cuándo el texto es JSX o el medio de un template, y el scanner solo leería un `'` o un `//` de ahí
 * como un string o un comentario.
 */
function tokenize(file: string, text: string, table: TokenTable): SourceTokens {
  const kind = file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const ids: number[] = [];
  const lines: number[] = [];
  const visit = (node: ts.Node): void => {
    if (isRepeatedByDesign(node)) return;
    const children = node.getChildren(sourceFile);
    if (children.length > 0) {
      for (const child of children) visit(child);
      return;
    }

    const value = tokenValue(node, sourceFile);
    if (value === null) return;
    let id = table.get(value);
    if (id === undefined) {
      id = table.size;
      table.set(value, id);
    }

    ids.push(id);
    lines.push(sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1);
  };

  visit(sourceFile);
  return { path: file, ids, lines };
}

/** Imports, reexports y JSDoc se repiten en todos lados y no son lógica copiada. */
function isRepeatedByDesign(node: ts.Node): boolean {
  return ts.isImportDeclaration(node) || ts.isImportEqualsDeclaration(node)
    || (ts.isExportDeclaration(node) && node.moduleSpecifier !== undefined)
    || (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode);
}

/**
 * Con qué se compara un token: los espacios de un texto de JSX y las comillas de un string no cuentan. Una hoja que no
 * es un token (la lista vacía de atributos de `<p>`) no tiene texto.
 */
function tokenValue(node: ts.Node, sourceFile: ts.SourceFile): string | null {
  if (node.kind === ts.SyntaxKind.EndOfFileToken || node.kind > ts.SyntaxKind.LastToken) return null;
  if (ts.isJsxText(node)) {
    return node.containsOnlyTriviaWhiteSpaces ? null : `${node.kind}:${node.text.trim().replace(/\s+/g, " ")}`;
  }
  return `${node.kind}:${ts.isStringLiteral(node) ? node.text : node.getText(sourceFile)}`;
}

/**
 * Recorre las ventanas de `minimum` tokens de cada archivo con un hash rodante. Si una ya apareció, compara token por
 * token, extiende el bloque todo lo que sigue igual y saltea lo copiado; si no, la anota.
 */
function findCopiedBlocks(sources: SourceTokens[], minimum: number): CopiedBlock[] {
  const powers = hashBases.map((base) => power(base, minimum));
  const seen = new Map<number, Array<[source: number, start: number]>>();
  const blocks: CopiedBlock[] = [];

  sources.forEach((source, index) => {
    const prefixes = hashBases.map((base) => prefixHashes(source.ids, base));
    let start = 0;
    while (start + minimum <= source.ids.length) {
      const [first, second] = prefixes.map((prefix, which) =>
        (prefix[start + minimum] - Math.imul(prefix[start], powers[which])) >>> 0);
      // Dos hashes de 32 bits en los 53 que entran enteros en un número.
      const hash = first * 2 ** 21 + (second & 0x1f_ffff);
      let earlier = seen.get(hash);
      const block = earlier ? longestCopy(sources, earlier, index, start, minimum) : null;
      if (block) {
        blocks.push(block);
        start += block.tokens;
        continue;
      }

      if (!earlier) {
        earlier = [];
        seen.set(hash, earlier);
      }

      earlier.push([index, start]);
      start++;
    }
  });

  return blocks;
}

function longestCopy(sources: SourceTokens[], earlier: Array<[number, number]>, index: number, start: number,
  minimum: number): CopiedBlock | null {
  const current = sources[index];
  let longest: CopiedBlock | null = null;

  for (const [source, candidateStart] of earlier) {
    const candidate = sources[source];
    let limit = Math.min(candidate.ids.length - candidateStart, current.ids.length - start);
    // Dentro del mismo archivo, el bloque copiado no puede pisar el original.
    if (source === index) limit = Math.min(limit, start - candidateStart);

    let length = 0;
    while (length < limit && candidate.ids[candidateStart + length] === current.ids[start + length]) length++;

    if (length >= minimum && length > (longest?.tokens ?? 0)) {
      longest = { first: candidate, firstStart: candidateStart, second: current, secondStart: start, tokens: length };
    }
  }

  return longest;
}

function prefixHashes(ids: number[], base: number): Uint32Array {
  const prefixes = new Uint32Array(ids.length + 1);
  ids.forEach((id, index) => {
    prefixes[index + 1] = (Math.imul(prefixes[index], base) + id + 1) >>> 0;
  });
  return prefixes;
}

function power(base: number, exponent: number): number {
  let value = 1;
  for (let index = 0; index < exponent; index++) value = Math.imul(value, base) >>> 0;
  return value;
}

/** Dos archivos en orden alfabético, o el mismo dos veces si la copia está adentro de uno. */
function pairKey(one: string, other: string): string {
  return one <= other ? `${one} | ${other}` : `${other} | ${one}`;
}

function describePair(key: string): string {
  const [first, second] = key.split(" | ");
  return first === second ? `${first} (adentro del mismo archivo)` : `${first} y ${second}`;
}

function describeBlock(block: CopiedBlock): string {
  const range = (source: SourceTokens, start: number) =>
    `${source.path}:${source.lines[start]}-${source.lines[start + block.tokens - 1]}`;
  return `${range(block.first, block.firstStart)} = ${range(block.second, block.secondStart)}`;
}

function probeFunction(name: string, body: string): string {
  return `export function ${name}(input: number): number {\n${body}\n  return input;\n}\n`;
}

function statements(count: number, separator: string): string {
  return Array.from({ length: count }, (_, index) => `const value${index} = input + ${index};`).join(separator);
}

describe("código duplicado (duplicacion.md)", () => {
  // Lee y tokeniza unos 650 archivos: alrededor de un segundo, varios con la máquina cargada.
  it("ningún bloque de src/ se repite fuera de la línea base", () => {
    // Una copia nueva se saca a una pieza compartida; la línea base no se agranda. Si una copia de la línea base bajó o
    // desapareció, el número se actualiza en el mismo commit, para que no quede lugar para otra.
    const actual = new Map<string, CopiedBlock[]>();
    for (const block of findCopiedBlocks(productionSources(), minimumTokens)) {
      const key = pairKey(block.first.path, block.second.path);
      actual.set(key, [...(actual.get(key) ?? []), block]);
    }

    const baseline = readBaseline();
    const failures: string[] = [];
    for (const [key, blocks] of [...actual.entries()].sort(([one], [other]) => (one < other ? -1 : 1))) {
      const tokens = blocks.reduce((sum, block) => sum + block.tokens, 0);
      const where = blocks.map(describeBlock).join("; ");
      const allowed = baseline.get(key);
      if (allowed === undefined) {
        failures.push(`Copia nueva entre ${describePair(key)} (${tokens} tokens): ${where}. Sacala a una pieza compartida `
          + "(docs/rules/duplicacion.md); no se suma a la línea base.");
      } else if (tokens > allowed) {
        failures.push(`Creció la copia entre ${describePair(key)}: ${allowed} → ${tokens} tokens: ${where}.`);
      } else if (tokens < allowed) {
        failures.push(`Bajó la copia entre ${describePair(key)}: dejá la línea de ${baselineName} en «${key} | ${tokens}».`);
      }
    }

    for (const key of baseline.keys()) {
      if (!actual.has(key)) {
        failures.push(`Ya no hay copia entre ${describePair(key)}: borrá su línea de ${baselineName}, o cambiá su ruta si `
          + "solo moviste o renombraste el archivo.");
      }
    }

    expect(failures.join("\n")).toBe("");
  }, 30_000);

  it("la línea base solo baja", () => {
    const total = [...readBaseline().values()].reduce((sum, tokens) => sum + tokens, 0);
    expect(total, `${baselineName} suma ${total} tokens y su techo es ${baselineCeiling}: la línea base solo baja.`)
      .toBeLessThanOrEqual(baselineCeiling);
  });

  it("encuentra una copia aunque cambien los espacios y los comentarios", () => {
    const table: TokenTable = new Map();
    const count = Math.floor(minimumTokens / 7) + 5;
    const original = tokenize("a.ts", probeFunction("one", statements(count, "\n")), table);
    const copy = tokenize("b.ts", `// Otro archivo.\n${probeFunction("two", statements(count, " /* nota */ "))}`, table);

    const blocks = findCopiedBlocks([original, copy], minimumTokens);

    expect(blocks).toHaveLength(1);
    expect(blocks[0].tokens).toBeGreaterThanOrEqual(count * 7);
    expect([blocks[0].first.path, blocks[0].second.path]).toEqual(["a.ts", "b.ts"]);
  });

  it("encuentra una copia dentro del mismo archivo", () => {
    const table: TokenTable = new Map();
    const body = statements(Math.floor(minimumTokens / 7) + 5, "\n");
    const source = tokenize("a.ts", probeFunction("one", body) + probeFunction("two", body), table);

    const blocks = findCopiedBlocks([source], minimumTokens);

    expect(blocks).toHaveLength(1);
    expect(blocks[0].first.path).toBe(blocks[0].second.path);
  });

  it("lee el JSX y los templates como el compilador", () => {
    // Un `'` en un texto de JSX no abre un string, y un `//` en un template no abre un comentario.
    const table: TokenTable = new Map();
    expect(tokenize("a.tsx", "const a = <p>Let's go</p>;", table).ids).toHaveLength(12);
    expect(tokenize("b.ts", ["const u = `https://a.test/$", "{x}// b`;"].join(""), table).ids).toHaveLength(7);

    // Los espacios entre las etiquetas no cuentan: la misma lista de JSX con otra sangría es una copia.
    const spans = (separator: string) =>
      Array.from({ length: 15 }, (_, index) => `<span className="c${index}">{value${index}}</span>`).join(separator);
    const original = tokenize("c.tsx", `export const One = () => <div>${spans("\n")}</div>;\n`, table);
    const copy = tokenize("d.tsx", `export const Two = () => <div>\n    ${spans("\n    ")}\n  </div>;\n`, table);

    const blocks = findCopiedBlocks([original, copy], minimumTokens);

    expect(blocks).toHaveLength(1);
    expect(blocks[0].tokens).toBeGreaterThanOrEqual(15 * 13);
  });

  it("no marca imports, reexports, JSDoc ni repeticiones cortas", () => {
    const table: TokenTable = new Map();
    const imports = Array.from({ length: 30 }, (_, index) => `import { name${index} } from "@/shared/name${index}";`).join("\n");
    const reexports = Array.from({ length: 30 }, (_, index) => `export { other${index} } from "./other${index}";`).join("\n");
    const jsDoc = `/**\n${Array.from({ length: 40 }, (_, index) => ` * Renglón ${index} de la nota que se repite.`).join("\n")}\n */\n`;
    const shared = `${imports}\n${reexports}\n${jsDoc}`;
    const shortBody = statements(Math.floor((minimumTokens - 30) / 7), "\n");

    const sources = [
      tokenize("a.ts", `${shared}export const one = 1;\n`, table),
      tokenize("b.ts", `${shared}export const two = 2;\n`, table),
      tokenize("c.ts", probeFunction("three", shortBody), table),
      tokenize("d.ts", probeFunction("four", shortBody), table),
    ];

    expect(findCopiedBlocks(sources, minimumTokens)).toEqual([]);
  });
});
