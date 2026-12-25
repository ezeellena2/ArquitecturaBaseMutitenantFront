// Último trabajo del CI: dice si pasó todo y deja la constancia de ese contenido.
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** `nada` solo vale si lo pesado se salteó y hay un enlace a la corrida que lo probó. */
export function veredicto({ tipo, enlace, alcance, comprobaciones, pruebas }) {
  if (alcance !== "success") return false;
  if (tipo === "nada") return Boolean(enlace) && comprobaciones === "skipped" && pruebas === "skipped";
  return ["seleccion", "completa"].includes(tipo) && comprobaciones === "success" && pruebas === "success";
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { TIPO, ENLACE, ALCANCE, COMPROBACIONES, PRUEBAS, CONSTANCIA, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY, RUNNER_TEMP } = process.env;
  const paso = veredicto({ tipo: TIPO, enlace: ENLACE, alcance: ALCANCE, comprobaciones: COMPROBACIONES, pruebas: PRUEBAS });
  const texto = !paso ? `No pasó. Alcance: ${ALCANCE}. Comprobaciones: ${COMPROBACIONES}. Pruebas: ${PRUEBAS}.`
    : TIPO === "nada" ? `Ya estaba probado: ${ENLACE}` : "Pasó todo lo que correspondía a este cambio.";
  console.log(texto);
  appendFileSync(GITHUB_STEP_SUMMARY, `${texto}\n`);
  if (!paso) process.exitCode = 1;
  else if (TIPO !== "nada" && CONSTANCIA) {
    mkdirSync(`${RUNNER_TEMP}/constancia`, { recursive: true });
    writeFileSync(`${RUNNER_TEMP}/constancia/constancia.json`, `${JSON.stringify({ nombre: CONSTANCIA, tipo: TIPO })}\n`);
    appendFileSync(GITHUB_OUTPUT, `constancia=${CONSTANCIA}\n`);
  }
}
