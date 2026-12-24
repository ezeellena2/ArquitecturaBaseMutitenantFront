// Vuelca en duraciones.json lo que tardó cada archivo, desde los informes de una pasada completa del CI:
//   gh run download <corrida> --pattern "informe-pruebas-*" --dir .local/informes
//   node scripts/tocado/duraciones.mjs .local/informes
// Son segundos de los casos en un servidor de GitHub. Un archivo que no está cuenta como mediano: no hace falta al día.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const carpeta = process.argv[2];
if (!carpeta) throw new Error("Indicá la carpeta con los informes.");
const segundos = {};
for (const archivo of readdirSync(carpeta, { recursive: true }).filter((nombre) => nombre.endsWith(".json")))
  for (const { name, startTime, endTime } of JSON.parse(readFileSync(path.join(carpeta, archivo), "utf8")).testResults)
    segundos[name.replaceAll("\\", "/").replace(/^.*?\/(?=src\/)/, "")] = Math.round((endTime - startTime) / 100) / 10;
const total = Object.keys(segundos).length;
if (!total) throw new Error("No hay informes de pruebas en esa carpeta.");
writeFileSync(path.join(import.meta.dirname, "duraciones.json"), `${JSON.stringify(Object.fromEntries(Object.entries(segundos).sort(([a], [b]) => (a < b ? -1 : 1))), null, 0).replaceAll(",", ",\n").replace("{", "{\n").replace("}", "\n}")}\n`);
console.log(`${total} archivos, ${Math.round(Object.values(segundos).reduce((a, b) => a + b, 0))} segundos.`);
