// Abre el issue «main en rojo» si una corrida sobre main falla y lo cierra cuando main vuelve a verde.
import { pathToFileURL } from "node:url";
import { clienteDe } from "./constancia.mjs";

export const titulo = "main en rojo";
// Lo que encontró la pasada completa puede no estar entre las pruebas de un cambio: solo lo cierra otra pasada completa.
const marca = "<!-- pasada completa -->";

/** `abierto`: el issue abierto, con todo su texto, o nada. Devuelve qué hacer: `abrir`, `comentar`, `cerrar` o nada. */
export function queHacer({ resultado, completa, commit, ultimo, abierto, corrida }) {
  if (resultado === "success") {
    if (!abierto || ultimo !== commit || (abierto.texto.includes(marca) && !completa)) return undefined;
    return { accion: "cerrar", texto: `main volvió a verde en ${commit.slice(0, 9)}: ${corrida}` };
  }
  const texto = [`El CI de main falló en ${commit.slice(0, 9)} (${resultado}): ${corrida}`, "",
    "Lo arregla la sesión que subió lo que lo rompió; mientras tanto, cada PR hereda el rojo.",
    ...(completa ? ["Lo encontró la pasada completa: después del arreglo, corré el flujo CI a mano sobre main para cerrarlo.", marca] : [])].join("\n");
  return { accion: abierto ? "comentar" : "abrir", texto };
}

export async function avisar(github, datos) {
  const abiertos = await github("issues?state=open&per_page=100");
  const issue = abiertos.find((i) => i.title === titulo && !i.pull_request);
  const comentarios = issue ? await github(`issues/${issue.number}/comments?per_page=100`) : [];
  const ultimo = (await github("commits/main")).sha;
  const abierto = issue && { texto: [issue.body, ...comentarios.map((c) => c.body)].join("\n") };
  const plan = queHacer({ ...datos, ultimo, abierto });
  if (!plan) return "Sin cambios en el aviso.";
  const enviar = (ruta, method, body) => github(ruta, { method, body: JSON.stringify(body) });
  if (plan.accion === "abrir") await enviar("issues", "POST", { title: titulo, body: plan.texto });
  else await enviar(`issues/${issue.number}/comments`, "POST", { body: plan.texto });
  if (plan.accion === "cerrar") await enviar(`issues/${issue.number}`, "PATCH", { state: "closed" });
  return `Aviso «${titulo}»: ${plan.accion}.`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { GITHUB_REPOSITORY, GITHUB_TOKEN, GITHUB_SHA, RESULTADO, TIPO, CORRIDA } = process.env;
  console.log(await avisar(clienteDe({ repositorio: GITHUB_REPOSITORY, token: GITHUB_TOKEN }),
    { resultado: RESULTADO, completa: TIPO === "completa", commit: GITHUB_SHA, corrida: CORRIDA }));
}
