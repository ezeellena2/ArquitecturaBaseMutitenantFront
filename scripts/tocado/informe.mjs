// Qué comprueba además de las pruebas y cómo se cuenta, en español y sin volcar la salida entera.
import { stripVTControlCharacters as sinColores } from "node:util";

const bin = (paquete, archivo) => `node_modules/${paquete}/${archivo}`;

/** Las comprobaciones que van al lado de las pruebas. La compilación del paquete solo cuando nada más mira lo tocado. */
export function pasosPara({ base, arbol, cambios, existe = () => true, back = true }) {
  const pasos = [
    { nombre: "Tipos", comando: [bin("typescript", "bin/tsc"), "-b"] },
    { nombre: "Lint", comando: [bin("oxlint", "bin/oxlint")] },
    { nombre: "Reglas del cambio", comando: ["scripts/reglas/cambio.mjs", "--desde", base, "--hasta", arbol] },
  ];
  if (back) pasos.push({ nombre: "Contratos generados", comando: ["scripts/check-contracts.mjs"] });
  if (cambios.some((ruta) => /^(?:package(?:-lock)?\.json|vite\.config\.ts|[^/]+\.html|public\/|src\/index\.css|src\/assets\/|src\/main\.tsx|scripts\/tamano\.mjs)/.test(ruta)))
    pasos.push({ nombre: "Paquete y su tamaño", comando: ["scripts/tamano.mjs"] });
  if (cambios.some((ruta) => /^(?:scripts\/(?:reglas|tocado)|\.github\/)/.test(ruta)))
    pasos.push({ nombre: "Arnés y CI", comando: ["--test", "scripts/reglas/*.test.mjs", "scripts/tocado/*.test.mjs"] });
  const propias = cambios.filter((ruta) => /^scripts\/(?!reglas\/|tocado[./])/.test(ruta) && ruta.endsWith(".mjs"))
    .map((ruta) => (ruta.endsWith(".test.mjs") ? ruta : ruta.replace(/\.mjs$/, ".test.mjs")));
  // El E2E real y los recorridos levantan la app: no son de acá. Solo se avisa cuál corresponde.
  pasos.sueltas = [...new Set(propias)].filter(existe);
  return pasos;
}

const tiempo = (exacto) => { const s = Math.round(exacto); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`; };
const lista = (rutas, tope = 12) => [...rutas.slice(0, tope).map((ruta) => `  - ${ruta}`), ...(rutas.length > tope ? [`  - y ${rutas.length - tope} más`] : [])];

// Lo que sirve de la salida de una herramienta que falló: sin colores y sin las líneas vacías.
const recorte = (texto) => sinColores(texto).split(/\r?\n/).filter((linea) => linea.trim()).slice(0, 25).map((linea) => `    ${linea}`);

export const informar = {
  plan({ base, cambios, seleccion, pruebas, pasos }) {
    const lineas = [`${cambios.length} archivos cambiados desde ${base.slice(0, 9)}. Corren ${pruebas.length} de ${seleccion.todas.length} archivos de prueba: ${seleccion.elegidas.length} por lo que cambió y ${seleccion.siempre.length} que van siempre.`];
    lineas.push(`Además: ${pasos.map((paso) => paso.nombre).join(", ")}.`);
    return lineas.join("\n");
  },
  final({ vitest, pasos, pruebas, seleccion, segundos }) {
    const lineas = [""];
    for (const paso of [...pasos, vitest].sort((a, b) => a.segundos - b.segundos))
      lineas.push(`${paso.codigo ? "FALLÓ" : "Bien "}  ${paso.nombre}${paso === vitest ? ` (${pruebas.length} archivos, ${vitest.casos} casos)` : ""}: ${tiempo(paso.segundos)}`);
    for (const paso of pasos.filter((p) => p.codigo)) lineas.push("", `${paso.nombre}:`, ...recorte(paso.texto));
    if (vitest.codigo) {
      lineas.push("", "Pruebas que fallaron:", ...vitest.fallas.slice(0, 20).flatMap((f) => [`  - ${f.ruta}: ${f.caso}`, `      ${sinColores(f.mensaje)}`]));
      if (vitest.fallas.length > 20) lineas.push(`  - y ${vitest.fallas.length - 20} casos más`);
      if (vitest.faltan.length) lineas.push("No llegaron a correr:", ...lista(vitest.faltan));
      if (!vitest.fallas.length) lineas.push(...recorte(vitest.texto.slice(-4000)));
      const archivos = [...new Set(vitest.fallas.map((f) => f.ruta))];
      if (archivos.length) lineas.push("", `Para repetir solo eso: npx vitest run ${archivos.slice(0, 5).join(" ")}`);
    }
    if (vitest.inestables?.length) lineas.push("", "Fallaron con las demás y pasaron solas. Revisalas, porque en el CI pueden fallar:", ...lista(vitest.inestables));
    if (seleccion.completa) lineas.push("", `Cambió ${seleccion.completa}, del que depende todo. Acá corrió una muestra; al subir, GitHub corre todas.`);
    else {
      if (seleccion.sube) lineas.push("", `Al subir, GitHub corre además ${seleccion.sube} archivos de prueba que acá no entraron en el tiempo.`);
      if (seleccion.quedan.length) lineas.push("", `Quedan ${seleccion.quedan.length} relacionados de lejos para la pasada de la noche. El resumen del PR los nombra.`);
    }
    if (seleccion.sinPrueba.length) lineas.push("", "Atención, ninguna prueba mira estos archivos (solo tipos y lint):", ...lista(seleccion.sinPrueba));
    if (pasos.sueltas?.length) lineas.push("", "Estos scripts tienen su prueba y nadie más la corre. Pasala a mano con node --test:", ...lista(pasos.sueltas));
    const fallo = vitest.codigo || pasos.some((p) => p.codigo);
    return [...lineas, "", `${fallo ? "No está para subir" : "Listo para subir"}. Tardó ${tiempo(segundos)}.`].join("\n");
  },
};
