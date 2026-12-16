import assert from "node:assert/strict";
import { test } from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { controlar, revisarCambio } from "./cambio.mjs";

const pagina = "src/areas/business/roles/pages/RolesPage.tsx";
const prueba = pagina.replace(".tsx", ".test.tsx");
const archivo = (ruta, texto, antes = "") => ({ ruta, texto, antes });
const temas = (...archivos) => revisarCambio(".", archivos).map(h => [h.tema, h.aviso]);

test("controles por ficha, incluso con llamadas partidas y rutas relativas", () => {
  const cubiertas = new Set(["duplicacion"]);
  for (const [tema, texto, ruta = pagina, aviso = false] of [
    ["datos-y-api", "window.fetch(\n url)"],
    ["datos-y-api", "localStorage.setItem('token', valor)"],
    ["datos-y-api", "useQuery({ refetchInterval: 5000 })"],
    ["errores", "if (error.detail.includes('falló')) volver()"],
    ["errores", "throw new ApiError(400, body)"],
    ["formatos", "precio.toFixed(2)"],
    ["formatos", "new Date()"],
    ["telefonos", '<Input type="tel" />'],
    ["formularios", "<TextField maxLength={12} />"],
    ["paginado-y-listados", "useInfiniteQuery({})"],
    ["textos-y-traducciones", "<Button>Guardar</Button>"],
    ["estructura-y-features", 'import { a } from "../../users/lib"'],
    ["estructura-y-features", 'export * from "@/modules/forms/api"', "src/modules/chat/lib.ts"],
    ["personal", 'import { x } from "@/areas/business/roles/api"', "src/areas/personal/home/a.ts"],
    ["accesos-y-permisos", 'user.roles.includes("Admin")'],
    ["pantallas-y-ui", 'import { Tabs } from "@/shared/ui/tabs"'],
    ["accesibilidad", "<div onClick={guardar} />"],
    ["responsive", '<DataTable columns={[{ id: "id" }]} />'],
    ["tests", 'it.only("prueba", fn)', "src/a.test.ts"],
    ["tests", 'describe.skip("grupo", fn)', "src/a.test.ts"],
    ["tests", "await new Promise(resolve => setTimeout(resolve, 140))", "src/a.test.ts", true],
  ]) {
    assert.deepEqual(temas(archivo(ruta, texto)), [[tema, aviso]], texto);
    cubiertas.add(tema);
  }
  const fichas = readdirSync(new URL("../../docs/rules/",import.meta.url))
    .filter(f=>f.endsWith(".md") && f!=="README.md").map(f=>f.slice(0,-3));
  assert.deepEqual(cubiertas, new Set(fichas));
});

test("listas de referencia y banderas de teléfono sin confundir opciones locales con catálogos", () => {
  for (const codigo of ['const currencies = ["ARS","USD"]','const countries = [{code:"AR"},{code:"BR"}]',
    'const cultures = ["es-AR","en-US"]','<TimeZoneSelect options={["America/Lima"]} />',
    'const taxIdTypes = ["AR-CUIT"]'])
    assert.deepEqual(temas(archivo(pagina,codigo)),[["formatos",true]],codigo);
  const tel = "src/shared/phone/CountryFlag.tsx";
  assert.deepEqual(temas(archivo(tel,'const flag = "🇦🇷"')),[["telefonos",false]]);
  assert.deepEqual(temas(archivo(pagina,'<PhoneField prefix="🇦🇷" />')),[["telefonos",false]]);
  assert.deepEqual(temas(archivo(pagina,'<PhoneField prefix={"🇦🇷"} />')),[["telefonos",false]]);
  const texto = 'const countries = [\n"AR",\n"BR"\n];\nrender()';
  assert.deepEqual(revisarCambio(".",[{ruta:pagina,texto,lineas:new Set([3])}]).map(h=>h.linea),[3]);
  assert.deepEqual(revisarCambio(".",[{ruta:pagina,texto,lineas:new Set([5])}]),[]);
  for (const codigo of ['const status = ["OK","NO"]','const codes = ["a","b"]',
    'const countries = data.countries','const currencies = [preferred, ...all]','const reaction = "🇦🇷"'])
    assert.deepEqual(temas(archivo(pagina,codigo)),[]);
  assert.deepEqual(temas(archivo(tel,'// 🇦🇷\nconst flag = <Flag code={code} />')),[]);
});

test("selector oculto avisa y EventSource con token explícito frena sin mostrarlo", () => {
  for (const valor of ["useResourceOptions(options)", "useResourceOptions(options, true)"])
    assert.deepEqual(temas(archivo(pagina,"function Panel({open}) { return "+valor+" }")),[["paginado-y-listados",true]]);
  for (const valor of ['new EventSource("/api?access_token=privado")',
    'new window.EventSource("/api?x=1&token=" + secret)',
    'new EventSource(`/api?accessToken=${key}`)']) {
    const salida = revisarCambio(".",[archivo(pagina,valor)]);
    assert.deepEqual(salida.map(h=>[h.tema,h.aviso]),[["datos-y-api",false]]);
    assert.doesNotMatch(JSON.stringify(salida),/privado|secret/);
  }
  for (const codigo of ['useResourceOptions(options)', 'useResourceOptions(options, canRead && open)',
    'new EventSource("/api?pageToken=cursor")','new EventSource(url, {withCredentials:true})',
    'const example = "new EventSource(url?token=ejemplo)"'])
    assert.deepEqual(temas(archivo(pagina,codigo)),[]);
  const texto = 'function Panel({open}) {\nuseResourceOptions(options)\nreturn null\n}';
  assert.deepEqual(revisarCambio(".",[{ruta:pagina,texto,lineas:new Set([3])}]),[]);
});

test("excluye literales, comentarios, piezas compartidas, tests y generados según el caso", () => {
  assert.deepEqual(temas(
    archivo(pagina, '// fetch(url)\nconst a = "new Date()"; useQuery({refetchInterval:false})'),
    archivo("src/shared/api/httpClient.ts", "fetch(url)"),
    archivo("src/shared/time/serverClock.ts", "new Date()"),
    archivo("src/shared/ui/fields/PhoneField.tsx", '<Input type="tel" />'),
    archivo("src/shared/ui/Page.tsx", 'import { Tabs } from "./tabs"'),
    archivo("src/shared/hooks/useCursorList.ts", "useInfiniteQuery({})"),
    archivo("src/shared/api/generated/schema.d.ts", "fetch(url)"),
    archivo("src/a.test.ts", 'it.skipIf(env)("a", () => fetch(url))'),
    archivo(pagina, '<DataTable columns={[{ mobile: "primary" }]} />'),
    archivo(pagina, '<Button>{t("save")}</Button>'),
    archivo(pagina, "import x from '../lib'"),
  ), []);
});

test("axe se exige al crear o quitar el control en el archivo de pantalla", () => {
  const bien = "expect(await axe(container)).toHaveNoViolations()";
  const mal = "// " + bien;
  assert.deepEqual(temas(archivo(prueba, bien)), []);
  assert.deepEqual(temas(archivo(prueba, mal)), [["accesibilidad", false]]);
  assert.deepEqual(temas(archivo(prueba, "otra()", bien)), [["accesibilidad", false]]);
  assert.deepEqual(temas(archivo(prueba, "otra()", "vieja()")), []);
});

test("una copia de 100 tokens requiere dos tramos del cambio y excluye imports y pruebas", () => {
  const bloque = Array.from({length:20}, (_, i) => "const v"+i+" = "+i+";").join("\n");
  const a = archivo("src/a.ts", bloque);
  assert.deepEqual(temas(a, archivo("src/b.ts", bloque)), [["duplicacion", false]]);
  assert.deepEqual(temas(a, archivo("src/b.test.ts", bloque)), []);
  const imports = Array.from({length:30}, (_, i) => "import 'lib"+i+"';").join("\n");
  assert.deepEqual(temas(archivo("src/a.ts", imports), archivo("src/b.ts", imports)), []);
});

test("en el recorrido real avisa por respuestas simuladas y respeta la red real y los tests del runner", () => {
  const json = "await route.fulfill({json: {ok: true}})";
  for (const ruta of ["scripts/test-e2e-real.test.mjs","scripts/test-e2e-real-login.mjs",
    "scripts/recorrido-usuario.mjs","scripts/e2e/mcp.mjs","scripts/e2e-completo-login.mjs"]) {
    assert.deepEqual(temas(archivo(ruta,json)), [["tests",true]]);
    assert.deepEqual(temas(archivo(ruta,"import x from '../test/helpers.mjs';\n"+json)), [["tests",true]]);
    assert.deepEqual(temas(archivo(ruta,"await page.routeFromHAR(path)")), [["tests",true]]);
    assert.deepEqual(temas(archivo(ruta,"await route.fulfill({response, body: otro})")), [["tests",true]]);
    assert.deepEqual(temas(archivo(ruta,"// "+json+"\nawait route.fulfill({ response }); route.abort(); route.continue();")), []);
    assert.deepEqual(temas(archivo(ruta,'await route.fulfill({contentType: "text/html; charset=utf-8", body: vista})')), []);
  }
  for (const ruta of ["scripts/recorrido-usuario.test.mjs","scripts/test-e2e-real-ui.test.mjs","scripts/capturar.mjs"])
    assert.deepEqual(temas(archivo(ruta,json)), []);
});

test("solo inspecciona las llamadas preparadas del recorrido y la misma versión en CI", t => {
  const {dir, guardar, commit} = repo(t);
  const ruta = "scripts/recorrido-usuario-login.mjs";
  const deuda = "await route.fulfill({json: datos})";
  guardar(ruta,deuda);
  commit();
  guardar(ruta,deuda+"\nawait page.routeFromHAR(path)");
  guardar(ruta,"",false);
  const salida = controlar(dir);
  assert.deepEqual(salida.map(h=>[h.tema,h.linea,h.aviso]), [["tests",2,true]]);
  commit();
  assert.deepEqual(controlar(dir,"HEAD"),salida);
});

function repo(t) {
  const dir = mkdtempSync(join(tmpdir(), "reglas-front-"));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  const git = (...args) => execFileSync("git", args, { cwd: dir });
  const guardar = (ruta, texto, preparar = true) => {
    mkdirSync(dirname(join(dir, ruta)), {recursive:true});
    writeFileSync(join(dir, ruta), texto+"\n");
    if (preparar) git("add", "--", ruta);
  };
  git("init", "-q");
  const commit = () => git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "commit", "-qm", "prueba");
  return {dir, guardar, commit, git};
}

test("usa el índice y el primer padre, ignora deudas y detecta retiros sin altas", t => {
  const {dir, guardar, commit} = repo(t);
  guardar(pagina, "fetch(viejo)");
  guardar(prueba, "it('ok', fn)\nexpect(await axe(container)).toHaveNoViolations()");
  commit();
  guardar(pagina, "fetch(viejo)\nfetch(nuevo)");
  guardar(pagina, "limpio()", false);
  guardar(prueba, "it('ok', fn)");
  const salida = controlar(dir);
  assert.deepEqual(salida.map(h => [h.tema,h.linea]), [["accesibilidad",1],["datos-y-api",2]]);
  commit();
  assert.deepEqual(controlar(dir,"HEAD"), salida);
  assert.deepEqual(controlar(dir), []);
});

test("compara claves tocadas en el mismo corte, incluidos módulos y bajas", t => {
  const {dir, guardar, commit, git} = repo(t);
  const es = "src/modules/chat/locales/es/chat.json", en = es.replace("/es/", "/en/");
  guardar(es, '{"vieja":"v","a":"a"}');
  guardar(en, '{"a":"a"}');
  commit();
  guardar(es, '{"vieja":"v","a":"a","n":{"b":"b"}}');
  guardar(en, '{"a":"a","n":{"b":"b"}}', false);
  assert.deepEqual(controlar(dir).map(h=>h.tema), ["textos-y-traducciones"]);
  git("add", "--", en);
  assert.deepEqual(controlar(dir), []);
  commit();
  git("rm", "-q", en);
  const baja = controlar(dir);
  assert.ok(baja.length);
  commit();
  guardar(en, '{"a":"a","n":{"b":"b"}}');
  assert.deepEqual(controlar(dir,"HEAD"), baja);
});

test("una reserva usa la traducción de HEAD, ignora el índice ajeno e incluye archivos sin preparar", t => {
  const {dir, guardar, commit, git} = repo(t);
  const es = "src/locales/es/common.json", en = es.replace("/es/", "/en/");
  guardar(es, '{"a":"a"}');
  guardar(en, '{"a":"a"}');
  guardar(pagina, "fetch(viejo)");
  commit();
  guardar(en, '{"a":"a","b":"b"}');
  guardar(es, '{"a":"a","b":"b"}',false);
  guardar(pagina, "fetch(viejo)\nfetch(nuevo)",false);
  const cambio = ruta => ({ruta, diff:git("diff","-U9999999","HEAD","--",ruta).toString()});
  const salida = revisarCambio(dir,[cambio(es),cambio(pagina),archivo("src/nuevo.ts","fetch(url)")]);
  assert.deepEqual(salida.map(h=>[h.ruta,h.linea]),[[pagina,2],["src/nuevo.ts",1],[es,1]]);
  assert.deepEqual(revisarCambio(dir,[cambio(es),cambio(en)]),[]);
});
