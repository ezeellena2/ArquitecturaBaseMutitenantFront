import assert from "node:assert/strict";
import { test } from "node:test";
import { armarPlan, decidir, maximoDePartes, resumen, revisionDelBack } from "./alcance.mjs";
import { queHacer } from "./aviso.mjs";
import { veredicto } from "./cierre.mjs";
import { baseDeMain, buscarConstancia } from "./constancia.mjs";
import { calcularHuella, loQueMira } from "./huella.mjs";
import { informar, pasosPara } from "./informe.mjs";
import { leerInforme } from "./probar.mjs";

const A = "a".repeat(40), B = "b".repeat(40);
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

const push = (opciones) => decidir({ evento: "push", anterior: A, buscar: async () => undefined, baseMain: async () => ({ base: A, rojo: false }), ...opciones });

test("un push a main saltea lo que ya pasó en su PR y, ante una duda, prueba", async () => {
  assert.equal((await push({ buscar: async () => "enlace" })).tipo, "nada");
  assert.deepEqual([(await push()).tipo, (await push()).base], ["seleccion", A]);
  const avisos = [];
  const sinRed = await push({ buscar: async () => { throw new Error("503"); }, avisar: (m) => avisos.push(m) });
  assert.deepEqual([sinRed.tipo, sinRed.base, avisos.length], ["seleccion", A, 1]);
  assert.equal((await push({ buscar: async () => "enlace", baseMain: async () => { throw new Error("503"); } })).tipo, "seleccion");
  assert.equal((await push({ anterior: "0".repeat(40) })).tipo, "completa");
});

test("si main venía en rojo no se saltea nada y se compara contra el último verde", async () => {
  const rojo = await push({ buscar: async () => "enlace", baseMain: async () => ({ base: B, rojo: true }) });
  assert.deepEqual([rojo.tipo, rojo.base], ["seleccion", B]);
  assert.equal((await push({ baseMain: async () => ({ base: undefined, rojo: true }) })).tipo, "completa");
  const api = (previas) => async (ruta) => ({ workflow_runs: ruta.includes("head_sha") ? previas : [{ event: "push", head_sha: B }] });
  const cerrada = (conclusion, event = "push") => ({ status: "completed", conclusion, event });
  assert.deepEqual(await baseDeMain(api([cerrada("success"), cerrada("failure", "schedule")]), A), { base: B, rojo: true });
  assert.deepEqual(await baseDeMain(api([cerrada("success"), cerrada("failure", "pull_request")]), A), { base: A, rojo: false });
  assert.deepEqual(await baseDeMain(api([{ status: "in_progress", conclusion: null, event: "push" }]), A), { base: A, rojo: false });
});

test("la noche corre todo solo si main cambió, y a mano corre siempre", async () => {
  const con = { buscar: async () => "enlace", baseMain: async () => { throw new Error("no corresponde"); } };
  assert.equal((await decidir({ evento: "schedule", ...con })).tipo, "nada");
  assert.equal((await decidir({ evento: "schedule", ...con, buscar: async () => undefined })).tipo, "completa");
  assert.equal((await decidir({ evento: "workflow_dispatch", ...con })).tipo, "completa");
  assert.deepEqual(await decidir({ evento: "pull_request", ...con }), { tipo: "seleccion", base: "HEAD^1", motivo: "Lo que cambia el PR contra main." });
});

const seleccion = (cambios = {}) => ({ completa: null, todas: ["a", "b", "c", "d"], siempre: ["a"], elegidas: ["a", "b"], quedan: 1, sinPrueba: ["src/x.ts"], ...cambios });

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
  assert.match(texto, /Quedan 1 relacionadas/);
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

test("el aviso se abre una vez, suma las siguientes y lo cierra solo quien puede", () => {
  const datos = { completa: false, commit: A, ultimo: A, corrida: "enlace" };
  assert.equal(queHacer({ ...datos, resultado: "failure" }).accion, "abrir");
  assert.equal(queHacer({ ...datos, resultado: "failure", abierto: { texto: "" } }).accion, "comentar");
  assert.equal(queHacer({ ...datos, resultado: "success", abierto: { texto: "" } }).accion, "cerrar");
  assert.equal(queHacer({ ...datos, resultado: "success" }), undefined);
  assert.equal(queHacer({ ...datos, resultado: "success", ultimo: B, abierto: { texto: "" } }), undefined);
  const deNoche = { texto: queHacer({ ...datos, completa: true, resultado: "failure" }).texto };
  assert.equal(queHacer({ ...datos, resultado: "success", abierto: deNoche }), undefined);
  assert.equal(queHacer({ ...datos, completa: true, resultado: "success", abierto: deNoche }).accion, "cerrar");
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
