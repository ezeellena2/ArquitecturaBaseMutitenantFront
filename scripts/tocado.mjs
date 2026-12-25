// Prueba en la PC solo lo que cambió respecto de main, con y sin commit. Al subir, GitHub elige con el mismo criterio y
// más tiempo. Pedí el turno desde el back principal: carril.mjs fila --dir <esta carpeta> "node scripts/tocado.mjs".
//   node scripts/tocado.mjs [--plan] [--base <commit>] [--trabajadores <n>]
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";
import { arbolDeLaCarpeta, cambiosDesde, gitEn, seleccionDe } from "./tocado/cambios.mjs";
import { probar } from "./tocado/probar.mjs";
import { topes } from "./tocado/seleccion.mjs";
import { informar, pasosPara } from "./tocado/informe.mjs";

const raiz = path.resolve(import.meta.dirname, "..");
const opcion = (nombre) => { const i = process.argv.indexOf(nombre); return i > 0 ? process.argv[i + 1] : undefined; };
const git = gitEn(raiz);
const desde = Date.now();

function correr({ nombre, comando }) {
  const inicio = Date.now();
  return new Promise((listo) => {
    const hijo = spawn(process.execPath, comando, { cwd: raiz, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    let texto = "";
    for (const canal of [hijo.stdout, hijo.stderr]) canal.setEncoding("utf8").on("data", (parte) => { texto += parte; });
    hijo.on("error", (error) => listo({ nombre, codigo: 1, texto: error.message, segundos: 0 }));
    hijo.on("close", (codigo) => listo({ nombre, codigo: codigo ?? 1, texto, segundos: (Date.now() - inicio) / 1000 }));
  });
}

const base = opcion("--base") ? git("rev-parse", "--verify", `${opcion("--base")}^{commit}`).trim() : git("merge-base", "HEAD", "origin/main").trim();
const arbol = arbolDeLaCarpeta(raiz);
const cambios = cambiosDesde(git, base, arbol);
if (!cambios.length) {
  console.log(`No hay nada para probar: la carpeta es igual a ${base.slice(0, 9)}.`);
  process.exit(0);
}
const seleccion = seleccionDe(raiz, cambios, topes.pc);
const alSubir = seleccionDe(raiz, cambios, topes.github);
// Acá van las más cercanas; lo demás lo corre GitHub en paralelo, y lo que tampoco entra ahí, la noche.
Object.assign(seleccion, { sube: Math.max(0, seleccion.quedan.length - alSubir.quedan.length), quedan: alSubir.quedan });
const pruebas = [...new Set([...seleccion.siempre, ...seleccion.elegidas])].sort();
const pasos = pasosPara({ base, arbol, cambios: cambios.map((c) => c.ruta), existe: (ruta) => existsSync(path.join(raiz, ruta)), back: existsSync(path.join(raiz, "../ArquitecturaBaseMutitenant")) });
console.log(informar.plan({ base, cambios, seleccion, pruebas, pasos }));
if (process.argv.includes("--plan")) {
  console.log(pruebas.join("\n"));
  process.exit(0);
}

// La PC suele estar cargada: con el límite del CI vencerían pruebas sanas. Que cada una entre en 5 s lo exige el CI.
const paciencia = ["--testTimeout=30000", "--hookTimeout=60000"];
const trabajadores = opcion("--trabajadores") ?? String(Math.max(2, Math.min(8, Math.floor(availableParallelism() / 2))));
const inicio = Date.now();

async function probarTodo() {
  const primera = await probar(raiz, pruebas, { opciones: [`--maxWorkers=${trabajadores}`, ...paciencia], salida: "pipe" });
  const cayeron = [...new Set(primera.fallas.map((falla) => falla.ruta))];
  // Una vez más, solas, si son pocas (docs/rules/tests.md). Si pasan, se avisa: es una prueba que hay que mirar.
  const segunda = cayeron.length && cayeron.length <= 5 && !primera.faltan.length
    ? await probar(raiz, cayeron, { opciones: ["--maxWorkers=2", ...paciencia], salida: "pipe", informe: ".local/tocado/repeticion.json" }) : undefined;
  const resultado = segunda && !segunda.codigo ? { ...primera, codigo: 0, fallas: [], inestables: cayeron } : primera;
  return { ...resultado, nombre: "Pruebas", segundos: (Date.now() - inicio) / 1000 };
}

const [vitest, ...resto] = await Promise.all([probarTodo(), ...pasos.map(correr)]);
Object.assign(resto, { sueltas: pasos.sueltas });
console.log(informar.final({ vitest, pasos: resto, pruebas, seleccion, segundos: (Date.now() - desde) / 1000 }));
process.exitCode = [vitest, ...resto].some((r) => r.codigo) ? 1 : 0;
