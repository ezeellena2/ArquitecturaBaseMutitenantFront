// El issue «main en rojo»: se abre si falla una corrida sobre main. Como en main ya no corre todo, un verde lo cierra solo si
// volvió a probar lo que había fallado. Para eso guarda, en un comentario oculto igual al del back (scripts/tocado/aviso-main.mjs):
//   - base: el último verde antes del rojo. Mientras esté, cada push a main prueba todo lo que cambió desde ahí.
//   - completa: lo encontró una pasada completa, o no se sabe desde cuándo falla. Solo lo cierra otra pasada completa.
import { pathToFileURL } from "node:url";
import { clienteDe } from "./constancia.mjs";

export const titulo = "main en rojo";
const marca = /<!-- tocado:(\{.*?\}) -->/;
const commitValido = (sha) => (/^(?!0{40})[0-9a-f]{40}$/.test(sha ?? "") ? sha : null);
const conEstado = (cuerpo, estado) => `${cuerpo.replace(marca, "").trimEnd()}\n\n<!-- tocado:${JSON.stringify(estado)} -->`;

/** Lo que recuerda un aviso. Uno viejo o con la marca rota pide una pasada completa. */
export function estadoDe(cuerpo) {
  try {
    const { base, completa } = JSON.parse(marca.exec(cuerpo ?? "")[1]);
    return { base: commitValido(base), completa: Boolean(completa) || !commitValido(base) };
  } catch { return { base: null, completa: true }; }
}

/** El aviso abierto. Solo cuenta el que abrió el propio CI: el repositorio es público y cualquiera puede abrir uno igual. */
export async function avisoAbierto(github) {
  const abiertos = await github("issues?state=open&creator=github-actions%5Bbot%5D&per_page=100");
  const issue = abiertos.find((i) => i.title === titulo && i.user?.login === "github-actions[bot]" && !i.pull_request);
  return issue && { numero: issue.number, cuerpo: issue.body ?? "", ...estadoDe(issue.body) };
}

/**
 * Qué hacer con el aviso: `abrir`, `actualizar`, `cerrar` o nada. `abierto`: lo que devuelve `avisoAbierto`. `base`: contra qué
 * se comparó la corrida, vacía si fue una pasada completa. `masVieja`: esa base es anterior a la del aviso. `ultimo`: la punta de main.
 */
export function queHacer({ resultado, completa, base, masVieja, commit, ultimo, abierto, corrida }) {
  const corto = commit.slice(0, 9);
  if (resultado !== "success") {
    const propia = commitValido(base);
    const estado = { base: abierto?.base && !masVieja ? abierto.base : propia, completa: Boolean(abierto?.completa) || !propia };
    const texto = [`${completa ? "La pasada completa" : "El CI"} de main falló en ${corto} (${resultado}): ${corrida}`, "",
      "Lo arregla la sesión que subió lo que lo rompió; mientras tanto, cada PR hereda el rojo.",
      estado.completa ? "Se cierra con una pasada completa en verde: la de la noche, o el flujo CI a mano sobre main." : "Se cierra solo cuando una subida a main vuelve a probar lo que falló y pasa."].join("\n");
    return abierto ? { accion: "actualizar", comentario: texto, cuerpo: conEstado(abierto.cuerpo, estado) }
      : { accion: "abrir", cuerpo: conEstado(texto, estado) };
  }
  // Una corrida vieja que termina tarde no dice nada de cómo está main ahora.
  if (!abierto || ultimo !== commit) return undefined;
  if (completa) return { accion: "cerrar", comentario: `main volvió a verde en ${corto}, con todas las pruebas: ${corrida}` };
  if (!abierto.base || abierto.base !== base) return undefined;
  if (!abierto.completa) return { accion: "cerrar", comentario: `main volvió a verde en ${corto}: ${corrida}` };
  return { accion: "actualizar", comentario: `Lo que había fallado al subir ya pasa en ${corto}: ${corrida}\n\nFalta una pasada completa en verde: la de la noche, o el flujo CI a mano sobre main.`,
    cuerpo: conEstado(abierto.cuerpo, { base: null, completa: true }) };
}

export async function avisar(github, datos) {
  const abierto = await avisoAbierto(github);
  const ultimo = (await github("commits/main")).sha;
  // Dos subidas seguidas pueden fallar en cualquier orden: queda la base más vieja, que incluye a las dos.
  const masVieja = datos.resultado !== "success" && Boolean(abierto?.base && commitValido(datos.base)) && abierto.base !== datos.base
    && (await github(`compare/${abierto.base}...${datos.base}?per_page=1`)).status === "behind";
  const plan = queHacer({ ...datos, masVieja, ultimo, abierto });
  if (!plan) return "Sin cambios en el aviso.";
  const enviar = (ruta, method, body) => github(ruta, { method, body: JSON.stringify(body) });
  if (plan.accion === "abrir") await enviar("issues", "POST", { title: titulo, body: plan.cuerpo });
  else {
    await enviar(`issues/${abierto.numero}/comments`, "POST", { body: plan.comentario });
    await enviar(`issues/${abierto.numero}`, "PATCH", plan.accion === "cerrar" ? { state: "closed" } : { body: plan.cuerpo });
  }
  return `Aviso «${titulo}»: ${plan.accion}.`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { GITHUB_REPOSITORY, GITHUB_TOKEN, GITHUB_SHA, RESULTADO, TIPO, BASE, ANTERIOR, CORRIDA } = process.env;
  console.log(await avisar(clienteDe({ repositorio: GITHUB_REPOSITORY, token: GITHUB_TOKEN }), {
    // Si ni siquiera se pudo elegir contra qué comparar, lo que falló entró después del commit anterior.
    resultado: RESULTADO, completa: TIPO === "completa", base: BASE || (RESULTADO === "success" ? "" : ANTERIOR), commit: GITHUB_SHA, corrida: CORRIDA }));
}
