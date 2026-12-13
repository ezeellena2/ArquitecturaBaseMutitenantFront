// Tope de tamaño de los paquetes de entrada (KAN-692): suma el JS y el CSS, comprimidos con gzip, que hay que bajar para
// abrir la portada, el ingreso y la app, y falla si alguno pasa su tope. Uso: npm run tamano
// Con una carpeta ya compilada con manifiesto, solo mide: node scripts/tamano.mjs <carpeta>
import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { gzipSync } from "node:zlib";

// Topes en kB (1000 bytes) después de gzip: lo medido el 2026-12-13 más un 10 %. Se suben solo con el motivo en el commit
// (docs/rules/estructura-y-features.md).
const paquetes = [
  { nombre: "Portada pública", tope: 410, entradas: ["index.html"] },
  { nombre: "Ingreso", tope: 500, entradas: ["index.html", "src/areas/public/auth/pages/LoginPage.tsx"] },
  {
    nombre: "App de la organización",
    tope: 440,
    entradas: ["index.html", "src/layouts/BusinessLayout.tsx", "src/areas/business/home/pages/BusinessHomePage.tsx"],
  },
];

let salida = process.argv[2];
if (!salida) {
  const { build } = await import("vite");
  salida = ".local/tamano";
  await build({ logLevel: "warn", build: { manifest: true, outDir: salida, emptyOutDir: true } });
}

const manifiesto = JSON.parse(readFileSync(path.join(salida, ".vite", "manifest.json"), "utf8"));

/** Los archivos de las entradas y de todo lo que importan de forma estática, sin repetir. */
function archivosDe(entradas) {
  const vistos = new Set();
  const archivos = new Set();
  const pendientes = [...entradas];
  while (pendientes.length) {
    const clave = pendientes.pop();
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    const parte = manifiesto[clave];
    // Sin la entrada no hay qué medir: un archivo movido o que dejó de cargarse aparte no puede quedar en verde.
    if (!parte) throw new Error(`«${clave}» no está en el manifiesto del build: actualizá las entradas en scripts/tamano.mjs.`);
    archivos.add(parte.file);
    for (const css of parte.css ?? []) archivos.add(css);
    pendientes.push(...(parte.imports ?? []));
  }
  return archivos;
}

const kB = (bytes) => (bytes / 1000).toFixed(1);
let pasados = 0;
for (const { nombre, tope, entradas } of paquetes) {
  const bytes = [...archivosDe(entradas)]
    .reduce((suma, archivo) => suma + gzipSync(readFileSync(path.join(salida, archivo))).length, 0);
  const pasa = bytes > tope * 1000;
  if (pasa) pasados += 1;
  console.log(`${pasa ? "PASADO" : "bien  "} ${nombre}: ${kB(bytes)} kB de ${tope} kB`);
}

if (pasados) {
  console.error("Un paquete de entrada pasó su tope. Cargá aparte (import()) lo que sumaste o subí el tope con su motivo.");
  process.exitCode = 1;
}
