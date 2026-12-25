// Primer trabajo del CI: decide qué hay que probar y en cuántas partes. No instala nada.
import { appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { cambiosDesde, gitEn, leerDuraciones, seleccionDe } from "./cambios.mjs";
import { avisoAbierto } from "./aviso.mjs";
import { baseDeMain, buscarConstancia, clienteDe, constanciaDe, nombreDe } from "./constancia.mjs";
import { fuentesDelFront, huellaDelBack, loQueMira } from "./huella.mjs";
import { partir, sumar } from "./seleccion.mjs";

/** Segundos de pruebas por trabajo: unos dos minutos y medio en un servidor de GitHub con tres procesos. */
const segundosPorParte = 420;
export const maximoDePartes = 8;

/** La rama del back con el mismo nombre que la del cambio, si existe; si no, main. */
export function revisionDelBack(refs, rama) {
  const mapa = new Map(refs.trim().split("\n").map((linea) => linea.split("\t").reverse()));
  const sha = mapa.get(`refs/heads/${rama}`) ?? mapa.get("refs/heads/main");
  if (!/^[0-9a-f]{40}$/.test(sha ?? "")) throw new Error("No se encontró la revisión del back.");
  return sha;
}

/**
 * Qué clase de corrida es: `nada` (ya pasó, con su enlace), `seleccion` contra `base`, o `completa`.
 * `buscar(tipo, eventos)` y `baseMain()` consultan GitHub; si fallan, se prueba. Sin saber qué verde hay antes, va todo.
 */
export async function decidir({ evento, anterior, buscar, baseMain, avisar = () => {} }) {
  const intentar = async (consulta, siFalla) => {
    try { return await consulta(); } catch (error) { avisar(`No se pudo consultar a GitHub (${error.message}). Se prueba igual.`); return siFalla; }
  };
  if (evento === "pull_request") return { tipo: "seleccion", base: "HEAD^1", motivo: "Lo que cambia el PR contra main." };
  if (evento === "schedule") {
    const enlace = await intentar(() => buscar("completo", ["schedule", "workflow_dispatch", "push"]));
    return enlace ? { tipo: "nada", enlace, motivo: "main no cambió desde la última pasada completa en verde." }
      : { tipo: "completa", motivo: "Pasada completa de la noche." };
  }
  if (evento === "push" && /^[0-9a-f]{40}$/.test(anterior ?? "") && !/^0+$/.test(anterior)) {
    const { base, verde } = await intentar(baseMain, {});
    if (verde) {
      const enlace = await intentar(() => buscar("verificado", ["pull_request"]));
      if (enlace) return { tipo: "nada", enlace, motivo: "Este mismo contenido ya pasó en su PR." };
    }
    if (base) return { tipo: "seleccion", base, motivo: verde ? "Lo que cambió desde el commit anterior de main." : `El commit anterior de main no está en verde: lo que cambió desde el último verde, ${base.slice(0, 9)}.` };
  }
  return { tipo: "completa", motivo: evento === "workflow_dispatch" ? "Pasada completa pedida a mano." : "No hay un commit anterior en verde para comparar." };
}

export function armarPlan(decision, seleccion, duraciones) {
  if (decision.tipo === "nada") return { tipo: "nada", grupos: [], quedan: [], sinPrueba: [] };
  const completa = decision.tipo === "completa" || seleccion.completa;
  const pruebas = completa ? seleccion.todas : [...new Set([...seleccion.siempre, ...seleccion.elegidas])];
  const partes = Math.min(maximoDePartes, Math.max(1, Math.ceil(sumar(pruebas, duraciones) / segundosPorParte)));
  return {
    tipo: completa ? "completa" : "seleccion",
    grupos: partir(pruebas, duraciones, partes),
    total: pruebas.length,
    quedan: completa ? [] : seleccion.quedan,
    sinPrueba: seleccion.sinPrueba,
  };
}

export function resumen(decision, plan, seleccion) {
  const lineas = ["### Qué se prueba", "", decision.motivo];
  if (decision.enlace) return [...lineas, `Se saltea lo pesado. [Corrida que lo probó](${decision.enlace}).`].join("\n") + "\n";
  if (seleccion?.completa && decision.tipo !== "completa") lineas.push(`Cambió \`${seleccion.completa}\`, del que depende todo: corren todas las pruebas.`);
  lineas.push(`${plan.total} archivos de prueba de ${seleccion.todas.length}, en ${plan.grupos.length} ${plan.grupos.length === 1 ? "parte" : "partes"}.`);
  if (plan.tipo === "seleccion") lineas.push(`${seleccion.elegidas.length} por lo que cambió y ${seleccion.siempre.length} que van siempre.`);
  if (plan.sinPrueba.length) lineas.push("", "**Sin ninguna prueba que los mire** (solo tipos, lint y compilación):", ...plan.sinPrueba.map((ruta) => `- \`${ruta}\``));
  if (plan.quedan.length) lineas.push(`<details><summary>Quedan ${plan.quedan.length} relacionadas de lejos para la pasada de la noche</summary>\n`, ...plan.quedan.map((ruta) => `- \`${ruta}\``), "</details>");
  return lineas.join("\n\n").replaceAll("\n\n- ", "\n- ") + "\n";
}

async function principal(env) {
  const raiz = process.cwd();
  const git = gitEn(raiz);
  const avisar = (mensaje) => console.log(`::warning::${mensaje}`);
  const direccion = `https://github.com/${env.BACKEND_REPOSITORY}.git`;
  const back = revisionDelBack(execFileSync("git", ["ls-remote", "--heads", direccion, "refs/heads/main", `refs/heads/${env.RAMA}`], { encoding: "utf8" }), env.RAMA);
  const arbol = git("rev-parse", "HEAD^{tree}").trim();
  let huella;
  try { huella = huellaDelBack(direccion, back, loQueMira(fuentesDelFront(git, raiz))); } catch (error) { avisar(`No se pudo leer el back (${error.message}). No se deja ni se busca constancia.`); }

  const github = clienteDe({ repositorio: env.GITHUB_REPOSITORY, token: env.GITHUB_TOKEN });
  const decision = await decidir({
    evento: env.GITHUB_EVENT_NAME, anterior: env.ANTERIOR, avisar,
    buscar: async (tipo, eventos) => huella && buscarConstancia(github, nombreDe(tipo, arbol, huella), eventos),
    baseMain: async () => baseDeMain(github, env.ANTERIOR, await avisoAbierto(github)),
  });
  let cambios = [];
  if (decision.base) {
    try {
      if (/^[0-9a-f]{40}$/.test(decision.base)) git("fetch", "--no-tags", "--depth=1", "origin", decision.base);
      cambios = cambiosDesde(git, decision.base, "HEAD");
    } catch (error) {
      avisar(`No se pudo comparar con ${decision.base} (${error.message.split("\n")[0]}). Corren todas las pruebas.`);
      Object.assign(decision, { tipo: "completa", base: undefined });
    }
  }
  const seleccion = decision.tipo === "nada" ? undefined : seleccionDe(raiz, cambios);
  const plan = armarPlan(decision, seleccion, leerDuraciones(raiz));
  const total = plan.grupos.length;
  const salidas = {
    tipo: plan.tipo, back, enlace: decision.enlace ?? "",
    base: decision.base ? git("rev-parse", decision.base).trim() : "",
    constancia: constanciaDe({ evento: env.GITHUB_EVENT_NAME, baseDelPr: env.BASE_DEL_PR, tipo: plan.tipo, arbol, huella }),
    partes: JSON.stringify(plan.grupos.map((pruebas, i) => ({ parte: i + 1, total, pruebas: pruebas.join(" ") }))),
  };
  for (const [clave, valor] of Object.entries(salidas)) appendFileSync(env.GITHUB_OUTPUT, `${clave}=${valor}\n`);
  const texto = `${resumen(decision, plan, seleccion)}\nBack: \`${back}\`\n`;
  console.log(texto);
  appendFileSync(env.GITHUB_STEP_SUMMARY, texto);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await principal(process.env);
