// La constancia de que un contenido ya pasó: un artefacto con el sha del árbol de git y la huella del back en el nombre.
// Ante cualquier duda, no hay constancia y se prueba.
const flujo = ".github/workflows/ci.yml";

export const nombreDe = (tipo, arbol, huella) => `${tipo}-${arbol}-${huella}`;

export function clienteDe({ repositorio, token, pedir = fetch, api = "https://api.github.com" }) {
  return async (ruta, opciones = {}) => {
    const respuesta = await pedir(`${api}/repos/${repositorio}/${ruta}`, {
      ...opciones,
      signal: AbortSignal.timeout(20_000),
      headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token}`, "x-github-api-version": "2022-11-28" },
    });
    if (!respuesta.ok) throw new Error(`GitHub respondió ${respuesta.status} en ${ruta.split("?")[0]}`);
    return respuesta.status === 204 ? undefined : respuesta.json();
  };
}

/** El enlace de la corrida que dejó la constancia, o nada. `eventos`: qué corridas valen. */
export async function buscarConstancia(github, nombre, eventos, ahora = Date.now()) {
  const { artifacts } = await github(`actions/artifacts?per_page=20&name=${encodeURIComponent(nombre)}`);
  for (const artefacto of artifacts) {
    const origen = artefacto.workflow_run;
    if (artefacto.name !== nombre || artefacto.expired || !(Date.parse(artefacto.expires_at) > ahora)) continue;
    // Una corrida de un fork corre código ajeno: su constancia no vale.
    if (!origen?.id || !origen.repository_id || origen.head_repository_id !== origen.repository_id) continue;
    const corrida = await github(`actions/runs/${origen.id}`);
    if (corrida.path?.split("@")[0] !== flujo || corrida.status !== "completed" || corrida.conclusion !== "success") continue;
    if (!eventos.includes(corrida.event) || corrida.head_repository?.id !== corrida.repository?.id || corrida.repository?.id !== origen.repository_id) continue;
    if (corrida.event !== "pull_request" && corrida.head_branch !== "main") continue;
    return corrida.html_url;
  }
  return undefined;
}

/**
 * Contra qué se compara un push a main. Lo normal es el commit anterior. Si ese quedó en rojo, se compara contra el último
 * verde: así lo roto se vuelve a probar en cada push hasta que alguien lo arregle, y un cambio ajeno no tapa el rojo.
 */
export async function baseDeMain(github, anterior) {
  const corridas = async (filtro) => (await github(`actions/workflows/ci.yml/runs?branch=main&${filtro}&per_page=30`)).workflow_runs
    .filter((corrida) => corrida.event !== "pull_request");
  const rojo = (await corridas(`head_sha=${anterior}`)).some((corrida) => corrida.status === "completed" && !["success", "skipped", "neutral"].includes(corrida.conclusion));
  if (!rojo) return { base: anterior, rojo: false };
  const verde = (await corridas("status=success"))[0];
  return { base: verde?.head_sha, rojo: true };
}
