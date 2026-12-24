// La huella de lo que el front mira del back. Va en la constancia: si el back cambió algo que el front no lee, no se repite nada.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// `docs/` también existe acá: sin el nombre del back adelante, solo cuentan las carpetas que el front no tiene.
const deAca = /^docs\/(?:architecture|design|rules)\//;
const hermano = /ArquitecturaBaseMutitenant(?!Front)\//;

/**
 * Los archivos y carpetas del back que nombran las pruebas, los contratos y las fichas del front. `fuentes`: [ruta, texto].
 * `enteros` se compara por contenido; de `titulos`, los documentos enlazados, solo importan los títulos (las anclas).
 */
export function loQueMira(fuentes) {
  const enteros = new Set(["docs/contracts"]);
  const titulos = new Set();
  for (const [ruta, texto] of fuentes) {
    if (ruta.endsWith(".md")) {
      for (const [, enlace] of texto.matchAll(/\]\(([^)#\s]+)/g))
        if (hermano.test(enlace)) titulos.add(decodeURIComponent(enlace.split(hermano)[1]).replace(/\/$/, ""));
      continue;
    }
    if (!/ArquitecturaBaseMutitenant(?!Front)/.test(texto)) continue;
    const carpetas = new Set();
    for (const [, literal] of texto.matchAll(/["'`]((?:\.\.\/)*(?:ArquitecturaBaseMutitenant\/)?(?:docs|src)\/[^"'`\n]+)["'`]/g)) {
      const limpia = literal.split(hermano).at(-1).replace(/\/$/, "");
      if (!hermano.test(literal) && deAca.test(limpia)) continue;
      if (/^(?:src\/ArquitecturaBaseMultitenant\.|docs\/contracts\/)|^docs\/.+\.md$/.test(limpia)) enteros.add(limpia);
      if (limpia.endsWith(".cs")) carpetas.add(limpia.slice(0, limpia.lastIndexOf("/") + 1));
    }
    // Un archivo nombrado suelto se lee al lado de otro (`path.join(path.dirname(catalogo), "Otro.cs")`).
    for (const [, suelto] of texto.matchAll(/["'`](\w+\.cs)["'`]/g)) for (const carpeta of carpetas) enteros.add(carpeta + suelto);
  }
  return { enteros: [...enteros].sort(), titulos: [...titulos].filter((t) => t && !enteros.has(t)).sort() };
}

/** `objeto(ruta)`: el identificador de git del archivo o la carpeta en el back, o nada si no está. */
export function calcularHuella({ enteros, titulos }, objeto, leer) {
  const suma = createHash("sha256");
  for (const ruta of enteros) suma.update(`${ruta}\0${objeto(ruta) ?? "falta"}\n`);
  for (const ruta of titulos) {
    if (!objeto(ruta) || !ruta.endsWith(".md")) suma.update(`${ruta}\0${objeto(ruta) ? "está" : "falta"}\n`);
    else suma.update(`${ruta}\0${leer(ruta).split(/\r?\n/).filter((linea) => /^#{1,6}\s/.test(linea)).join("\n")}\n`);
  }
  return suma.digest("hex").slice(0, 16);
}

export function fuentesDelFront(git, raiz) {
  return git("ls-files", "-z", "--", "src/*.test.ts", "src/*.test.tsx", "src/*.md", "docs/rules/*.md", "scripts/generate-contracts.mjs", "scripts/check-contracts.mjs")
    .split("\0").filter(Boolean).map((ruta) => [ruta, readFileSync(path.join(raiz, ruta), "utf8")]);
}

/** Baja del back solo la lista de archivos y los documentos enlazados, sin la historia ni el resto del contenido. */
export function huellaDelBack(direccion, sha, mira) {
  const carpeta = mkdtempSync(path.join(tmpdir(), "back-"));
  const git = (...args) => execFileSync("git", args, { cwd: carpeta, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
  try {
    git("init", "-q");
    git("remote", "add", "origin", direccion);
    git("fetch", "-q", "--depth=1", "--filter=blob:none", "origin", sha);
    const objetos = new Map(git("ls-tree", "-r", "-t", "-z", sha).split("\0").filter(Boolean)
      .map((linea) => { const [datos, ruta] = linea.split("\t"); return [ruta, datos.split(" ")[2]]; }));
    // Un solo pedido por todos los documentos: leerlos de a uno haría un pedido por cada uno.
    const documentos = mira.titulos.filter((ruta) => ruta.endsWith(".md")).map((ruta) => objetos.get(ruta)).filter(Boolean);
    if (documentos.length) git("fetch", "-q", "--no-write-fetch-head", "--filter=blob:none", "origin", ...documentos);
    return calcularHuella(mira, (ruta) => objetos.get(ruta), (ruta) => git("cat-file", "blob", objetos.get(ruta)));
  } finally {
    rmSync(carpeta, { recursive: true, force: true, maxRetries: 3 });
  }
}
