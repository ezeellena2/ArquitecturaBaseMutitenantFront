// Qué pruebas corren para un cambio, en la PC (scripts/tocado.mjs) y en GitHub (alcance.mjs). Ver docs/rules/tests.md.
import { esPrueba, parteDe, pruebasDe } from "./grafo.mjs";

/** Segundos de pruebas, sumados entre todos los procesos. En la PC son unos 2 minutos; GitHub reparte y prueba el triple. */
export const topes = { pc: 400, github: 1200 };
/** Preparar un archivo (jsdom, textos y proveedores) cuesta esto además de sus casos. */
export const segundosPorArchivo = 2;

const texto = /^src\/(?:modules\/([^/]+)\/)?locales\/[^/]+\/([^/]+)\.json$/;
const todoDepende = /^(?:package-lock\.json|\.npmrc|vite\.config\.ts|src\/test\/setup\.ts|src\/test\/mocks\/server\.ts|src\/test\/utils\/(?:isolation|namespacePreload)\.ts)$/;
// Ingreso, permisos y separación de accesos: van siempre, aunque el cambio parezca lejano.
const accesos = /^src\/(?:(?:auth|tenancy)\/[^/]+|app\/(?:routes-by-host|RequirePermission)|shared\/api\/(?:httpClient\.auth|queryClient))\.test\.tsx?$/;

export const costo = (prueba, duraciones) => segundosPorArchivo + (duraciones[prueba] ?? 3);
export const sumar = (pruebas, duraciones) => pruebas.reduce((suma, prueba) => suma + costo(prueba, duraciones), 0);

/**
 * Las que leen archivos del disco o del back: el grafo no puede saber qué miran, así que corren en todos los cambios.
 * Las que lanzan un script prueban ese script: corren cuando cambia.
 */
export function vaSiempre(ruta, contenido) {
  if (/["']node:child_process["']/.test(contenido) && /scripts\/[\w/-]+\.mjs/.test(contenido)) return false;
  return accesos.test(ruta) || (ruta.endsWith(".test.ts") && /["']node:fs["']|import\.meta\.glob|\?raw["']/.test(contenido))
    || /^src\/(?:test\/)?[^/]+\.test\.ts$/.test(ruta);
}

// Arman más de doscientas pantallas reales de todas las áreas: la mejor muestra cuando cambia una pieza común.
const galerias = /\/etapa\d+Gallery\.test\.tsx$/;

const dependencias = (json) => {
  try { const { scripts: _scripts, ...resto } = JSON.parse(json || "{}"); return JSON.stringify(resto); } catch { return "ilegible"; }
};

/** Los textos que tenía una clave que cambió o se fue: la prueba que los nombra es la que se rompe. */
export function textosViejos(antes, despues) {
  const viejos = [];
  const recorrer = (a, b) => {
    if (typeof a === "string") { if (a !== b) viejos.push(...a.split(/\{\{[^}]*\}\}|<[^>]*>/).map((t) => t.trim()).filter((t) => t.length > 3)); return; }
    for (const [clave, valor] of Object.entries(a ?? {})) recorrer(valor, typeof b === "object" ? b?.[clave] : undefined);
  };
  try { recorrer(JSON.parse(antes || "{}"), JSON.parse(despues || "{}")); } catch { /* el JSON roto lo frena el arnés del cambio */ }
  return viejos;
}

/**
 * `cambios`: `{ ruta, antes }` contra la base, con `antes` solo en package.json y los textos. `leer(ruta)` devuelve lo de ahora.
 * Devuelve las pruebas y lo que hay que contarle a quien sube: qué quedó para la noche y qué archivos no tienen ninguna prueba.
 */
export function seleccionar({ cambios, grafo, leer, duraciones = {}, tope = topes.github }) {
  const pruebas = grafo.archivos.filter(esPrueba);
  const siempre = pruebas.filter((ruta) => vaSiempre(ruta, leer(ruta)));
  const deTodo = cambios.find(({ ruta, antes }) => todoDepende.test(ruta)
    || (ruta === "package.json" && dependencias(antes) !== dependencias(leer(ruta))));

  const distancia = new Map();
  const sumarPruebas = (halladas, mas = 0) => {
    for (const [prueba, d] of halladas) distancia.set(prueba, Math.min(distancia.get(prueba) ?? Infinity, d + mas));
  };
  // Fuera de src/ no hay imports: corre la prueba que nombra el archivo o su carpeta, como el lienzo o un script.
  const nombres = new Set(cambios.filter(({ ruta }) => !ruta.startsWith("src/")).flatMap(({ ruta }) =>
    ruta.split("/").map((_, i, trozos) => trozos.slice(0, i + 1).join("/")).slice(1)));
  if (nombres.size) sumarPruebas(pruebas.filter((p) => [...leer(p).matchAll(/["'`](?:\.\.?\/)*((?:docs|scripts|public|\.github)\/[^"'`\n]+)["'`]/g)].some(([, nombre]) => nombres.has(nombre))).map((p) => [p, 0]));
  const partes = new Set();
  const sinPrueba = [];
  for (const { ruta, antes } of cambios) {
    if (!ruta.startsWith("src/") || ruta.endsWith(".md")) continue;
    partes.add(parteDe(ruta));
    const idioma = texto.exec(ruta);
    let halladas = new Map();
    if (idioma) {
      const viejos = textosViejos(antes, grafo.existe.has(ruta) ? leer(ruta) : "");
      const nombra = new RegExp(`["'\`]${idioma[2]}(?:["'\`]|:)`);
      sumarPruebas(viejos.length ? pruebas.filter((p) => { const t = leer(p); return viejos.some((v) => t.includes(v)); }).map((p) => [p, 0]) : []);
      const usan = grafo.archivos.filter((r) => /\.tsx?$/.test(r) && nombra.test(leer(r)));
      halladas = new Map([...pruebasDe(grafo, usan)].map(([p, d]) => [p, d + 1]));
    } else if (grafo.existe.has(ruta)) halladas = pruebasDe(grafo, [ruta]);
    // Lo borrado o movido ya no está en el grafo: responden las pruebas de su carpeta.
    else { const carpeta = ruta.slice(0, ruta.lastIndexOf("/") + 1); halladas = new Map(pruebas.filter((p) => p.startsWith(carpeta)).map((p) => [p, 1])); }
    if (!halladas.size && grafo.existe.has(ruta) && !esPrueba(ruta) && !idioma) sinPrueba.push(ruta);
    sumarPruebas(halladas);
  }

  const yaVan = new Set(siempre);
  const resto = pruebas.filter((p) => !yaVan.has(p));
  const relacionadas = resto.filter((p) => deTodo || distancia.has(p));
  const c = (p) => costo(p, duraciones);
  const cerca = (p) => distancia.get(p) ?? 9;
  const orden = (a, b) => partes.has(parteDe(b)) - partes.has(parteDe(a)) || cerca(a) - cerca(b) || c(a) - c(b) || (a < b ? -1 : 1);

  let elegidas = relacionadas;
  if (sumar(relacionadas, duraciones) > tope) {
    // En GitHub, las que importan lo tocado directo van todas, más la más cercana de cada parte del sistema y las galerías.
    // En la PC van las que se editaron y las más cercanas hasta el tope. Si cambió algo del que depende todo, la muestra.
    const enGitHub = tope >= topes.github;
    const directas = relacionadas.filter((p) => cerca(p) <= (enGitHub ? 1 : 0) && partes.has(parteDe(p)));
    const muestra = new Map();
    for (const p of relacionadas.filter((p) => !directas.includes(p)).sort((a, b) => cerca(a) - cerca(b) || c(a) - c(b) || (a < b ? -1 : 1)))
      if (!muestra.has(parteDe(p))) muestra.set(parteDe(p), p);
    const elegido = new Set([...directas, ...(enGitHub || deTodo ? [...muestra.values(), ...resto.filter((p) => galerias.test(p))] : [])]);
    let suma = sumar([...elegido], duraciones);
    for (const p of [...relacionadas].sort(orden)) {
      if (elegido.has(p) || suma + c(p) > tope) continue;
      elegido.add(p);
      suma += c(p);
    }
    elegidas = [...elegido];
  }
  return {
    completa: deTodo?.ruta ?? null,
    todas: pruebas,
    siempre,
    elegidas: elegidas.sort(),
    quedan: relacionadas.filter((p) => !elegidas.includes(p)).length,
    sinPrueba,
  };
}

/** Reparte las pruebas en `n` grupos parejos: la más larga primero, siempre al grupo con menos carga. */
export function partir(pruebas, duraciones, n) {
  const grupos = Array.from({ length: n }, () => ({ carga: 0, pruebas: [] }));
  for (const prueba of [...pruebas].sort((a, b) => costo(b, duraciones) - costo(a, duraciones) || (a < b ? -1 : 1))) {
    const grupo = grupos.reduce((menor, g) => (g.carga < menor.carga ? g : menor));
    grupo.pruebas.push(prueba);
    grupo.carga += costo(prueba, duraciones);
  }
  return grupos.map((g) => g.pruebas.sort()).filter((g) => g.length);
}
