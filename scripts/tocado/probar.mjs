// Corre con Vitest exactamente los archivos pedidos y comprueba que hayan corrido todos.
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** Los archivos que faltaron correr y los que fallaron, según el informe JSON de Vitest. */
export function leerInforme(informe, pedidas, raiz) {
  const corridas = new Map(informe.testResults.map((r) => [path.relative(raiz, r.name).replaceAll("\\", "/"), r]));
  const fallas = [];
  for (const [ruta, r] of corridas) {
    const casos = r.assertionResults.filter((caso) => caso.status === "failed");
    for (const caso of casos) fallas.push({ ruta, caso: caso.fullName, mensaje: caso.failureMessages?.[0]?.split("\n")[0] ?? "" });
    if (!casos.length && r.status === "failed") fallas.push({ ruta, caso: "no se pudo cargar", mensaje: (r.message ?? "").split("\n")[0] });
  }
  return {
    faltan: pedidas.filter((ruta) => !corridas.has(ruta)),
    fallas,
    casos: informe.numTotalTests,
    segundos: Object.fromEntries([...corridas].map(([ruta, r]) => [ruta, Math.round((r.endTime - r.startTime) / 100) / 10]).sort(([a], [b]) => (a < b ? -1 : 1))),
  };
}

export async function probar(raiz, pruebas, { opciones = [], salida = "inherit", informe = ".local/tocado/informe.json" } = {}) {
  const archivo = path.join(raiz, informe);
  mkdirSync(path.dirname(archivo), { recursive: true });
  rmSync(archivo, { force: true });
  const hijo = spawn(process.execPath, [path.join(raiz, "node_modules/vitest/vitest.mjs"), "run", "--reporter=default", "--reporter=json", `--outputFile.json=${archivo}`, ...opciones, ...pruebas],
    { cwd: raiz, stdio: ["ignore", salida, salida], windowsHide: true });
  let texto = "";
  for (const canal of [hijo.stdout, hijo.stderr]) canal?.setEncoding("utf8").on("data", (parte) => { texto += parte; });
  const codigo = await new Promise((listo, falla) => { hijo.on("error", falla); hijo.on("close", listo); });
  if (!existsSync(archivo)) return { codigo: codigo || 1, texto, faltan: pruebas, fallas: [], casos: 0, segundos: {} };
  const leido = leerInforme(JSON.parse(readFileSync(archivo, "utf8")), pruebas, raiz);
  return { codigo: codigo || (leido.faltan.length ? 1 : 0), texto, ...leido };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const pruebas = (process.env.PRUEBAS ?? "").split(" ").filter(Boolean);
  if (!pruebas.length) throw new Error("No llegó ninguna prueba para correr.");
  const { codigo, faltan } = await probar(process.cwd(), pruebas);
  if (faltan.length) console.error(`No corrieron ${faltan.length} de ${pruebas.length} archivos pedidos:\n${faltan.join("\n")}`);
  process.exitCode = codigo;
}
