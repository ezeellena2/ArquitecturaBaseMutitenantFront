// Lo que cambió en git y los datos que necesita la selección.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { leerGrafo } from "./grafo.mjs";
import { seleccionar } from "./seleccion.mjs";

export function gitEn(raiz, env = process.env) {
  return (...args) => execFileSync("git", ["-c", "core.quotepath=false", "-c", "core.safecrlf=false", ...args],
    { cwd: raiz, env, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
}

/** El árbol de todo lo que hay en la carpeta, con y sin commit. Se arma en un índice aparte: el de quien trabaja no se toca. */
export function arbolDeLaCarpeta(raiz) {
  const carpeta = mkdtempSync(path.join(tmpdir(), "tocado-"));
  const indice = path.join(carpeta, "index");
  try {
    copyFileSync(path.resolve(raiz, gitEn(raiz)("rev-parse", "--git-path", "index").trim()), indice);
    const git = gitEn(raiz, { ...process.env, GIT_INDEX_FILE: indice });
    git("add", "-A");
    return git("write-tree").trim();
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
}

/** Las rutas que cambiaron entre dos revisiones. Un renombre cuenta como una baja y un alta. */
export function cambiosDesde(git, base, revision) {
  return git("diff", "--name-only", "--no-renames", "-z", base, revision, "--")
    .split("\0").filter(Boolean).map((ruta) => {
      if (ruta !== "package.json" && !/^src\/.*locales\/.*\.json$/.test(ruta)) return { ruta };
      try { return { ruta, antes: git("show", `${base}:${ruta}`) }; } catch { return { ruta, antes: "" }; }
    });
}

export const leerDuraciones = (raiz) => {
  const archivo = path.join(raiz, "scripts/tocado/duraciones.json");
  return existsSync(archivo) ? JSON.parse(readFileSync(archivo, "utf8")) : {};
};

export function seleccionDe(raiz, cambios, tope) {
  const memoria = new Map();
  const leer = (ruta) => {
    if (!memoria.has(ruta)) memoria.set(ruta, existsSync(path.join(raiz, ruta)) ? readFileSync(path.join(raiz, ruta), "utf8") : "");
    return memoria.get(ruta);
  };
  const duraciones = leerDuraciones(raiz);
  return { ...seleccionar({ cambios, grafo: leerGrafo(raiz), leer, duraciones, tope }), duraciones };
}
