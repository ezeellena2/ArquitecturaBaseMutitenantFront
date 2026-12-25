import assert from "node:assert/strict";
import { test } from "node:test";
import { armarPlan, decidir, maximoDePartes, resumen, revisionDelBack } from "./alcance.mjs";
import { avisar, avisoAbierto, estadoDe, queHacer } from "./aviso.mjs";
import { veredicto } from "./cierre.mjs";
import { baseDeMain, buscarConstancia, constanciaDe } from "./constancia.mjs";
import { calcularHuella, loQueMira } from "./huella.mjs";
import { informar, pasosPara } from "./informe.mjs";
import { leerInforme } from "./probar.mjs";

const A = "a".repeat(40), B = "b".repeat(40), P = "9".repeat(40);
const artefacto = (cambios = {}) => ({ name: "verificado-x", expired: false, expires_at: "2100-01-01T00:00:00Z",
  workflow_run: { id: 7, repository_id: 1, head_repository_id: 1 }, ...cambios });
const corrida = (cambios = {}) => ({ path: ".github/workflows/ci.yml", status: "completed", conclusion: "success", event: "pull_request",
  head_branch: "rama", head_repository: { id: 1 }, repository: { id: 1 }, html_url: "enlace", ...cambios });
const github = (a, c) => async (ruta) => (ruta.startsWith("actions/artifacts") ? { artifacts: [a] } : c);
const buscar = (a, c, eventos = ["pull_request"]) => buscarConstancia(github(a, c), "verificado-x", eventos);

test("la constancia vale solo si es de un PR en verde de este repositorio y sigue vigente", async () => {
  assert.equal(await buscar(artefacto(), corrida()), "enlace");
  for (const malo of [{ expired: true }, { expires_at: "2020-01-01T00:00:00Z" }, { expires_at: undefined }, { name: "verificado-xy" },
    { workflow_run: undefined }, { workflow_run: { id: 7, repository_id: 1, head_repository_id: 2 } }])
    assert.equal(await buscar(artefacto(malo), corrida()), undefined, JSON.stringify(malo));
  for (const malo of [{ conclusion: "failure" }, { status: "in_progress", conclusion: null }, { event: "push" }, { path: ".github/workflows/otro.yml" },
    { head_repository: { id: 2 } }, { head_repository: null }])
    assert.equal(await buscar(artefacto(), corrida(malo)), undefined, JSON.stringify(malo));
  assert.equal(await buscar(artefacto(), corrida({ event: "workflow_dispatch" }), ["workflow_dispatch"]), undefined, "una pasada completa de otra rama");
  assert.equal(await buscar(artefacto(), corrida({ event: "schedule", head_branch: "main" }), ["schedule"]), "enlace");
});

const push = (opciones) => decidir({ evento: "push", anterior: A, buscar: async () => undefined, baseMain: async () => ({ base: A, verde: true }), ...opciones });

test("un push a main saltea lo que ya pasó en su PR y, ante una duda, prueba", async () => {
  assert.equal((await push({ buscar: async () => "enlace" })).tipo, "nada");
  assert.deepEqual([(await push()).tipo, (await push()).base], ["seleccion", A]);
  const avisos = [];
  const sinRed = await push({ buscar: async () => { throw new Error("503"); }, avisar: (m) => avisos.push(m) });
  assert.deepEqual([sinRed.tipo, sinRed.base, avisos.length], ["seleccion", A, 1]);
  assert.equal((await push({ buscar: async () => "enlace", baseMain: async () => { throw new Error("503"); } })).tipo, "completa", "sin saber qué verde hay antes, va todo");
  assert.equal((await push({ anterior: "0".repeat(40) })).tipo, "completa");
});

test("la constancia la deja un PR contra main; uno sobre la rama de otro PR prueba solo su parte", () => {
  const datos = { evento: "pull_request", baseDelPr: "main", tipo: "seleccion", arbol: "t", huella: "h" };
  assert.equal(constanciaDe(datos), "verificado-t-h");
  assert.equal(constanciaDe({ ...datos, tipo: "completa" }), "verificado-t-h");
  assert.equal(constanciaDe({ ...datos, baseDelPr: "rama-de-otro-pr" }), "");
  assert.equal(constanciaDe({ ...datos, huella: undefined }), "");
  assert.equal(constanciaDe({ ...datos, evento: "schedule", baseDelPr: "", tipo: "completa" }), "completo-t-h");
  for (const tipo of ["seleccion", "nada"]) assert.equal(constanciaDe({ ...datos, evento: "push", baseDelPr: "", tipo }), "");
});

test("si el commit anterior no está en verde no se saltea nada y se compara contra el último verde", async () => {
  const rojo = await push({ buscar: async () => "enlace", baseMain: async () => ({ base: B, verde: false }) });
  assert.deepEqual([rojo.tipo, rojo.base], ["seleccion", B]);
  assert.equal((await push({ baseMain: async () => ({ base: undefined, verde: false }) })).tipo, "completa");
  const api = (previas) => async (ruta) => ({ workflow_runs: ruta.includes("head_sha") ? previas : [{ event: "push", head_sha: B }] });
  const cerrada = (conclusion, event = "push") => ({ status: "completed", conclusion, event });
  const enCurso = (event) => ({ status: "in_progress", conclusion: null, event });
  const anterior = { base: A, verde: true }, ultimoVerde = { base: B, verde: false };
  assert.deepEqual(await baseDeMain(api([cerrada("success"), cerrada("failure", "pull_request")]), A), anterior);
  assert.deepEqual(await baseDeMain(api([cerrada("success"), enCurso("schedule")]), A), anterior, "la noche en curso no lo pone en duda");
  for (const previas of [[cerrada("success"), cerrada("failure", "schedule")], [cerrada("cancelled")], [enCurso("push")], [enCurso("push"), cerrada("success", "pull_request")], []])
    assert.deepEqual(await baseDeMain(api(previas), A), ultimoVerde, JSON.stringify(previas));
  assert.deepEqual(await baseDeMain(api([cerrada("success")]), A, { base: P }), { base: P, verde: false }, "manda el aviso abierto");
  assert.deepEqual(await baseDeMain(api([cerrada("success")]), A, { base: null, completa: true }), anterior);
});

test("la noche corre todo solo si main cambió, y a mano corre siempre", async () => {
  const con = { buscar: async () => "enlace", baseMain: async () => { throw new Error("no corresponde"); } };
  assert.equal((await decidir({ evento: "schedule", ...con })).tipo, "nada");
  assert.equal((await decidir({ evento: "schedule", ...con, buscar: async () => undefined })).tipo, "completa");
  assert.equal((await decidir({ evento: "workflow_dispatch", ...con })).tipo, "completa");
  assert.deepEqual(await decidir({ evento: "pull_request", ...con }), { tipo: "seleccion", base: "HEAD^1", motivo: "Lo que cambia el PR contra main." });
});

const seleccion = (cambios = {}) => ({ completa: null, todas: ["a", "b", "c", "d"], siempre: ["a"], elegidas: ["a", "b"], quedan: ["src/lejos.test.tsx"], sinPrueba: ["src/x.ts"], ...cambios });

test("las partes crecen con el cambio hasta un máximo y no pierden pruebas", () => {
  const decision = { tipo: "seleccion", motivo: "m" };
  const chico = armarPlan(decision, seleccion(), {});
  assert.deepEqual([chico.tipo, chico.grupos], ["seleccion", [["a", "b"]]]);
  const todas = Array.from({ length: 5000 }, (_, i) => `p${i}`);
  const grande = armarPlan(decision, seleccion({ completa: "package-lock.json", todas }), {});
  assert.deepEqual([grande.tipo, grande.grupos.length, grande.grupos.flat().length], ["completa", maximoDePartes, 5000]);
  assert.deepEqual(armarPlan({ tipo: "nada" }, undefined, {}).grupos, []);
});

test("el resumen dice lo que quedó afuera y lo que nadie prueba", () => {
  const decision = { tipo: "seleccion", motivo: "m" };
  const texto = resumen(decision, armarPlan(decision, seleccion(), {}), seleccion());
  assert.match(texto, /Quedan 1 relacionadas[^\n]*\n\n- `src\/lejos\.test\.tsx`\n\n<\/details>/);
  assert.match(texto, /Sin ninguna prueba que los mire[\s\S]*src\/x\.ts/);
});

test("el control final no da verde con algo salteado, cancelado o sin enlace", () => {
  const bien = { tipo: "seleccion", enlace: "", alcance: "success", comprobaciones: "success", pruebas: "success" };
  assert.equal(veredicto(bien), true);
  for (const malo of [{ pruebas: "skipped" }, { pruebas: "cancelled" }, { comprobaciones: "failure" }, { alcance: "failure" }, { tipo: "" }, { tipo: "nada" }])
    assert.equal(veredicto({ ...bien, ...malo }), false, JSON.stringify(malo));
  const nada = { tipo: "nada", enlace: "enlace", alcance: "success", comprobaciones: "skipped", pruebas: "skipped" };
  assert.equal(veredicto(nada), true);
  assert.equal(veredicto({ ...nada, enlace: "" }), false);
});

const aviso = (estado) => ({ numero: 1, cuerpo: `texto\n\n<!-- tocado:${JSON.stringify(estado)} -->`, ...estado });

test("un verde cierra el aviso solo si volvió a probar lo que había fallado", () => {
  const datos = { resultado: "success", completa: false, base: P, commit: B, ultimo: B, corrida: "enlace" };
  const accion = (abierto, cambios) => queHacer({ ...datos, abierto, ...cambios })?.accion;
  const rojo = aviso({ base: P, completa: false }), deNoche = aviso({ base: null, completa: true });
  assert.equal(accion(undefined), undefined);
  assert.equal(accion(rojo), "cerrar");
  assert.equal(accion(rojo, { base: A }), undefined, "comparó contra el commit roto");
  assert.equal(accion(rojo, { base: "" }), undefined, "no probó nada");
  assert.equal(accion(rojo, { ultimo: A }), undefined, "main ya avanzó");
  assert.equal(accion(deNoche), undefined);
  assert.equal(accion(deNoche, { completa: true, base: "" }), "cerrar");
  const falta = queHacer({ ...datos, abierto: aviso({ base: P, completa: true }) });
  assert.deepEqual([falta.accion, estadoDe(falta.cuerpo)], ["actualizar", { base: null, completa: true }]);
});

test("un rojo guarda contra qué se comparó, y lo de una pasada completa pide otra", () => {
  const datos = { resultado: "failure", completa: false, base: P, commit: B, ultimo: B, corrida: "enlace" };
  const estado = (abierto, cambios) => estadoDe(queHacer({ ...datos, abierto, ...cambios }).cuerpo);
  assert.equal(queHacer(datos).accion, "abrir");
  assert.deepEqual(estado(), { base: P, completa: false });
  assert.deepEqual(estado(undefined, { completa: true, base: "" }), { base: null, completa: true });
  assert.deepEqual(estado(aviso({ base: A, completa: false })), { base: A, completa: false });
  assert.deepEqual(estado(aviso({ base: A, completa: false }), { masVieja: true }), { base: P, completa: false });
  assert.deepEqual(estado(aviso({ base: A, completa: false }), { completa: true, base: "" }), { base: A, completa: true });
  assert.deepEqual(estado(aviso({ base: null, completa: true })), { base: P, completa: true });
  assert.equal(queHacer({ ...datos, abierto: aviso({ base: A, completa: false }) }).cuerpo.match(/tocado:/g).length, 1);
  for (const viejo of [undefined, "", "<!-- pasada completa -->", "<!-- tocado:{roto} -->", '<!-- tocado:{"base":"x"} -->']) assert.deepEqual(estadoDe(viejo), { base: null, completa: true });
});

/** Un GitHub de mentira con lo que usan la base y el aviso. `linea`: los commits de main, del más viejo al más nuevo. */
function githubDePrueba(linea, corridas, issues = []) {
  const github = async (ruta, { method = "GET", body } = {}) => {
    const datos = body && JSON.parse(body);
    const [, numero] = /^issues\/(\d+)/.exec(ruta) ?? [];
    if (method === "POST" && ruta === "issues") return issues.push({ number: issues.length + 1, state: "open", user: { login: "github-actions[bot]" }, ...datos });
    if (method === "POST") return undefined;
    if (method === "PATCH") return Object.assign(issues[numero - 1], datos);
    if (ruta.startsWith("issues?")) return issues.filter((i) => i.state === "open");
    if (ruta === "commits/main") return { sha: linea.at(-1) };
    const [, desde, hasta] = /^compare\/(\w+)\.\.\.(\w+)/.exec(ruta) ?? [];
    if (desde) return { status: linea.indexOf(hasta) < linea.indexOf(desde) ? "behind" : "ahead" };
    const sha = /head_sha=(\w+)/.exec(ruta)?.[1];
    return { workflow_runs: corridas.filter((c) => (sha ? c.head_sha === sha : c.conclusion === "success")).reverse() };
  };
  return Object.assign(github, { issues });
}

test("dos subidas seguidas: el verde de la segunda no tapa el rojo de la primera", async () => {
  const C = "c".repeat(40), D = "d".repeat(40);
  const linea = [P], corridas = [{ head_sha: P, event: "push", status: "completed", conclusion: "success" }];
  const github = githubDePrueba(linea, corridas);
  const abiertos = () => github.issues.filter((i) => i.state === "open").length;
  const empezar = async (sha, enlace = "enlace") => {
    const anterior = linea.at(-1);
    linea.push(sha);
    const corrida = { head_sha: sha, event: "push", status: "in_progress", conclusion: null };
    corridas.push(corrida);
    const { base, tipo } = await decidir({ evento: "push", anterior, buscar: async () => enlace, baseMain: async () => baseDeMain(github, anterior, await avisoAbierto(github)) });
    const terminar = async (resultado) => {
      await avisar(github, { resultado, completa: false, base, commit: sha, corrida: "enlace" });
      Object.assign(corrida, { status: "completed", conclusion: resultado });
    };
    return { base, tipo, terminar };
  };
  const a = await empezar(A, null);
  assert.deepEqual([a.tipo, a.base], ["seleccion", P]);
  const b = await empezar(B);
  assert.deepEqual([b.tipo, b.base], ["seleccion", P], "A todavía se está probando");
  await a.terminar("failure");
  assert.equal(abiertos(), 1);
  const c = await empezar(C);
  assert.equal(c.base, P);
  await b.terminar("success");
  assert.equal(abiertos(), 1, "B ya no es la punta");
  await c.terminar("failure");
  const d = await empezar(D);
  assert.equal(d.base, P);
  await d.terminar("success");
  assert.equal(abiertos(), 0);
});

test("si fallan dos subidas en cualquier orden, el aviso guarda la base más vieja", async () => {
  const github = githubDePrueba([P, A, B], []);
  const datos = { resultado: "failure", completa: false, corrida: "enlace" };
  await avisar(github, { ...datos, base: A, commit: B });
  await avisar(github, { ...datos, base: P, commit: A });
  assert.deepEqual([github.issues.length, estadoDe(github.issues[0].body)], [1, { base: P, completa: false }]);
  await avisar(github, { ...datos, base: A, commit: B });
  assert.equal(estadoDe(github.issues[0].body).base, P);
});

test("un issue ajeno con el mismo título no cuenta: el CI abre el suyo", async () => {
  const ajeno = { number: 1, state: "open", title: "main en rojo", body: "", user: { login: "otra-persona" } };
  const github = githubDePrueba([P, A], [], [ajeno]);
  assert.equal(await avisoAbierto(github), undefined);
  await avisar(github, { resultado: "failure", completa: false, base: P, commit: A, corrida: "enlace" });
  assert.deepEqual([github.issues.length, (await avisoAbierto(github)).numero, ajeno.body], [2, 2, ""]);
  await avisar(github, { resultado: "success", completa: false, base: P, commit: A, corrida: "enlace" });
  assert.deepEqual([ajeno.state, github.issues[1].state], ["open", "closed"]);
});

test("la huella cambia con lo que el front lee del back y no con el resto", () => {
  const mira = loQueMira([
    ["src/test/a.test.ts", 'const back = "../ArquitecturaBaseMutitenant";\nleer("src/ArquitecturaBaseMultitenant.Api/X.cs"); leer("docs/design/lienzo"); leer(path.dirname(x), "Y.cs"); leer("../../ArquitecturaBaseMutitenant/docs/features/roles.md");'],
    ["src/test/b.test.ts", 'leer("src/ArquitecturaBaseMultitenant.Api/NoCuenta.cs")'],
    ["docs/rules/x.md", "[a](../../../ArquitecturaBaseMutitenant/docs/rules/tests.md#ancla) [b](../../ArquitecturaBaseMutitenantFront/x.md)"],
  ]);
  assert.deepEqual(mira, { enteros: ["docs/contracts", "docs/features/roles.md", "src/ArquitecturaBaseMultitenant.Api/X.cs", "src/ArquitecturaBaseMultitenant.Api/Y.cs"], titulos: ["docs/rules/tests.md"] });
  const huella = (objetos, texto = "# T\nuno") => calcularHuella(mira, (ruta) => ({ "docs/rules/tests.md": "1", "docs/contracts": "2", ...objetos })[ruta], () => texto);
  assert.equal(huella({}), huella({ "docs/otra.md": "9" }, "# T\ndos"));
  assert.notEqual(huella({}), huella({}, "# Otro título\nuno"));
  assert.notEqual(huella({}), huella({ "docs/contracts": "3" }));
  assert.notEqual(huella({}), huella({ "src/ArquitecturaBaseMultitenant.Api/X.cs": "4" }));
});

test("del back vale la rama del mismo nombre y, si no está, main", () => {
  const refs = `${A}\trefs/heads/main\n${B}\trefs/heads/rama\n`;
  assert.equal(revisionDelBack(refs, "rama"), B);
  assert.equal(revisionDelBack(refs, "otra"), A);
  assert.throws(() => revisionDelBack("", "rama"));
});

test("una prueba pedida que no corrió se nota", () => {
  const informe = { numTotalTests: 2, testResults: [{ name: "/r/src/a.test.ts", status: "failed", startTime: 0, endTime: 1500, assertionResults: [{ status: "failed", fullName: "caso", failureMessages: ["Error: x\nen y"] }] },
    { name: "/r/src/b.test.ts", status: "failed", message: "no carga", startTime: 0, endTime: 0, assertionResults: [] }] };
  const leido = leerInforme(informe, ["src/a.test.ts", "src/c.test.ts"], "/r");
  assert.deepEqual(leido.faltan, ["src/c.test.ts"]);
  assert.deepEqual(leido.fallas, [{ ruta: "src/a.test.ts", caso: "caso", mensaje: "Error: x" }, { ruta: "src/b.test.ts", caso: "no se pudo cargar", mensaje: "no carga" }]);
});

test("el informe local cuenta qué falló, dónde y lo que nadie prueba", () => {
  const pasos = [{ nombre: "Tipos", codigo: 1, segundos: 5, texto: "\n\x1b[31msrc/a.ts(1,2): error\x1b[0m\n" }];
  const vitest = { nombre: "Pruebas", codigo: 1, segundos: 70, casos: 3, faltan: [], texto: "", fallas: [{ ruta: "src/a.test.ts", caso: "suma", mensaje: "esperaba 2" }] };
  const texto = informar.final({ vitest, pasos, pruebas: ["src/a.test.ts"], seleccion: seleccion(), segundos: 75 });
  assert.match(informar.final({ vitest, pasos, pruebas: [], seleccion: seleccion(), segundos: 119.6 }), /Tardó 2 min 0 s\./);
  for (const parte of [/FALLÓ {2}Tipos: 5 s/, / {4}src\/a\.ts\(1,2\): error/, /src\/a\.test\.ts: suma/, /ninguna prueba mira[\s\S]*src\/x\.ts/, /No está para subir\. Tardó 1 min 15 s\./]) assert.match(texto, parte);
  assert.match(informar.final({ vitest, pasos, pruebas: [], seleccion: seleccion({ sube: 9 }), segundos: 1 }), /GitHub corre además 9 .*\n\nQuedan 1 /);
  assert.match(informar.final({ vitest: { ...vitest, codigo: 0, fallas: [], inestables: ["src/a.test.ts"] }, pasos: [], pruebas: [], seleccion: seleccion(), segundos: 1 }), /pasaron solas[\s\S]*Listo para subir/);
});

test("tipos, lint, reglas y contratos van siempre; el paquete y el arnés, cuando los tocan", () => {
  const nombres = (...cambios) => pasosPara({ base: A, arbol: B, cambios }).map((p) => p.nombre);
  const fijos = ["Tipos", "Lint", "Reglas del cambio", "Contratos generados"];
  assert.deepEqual(nombres("src/a.ts"), fijos);
  assert.deepEqual(nombres("src/index.css"), [...fijos, "Paquete y su tamaño"]);
  assert.deepEqual(nombres(".github/workflows/ci.yml"), [...fijos, "Arnés y CI"]);
  assert.deepEqual(pasosPara({ base: A, arbol: B, cambios: ["scripts/capturar-etapa.mjs", "scripts/tocado/grafo.mjs"] }).sueltas, ["scripts/capturar-etapa.test.mjs"]);
});
