// Quién importa a quién en src/. Lee el texto sin instalar dependencias, así el primer trabajo del CI decide en segundos.
// Un import de solo tipos no cuenta: lo revisa el compilador. Un import() cuenta aparte: así entra cada pantalla en las rutas.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

export const esPrueba = (ruta) => /^src\/.+\.test\.tsx?$/.test(ruta);

export function listarSrc(raiz) {
  return readdirSync(path.join(raiz, "src"), { recursive: true, withFileTypes: true })
    .filter((entrada) => entrada.isFile())
    .map((entrada) => path.relative(raiz, path.join(entrada.parentPath, entrada.name)).replaceAll("\\", "/"))
    .sort();
}

/** Los módulos que nombra un archivo: `[ruta, diferido]`. Un nombre de más en un comentario solo agrega pruebas. */
export function importaciones(texto) {
  const salida = [];
  for (const [, tipo, desde] of texto.matchAll(/(?:^|[;\n])\s*(?:import|export)\s+(type\s+(?!from\b))?[^;"'`()]*?from\s*["']([^"']+)["']/g))
    if (!tipo) salida.push([desde, false]);
  for (const [, desde] of texto.matchAll(/(?:^|[;\n])\s*import\s*["']([^"']+)["']/g)) salida.push([desde, false]);
  for (const [, desde] of texto.matchAll(/\bvi\.(?:mock|doMock|importActual)(?:<[^(]*>)?\(\s*["']([^"']+)["']/g)) salida.push([desde, false]);
  for (const [, desde] of texto.matchAll(/\bimport\(\s*["']([^"']+)["']/g)) salida.push([desde, true]);
  return salida;
}

// Este auxiliar monta la app entera: por él, cada pantalla llega a todas las pruebas y no dice cuáles la prueban.
const marco = "src/test/utils/renderWithProviders.tsx";

/** El módulo, la función de un área o la carpeta del núcleo a la que pertenece un archivo. */
export function parteDe(ruta) {
  const [, raiz, nombre, funcion] = ruta.split("/");
  if (raiz === "areas" && funcion && !funcion.includes(".")) return `src/areas/${nombre}/${funcion}/`;
  if (["areas", "modules", "shared", "layouts"].includes(raiz) && nombre && !nombre.includes(".")) return `src/${raiz}/${nombre}/`;
  return raiz && !raiz.includes(".") ? `src/${raiz}/` : "src/";
}

export function armarGrafo(archivos, leer) {
  const existe = new Set(archivos);
  const quienImporta = new Map(archivos.map((ruta) => [ruta, new Set()]));
  const diferidas = new Set();
  const porRuta = new Map();
  for (const ruta of archivos) {
    if (!/\.tsx?$/.test(ruta)) continue;
    for (const [nombre, diferido] of importaciones(leer(ruta))) {
      const base = nombre.startsWith("@/") ? "src/" + nombre.slice(2)
        : nombre.startsWith(".") ? path.posix.join(path.posix.dirname(ruta), nombre) : undefined;
      if (!base) continue;
      const limpia = base.replace(/\?.*$/, "");
      const destino = [limpia, limpia + ".ts", limpia + ".tsx", limpia + "/index.ts", limpia + "/index.tsx"].find((r) => existe.has(r));
      if (!destino || destino === ruta) continue;
      if (destino === marco && esPrueba(ruta)) porRuta.set(parteDe(ruta), [...(porRuta.get(parteDe(ruta)) ?? []), ruta]);
      // Una pantalla que las rutas cargan aparte no hace depender de ella a todo lo que monta la app.
      if (diferido && !esPrueba(ruta)) diferidas.add(destino);
      else quienImporta.get(destino).add(ruta);
    }
  }
  // La prueba de una pantalla puede montarla por su dirección, sin importarla: se busca en la misma parte.
  for (const pantalla of diferidas) for (const prueba of porRuta.get(parteDe(pantalla)) ?? []) quienImporta.get(pantalla).add(prueba);
  return { archivos, existe, quienImporta };
}

export const leerGrafo = (raiz) => armarGrafo(listarSrc(raiz), (ruta) => readFileSync(path.join(raiz, ruta), "utf8"));

/** Las pruebas que llegan a alguno de los archivos, con la distancia en imports. Lo que solo llega por el marco no cuenta: esas pantallas las arman las galerías. */
export function pruebasDe(grafo, cambiados) {
  const distancia = new Map(cambiados.filter((ruta) => grafo.existe.has(ruta)).map((ruta) => [ruta, 0]));
  let borde = [...distancia.keys()];
  for (let paso = 1; borde.length; paso++) {
    const siguiente = [];
    for (const ruta of borde) for (const importador of grafo.quienImporta.get(ruta)) {
      if (distancia.has(importador)) continue;
      distancia.set(importador, paso);
      if (importador !== marco) siguiente.push(importador);
    }
    borde = siguiente;
  }
  return new Map([...distancia].filter(([ruta]) => esPrueba(ruta)));
}
