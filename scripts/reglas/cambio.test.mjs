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

test("el cierre de Sonner queda en el aislamiento común y no en otro afterEach", () => {
  const ruta = "src/ejemplo.test.tsx";
  for (const cierre of ["afterEach(() => dismissToast());", "afterEach(() => {\n  toast.dismiss();\n});",
    "afterEach(dismissToast);", "afterEach(toast.dismiss);"]) {
    assert.deepEqual(temas(archivo(ruta,cierre)), [["tests",false]],cierre);
  }
  assert.deepEqual(temas(archivo(ruta,'it("cierra", () => toast.dismiss());\nafterEach(() => vi.restoreAllMocks());')), []);
  assert.deepEqual(temas({...archivo(ruta,"afterEach(() => dismissToast());\nconst n = 2;"),lineas:new Set([2])}), []);
});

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

test("paridad de claves anidadas, variables y vocabulario solo en los valores cambiados", t => {
  const {dir, guardar, commit, git} = repo(t);
  const es = "src/modules/whatsapp/locales/es/enums/chats.json", en = es.replace("/es/", "/en/");
  const par = (a,b) => [archivo(es, JSON.stringify({k:a})),archivo(en, JSON.stringify({k:b}))];
  assert.deepEqual(temas(...par("{{nombre}} de {{org.id}}","{{ org.id }}: {{nombre}} {{nombre}}")), []);
  assert.deepEqual(temas(...par("Hola {{nombre}}","Hello")), [["textos-y-traducciones",false]]);
  assert.deepEqual(temas(...par("Eliminar","Delete")), [["textos-y-traducciones",false]]);
  assert.deepEqual(temas(...par("Activar","Activate")), []);
  assert.deepEqual(temas(...par("Reactivar","Tenant")), [["textos-y-traducciones",false]]);
  guardar(es,'{"vieja":"Eliminar","a":"{{n}}"}');
  guardar(en,'{"vieja":"Delete","a":"{{n}}"}');
  commit();
  guardar(es,'{"vieja":"Eliminar","a":"{{n}}","b":"Hola {{persona}}"}');
  guardar(en,'{"vieja":"Delete","a":"{{n}}","b":"Hello {{persona}}"}',false);
  assert.equal(controlar(dir).length,1);
  git("add","--",en);
  assert.deepEqual(controlar(dir),[]);
  commit();
  guardar(en,'{"vieja":"Delete","a":"{{n}}","b":"Hello {{user}}"}');
  const alerta = controlar(dir);
  assert.equal(alerta.length,1);
  assert.match(alerta[0].real,/variables/i);
  commit();
  assert.deepEqual(controlar(dir,"HEAD"),alerta);
  git("rm","-q",en);
  assert.equal(controlar(dir).length,3);
});

test("permisos de me y almacenamiento de sesión con las excepciones de ingreso", () => {
  for (const code of ["me?.permissions?.includes(key)", "if (user.permissions) return ok", "session.user.permissions.some(fn)"])
    assert.deepEqual(temas(archivo(pagina,code)), [["accesos-y-permisos",true]],code);
  assert.deepEqual(temas(archivo(pagina,"role.permissions.includes(k); me.effectivePermissions.organization.includes(k)")),[]);
  const sesion = "window.sessionStorage.setItem(key, value)";
  assert.deepEqual(temas(archivo(pagina,sesion)), [["datos-y-api",false]]);
  for (const ruta of ["src/auth/authConfig.ts","src/areas/public/auth/lib/loginEmail.ts","src/shared/hooks/safeStorage.ts","src/test/datos.ts"])
    assert.deepEqual(temas(archivo(ruta,sesion)), []);
});

test("pantallas fuera de pages, renombres, axe omitido y snapshots de pantalla", () => {
  const ruta = "src/modules/forms/settings/FormSettingsPage.test.tsx";
  const carga = "mountForms(me, ruta);";
  const axe = "expect(await axe(container)).toHaveNoViolations()";
  assert.deepEqual(temas(archivo(ruta,carga)), [["accesibilidad",false]]);
  assert.deepEqual(temas(archivo(ruta,carga, carga+axe)), [["accesibilidad",false]]);
  assert.deepEqual(temas(archivo(ruta,carga+axe)), []);
  assert.deepEqual(temas(archivo(ruta,carga+"// "+axe)), [["accesibilidad",false]]);
  assert.ok(temas(archivo(ruta,carga+"it.skip('axe',async()=>{"+axe+"})")).some(([tema])=>tema==="accesibilidad"));
  assert.deepEqual(temas(archivo("src/shared/hooks/useEditPage.test.tsx","renderHook(useEditPage)")), []);
  for (const obj of ["document.body","container","app.container","asFragment()"])
    assert.deepEqual(temas(archivo("src/a.test.tsx","expect("+obj+").toMatchSnapshot()")), [["tests",true]]);
  assert.deepEqual(temas(archivo("src/a.test.tsx","expect(dto).toMatchInlineSnapshot()")),[]);
});

test("columnas estáticas de módulos y áreas, sin confundir partes dinámicas ni opciones", () => {
  const ruta = "src/modules/forms/columns.tsx";
  const col = '{id:"name",header:t("k"),type:"text",mobile:"primary",cell:r=>r}';
  for (const code of ['export const columns = [{id:"a",mobile:"status"}]',
    'export function createAColumns(t){return ['+col+','+col+']}'])
    assert.deepEqual(temas(archivo(ruta,code)), [["responsive",false]],code);
  for (const code of ["export const columns=["+col+"]","const options=[{id:1}]",
    "const columns = [...dynamic, {id:1}]", "const columns = [{id:1,mobile:role}]"])
    assert.deepEqual(temas(archivo(ruta,code)),[]);
});

test("errores por código, límites del contrato y atajos de tipado", () => {
  for (const code of ['if (error.detail === text) x()', 'if (text !== caught.problem?.title) x()',
    'switch (failure.message) {}', 'toast(err.traceId)', 'e.code === "General.ConcurrencyConflict"'])
    assert.deepEqual(temas(archivo(pagina,code)),[["errores",false]],code);
  assert.deepEqual(temas(archivo("src/shared/api/queryClient.ts",'e.traceId; e.code === "General.ConcurrencyConflict"'),
    archivo(pagina,"fieldState.error.message; toast(error.detail); user.title === t(key)")),[]);
  for (const code of ['<Input maxLength="12"/>','z.string().max(12)','z.number().max((-1))'])
    assert.deepEqual(temas(archivo(pagina,code)),[["formularios",false]],code);
  assert.deepEqual(temas(archivo(pagina,"Math.max(3, x); z.string().max(validationConstraints.name.max)")),[]);
  for (const code of ["// @ts-ignore\nfn()", "data as any"])
    assert.deepEqual(temas(archivo(pagina,code)),[["estructura-y-features",false]]);
  assert.deepEqual(temas(archivo(pagina,'const a = "as any"; const b = "// @ts-ignore"; const c = x as const')),[]);
});

test("Intl y atributos visibles distinguen claves de traducciones y nombres técnicos", () => {
  assert.deepEqual(temas(archivo(pagina,'new Intl.NumberFormat(locale)')), [["formatos",false]]);
  assert.deepEqual(temas(archivo("src/shared/time/clock.ts","new Intl.DateTimeFormat()")),[]);
  assert.deepEqual(temas(archivo(pagina,'<Icon aria-label="Cerrar menú" title={on ? "Abrir" : t("a")} />')),
    [["textos-y-traducciones",false],["textos-y-traducciones",false]]);
  assert.deepEqual(temas(archivo(pagina,'<Input label={t("Guardar")} placeholder="XXXX-XXXX" title="OrganizationUserState"/>')),[]);
});

test("la línea base, el umbral y el techo se comparan con la versión anterior", t => {
  const {dir, guardar, commit} = repo(t);
  const base = "src/test/duplicate-code-baseline.txt", detector = "src/test/duplicate-code.test.ts";
  guardar(base,"a | b | 150");
  guardar(detector,"const minimumTokens = 100;\nconst baselineCeiling = 150;");
  commit();
  guardar(base,"a | b | 125\nc | d | 12");
  guardar(detector,"const minimumTokens = 101;\nconst baselineCeiling = 160;");
  assert.deepEqual(controlar(dir).map(h=>h.tema),Array(3).fill("duplicacion"));
  guardar(base,"# comentario\nb | a | 120");
  guardar(detector,"const minimumTokens = 90;\nconst baselineCeiling = 120;");
  assert.deepEqual(controlar(dir),[]);
  guardar(base,"a | b | 151");
  assert.equal(controlar(dir).length,1);
});

test("un archivo nuevo o movido dice arriba para qué existe, y tocar uno viejo sin resumen avisa", t => {
  const {dir, guardar, commit, git} = repo(t);
  const carpeta = "src/areas/business/home/", lista = "src/test/file-summary-baseline.txt";
  const tarjeta = nombre => "export function "+nombre+"() { return null; }";
  const resumen = "/** Muestra el saldo sin esperar los movimientos. */\n";
  for (const nombre of ["Viejo","Movido","Ajeno"]) guardar(carpeta+nombre+".tsx",tarjeta(nombre));
  guardar(lista,["Viejo","Movido","Ajeno"].map(n=>carpeta+n+".tsx").join("\n"));
  assert.ok(!controlar(dir).some(h=>h.ruta === lista), "la lista puede nacer con lo que ya estaba");
  commit();
  guardar(carpeta+"Viejo.tsx",tarjeta("Viejo")+"\nconst filas = 3;");
  git("mv",carpeta+"Movido.tsx",carpeta+"Mudado.tsx");
  guardar(carpeta+"Nuevo.tsx","const filas = 3;\n"+tarjeta("Nuevo"));
  guardar(carpeta+"Explicado.tsx",resumen+tarjeta("Explicado"));
  guardar(carpeta+"tipos.ts","export interface Fila { id: string }");
  const hallazgos = () => controlar(dir).map(h=>[h.ruta.split("/").pop(),h.tema,h.aviso,h.linea]);
  const tema = "estructura-y-features";
  assert.deepEqual(hallazgos(),[["Mudado.tsx",tema,false,1],["Nuevo.tsx",tema,false,2],["Viejo.tsx",tema,true,1]]);

  // Sumarlos a la lista no alcanza: también se controla que la lista solo baje.
  guardar(lista,["Viejo","Mudado","Nuevo","Ajeno"].map(n=>carpeta+n+".tsx").join("\n"));
  assert.deepEqual(hallazgos().slice(3),[["file-summary-baseline.txt",tema,false,2],["file-summary-baseline.txt",tema,false,3]]);

  guardar(carpeta+"Viejo.tsx",resumen+tarjeta("Viejo"));
  guardar(carpeta+"Mudado.tsx",resumen+tarjeta("Mudado"));
  guardar(carpeta+"Nuevo.tsx",resumen+tarjeta("Nuevo"));
  guardar(lista,carpeta+"Ajeno.tsx");
  assert.deepEqual(hallazgos(),[]);
});

test("también revisa renombres de pantalla, bajas de primary y el detector rápido", t => {
  const {dir, guardar, commit, git} = repo(t);
  const carpeta = "src/modules/forms/settings/";
  const detector = "scripts/reglas/copias.mjs";
  guardar(carpeta+"Editor.test.tsx","render(<Editor/>)");
  guardar(carpeta+"columns.tsx",'const columns = [\n {id:"a",mobile:"primary"},\n {id:"b"}\n]');
  guardar(detector,"const minimo = 100, base = 1000003;");
  commit();
  git("mv",carpeta+"Editor.test.tsx",carpeta+"EditorPage.spec.tsx");
  guardar(carpeta+"columns.tsx",'const columns = [\n {id:"b"}\n]');
  guardar(detector,"const minimo = 101, base = 1000003;");
  const alertas = controlar(dir);
  assert.deepEqual(alertas.map(h=>h.tema).sort(),["accesibilidad","duplicacion","responsive"]);
  commit();
  assert.deepEqual(controlar(dir,"HEAD"),alertas);
  git("rm","-q",detector);
  assert.deepEqual(controlar(dir).map(h=>h.tema),["duplicacion"]);
});

test("ubica la variable que cambió en el mismo JSON y la directiva tras otra sentencia", () => {
  const es = "src/locales/es/common.json", en = es.replace("/es/", "/en/");
  const salida = revisarCambio(".",[
    archivo(es,'{\n "a":{"nombre":"A"},\n "b":{"nombre":"B {{x}}"}\n}'),
    archivo(en,'{"a":{"nombre":"A"},"b":{"nombre":"B"}}'),
    archivo(pagina,"x()\n// @ts-ignore\ny()"),
  ]);
  assert.deepEqual(salida.map(h=>[h.tema,h.linea]),[["estructura-y-features",2],["textos-y-traducciones",3]]);
});

test("las reglas adicionales dejan intactas las líneas heredadas", () => {
  const texto = "// @ts-ignore\nconst x = y as any;\nme.permissions.includes(k);\nnew Intl.NumberFormat();\nconst a = 1";
  assert.deepEqual(revisarCambio(".",[{ruta:pagina,texto,antes:texto,lineas:new Set([5])}]),[]);
});

test("revisión · foco de controles sin reemplazo local", () => {
  for (const texto of ['<button className="focus:outline-none" />','<Input style={{outline:0}} />',
    '<a href={url} style={{outline:"none"}}/>'])
    assert.deepEqual(temas(archivo(pagina,texto)),[["accesibilidad",true]],texto);
  for (const texto of ['<button className="outline-none focus-visible:ring-2" />',
    '<div tabIndex={-1} className="outline-none" />','<button className="outline-none focus:ring-0 focus:outline-2" />',
    '<main className="outline-none"/>','<button style={{outline:"none",boxShadow:halo}}/>'])
    assert.deepEqual(temas(archivo(pagina,texto)),[],texto);
});

test("revisión · errores de escritura, sin confundir preferencias y cancelaciones", () => {
  for (const texto of ['try {await saveRole(data)} catch {}','try { await edit.mutateAsync(dto) } catch (error) { /* pendiente */ }',
    'api.post(path,data).catch(()=>{})','await api.put(path,dto).catch(() => undefined)'])
    assert.deepEqual(temas(archivo(pagina,texto)),[["errores",true]],texto);
  for (const texto of ['try {await save()} catch (e) {if (!cancelled(e)) throw e}',
    'try {await api.get(path)} catch {}','try {const f = () => save()} catch {}',
    'try {safeStorageSet(key,value)} catch {}','cancel().catch(()=>undefined)','save().catch(showError)'])
    assert.deepEqual(temas(archivo(pagina,texto)),[],texto);
});

test("revisión · un componente local tiene que devolver JSX y montarse dentro de otro", () => {
  for (const texto of [
    'function View(){function Form(){return <input/>} return <Form/>}',
    'const View=()=>{const Form=()=> <input/>;return <div><Form></Form></div>}',
    'function View(){const Row=({x})=> x ? <span/> : null;return rows.map(x=><Row x={x}/>)}'])
    assert.deepEqual(temas(archivo(pagina,texto)),[["estructura-y-features",true]],texto);
  for (const texto of ['const Form=()=> <input/>; function View(){return <Form/>}',
    'function View(){const render=()=> <input/>;return render()}',
    'function View(){const Row=()=> <span/>;return <Table Row={Row}/>}','function View(){const A=()=>42;return <A/>}'])
    assert.deepEqual(temas(archivo(pagina,texto)),[],texto);
});

test("revisión · primitivas y leyendas que ya rechaza Vitest", () => {
  assert.deepEqual(temas(archivo(pagina,'import { Dialog } from "@radix-ui/react-dialog"')),
    [["pantallas-y-ui",false]]);
  assert.deepEqual(temas(archivo(pagina,'const dialog = import("vaul")')), [["pantallas-y-ui",false]]);
  for (const texto of ['<FormField hint={hint}/>','<Section description={text}/>','<Page description={t("d")} />'])
    assert.deepEqual(temas(archivo(pagina,texto)),[["textos-y-traducciones",false]]);
  assert.deepEqual(temas(archivo("src/shared/ui/Dialog.tsx",'import * as D from "radix-ui"'),
    archivo(pagina,'<FormField help={text}/>' ),archivo(pagina,'<Dialog description={text}/>')),[]);
});

test("revisión · alcance de pedidos privados de Personal y de módulos", () => {
  for (const ruta of ["src/areas/personal/account/api/account.ts","src/modules/chat/personal/api/chats.ts"]) {
    for (const texto of ['api.put(path,{tenantId})','api.post<T>(url,{tenant_id: id})',
      'api.get(`/api/me/chats?tenant=${id}`)', 'api.get(withQuery(base, { tenantId: org }))'])
      assert.deepEqual(temas(archivo(ruta,texto)),[["personal",true]],texto);
    for (const texto of ['switchAccess({access:"business",tenantId})','api.post(path,{destinationTenantId:id})',
      'api.get(path,{signal})','navigate("/org?tenant=abc")','const data = {tenantId}'])
      assert.deepEqual(temas(archivo(ruta,texto)),[],texto);
  }
  assert.deepEqual(temas(archivo("src/areas/platform/api.ts","api.put(path,{tenantId})")),[]);
});

test("revisión · test id solo como destino de una interacción", () => {
  const ruta = "src/panel.test.tsx";
  for (const texto of ['await user.click(screen.getByTestId("ok"))','fireEvent.change(within(form).getByTestId("a"), e)',
    'getByTestId("guardar").focus()'])
    assert.deepEqual(temas(archivo(ruta,texto)),[["tests",true]],texto);
  for (const texto of ['expect(screen.getByTestId("location")).toHaveTextContent(id)',
    'user.click(screen.getByRole("button"))','const panel = screen.getByTestId("panel")'])
    assert.deepEqual(temas(archivo(ruta,texto)),[],texto);
});

test("revisión · dos traducciones que forman una frase", () => {
  for (const texto of ['t("a") + " " + t("b")','t("a") + t("b")', '`${t("a")} ${i18n.t("b")}`'])
    assert.deepEqual(temas(archivo(pagina,texto)),[["textos-y-traducciones",true]],texto);
  for (const texto of ['t("a",{name})','t("a") + " · " + t("b")','`${t("a")} / ${t("b")}`',
    't("a") + id','[t("a"),t("b")]','fmt.t("a") + fmt.t("b")'])
    assert.deepEqual(temas(archivo(pagina,texto)),[],texto);
});

test("revisión · los avisos no se arrastran al cambiar contenido ajeno", () => {
  const casos = [
    ['api.post(path, {\n  name: input\n}).catch(()=>{})',2],
    ['const ui = <button className="outline-none"\n onClick={close} />',2],
    ['function View(){\n const Row=()=> <span/>;\n const fresh=4;\n return <Row/>\n}',3],
    ['await user.click(\n screen.getByTestId("save")\n)',1,"src/ui.test.tsx"],
    ['api.put(path,{\n tenantId,\n name\n})',3,"src/areas/personal/profile.ts"],
    ['const s = `${t("a")} ${t("b")}\n ${user.name}`',2],
  ];
  for (const [texto,linea,ruta=pagina] of casos)
    assert.deepEqual(revisarCambio(".",[{ruta,texto,antes:texto,lineas:new Set([linea])}]),[],texto);
});

test("revisión · solo líneas preparadas, incluso al borrar el manejo de un error", t => {
  const {dir,guardar,commit} = repo(t);
  const base = '/** Muestra el error que llega al guardar. */ function View(){\n const Part=()=> <div/>;\n return <Part/>\n}\ntry {await save()} catch {\n';
  guardar(pagina,base+' showError()\n}\nconst a = 1;');
  commit();
  guardar(pagina,base+'}\nconst a = 2;');
  guardar(pagina,base+' showError()\n}\nconst a = 2;',false);
  const cambios = controlar(dir);
  assert.deepEqual(cambios.map(h=>[h.tema,h.aviso,h.linea]),[["errores",true,6]]);
  commit();
  assert.deepEqual(controlar(dir,"HEAD"),cambios);
  guardar(pagina,base+'}\nconst a = 3;');
  assert.deepEqual(controlar(dir),[]);
});

test("una ficha nueva o con criterios modificados recuerda revisar el test y el arnés del cambio", t => {
  const {dir,guardar,commit,git} = repo(t);
  const ruta = "docs/rules/errores.md";
  const ficha = "# Ejemplo\n**Regla:** algo\n## Cómo se hace\n## Prohibido\n## Copiá de\n## Lo verifica\n## Detalle";
  const inicial = ficha.replace("## Copiá de","No repetir.\n## Copiá de");
  guardar(ruta,inicial);
  guardar("docs/rules/README.md","# Índice");
  const altas = controlar(dir);
  assert.deepEqual(altas.map(h=>[h.ruta,h.tema,h.aviso]),[[ruta,"tests",true]]);
  assert.match(altas[0].real,/test.*arnés.*Lo verifica/);
  commit();
  guardar(ruta,ficha);
  guardar(ruta,inicial,false);
  const salida = controlar(dir);
  assert.deepEqual(salida.map(h=>[h.ruta,h.linea]),[[ruta,5]]);
  commit();
  assert.deepEqual(controlar(dir,"HEAD"),salida);
  guardar(ruta,ficha.replace("## Detalle","Nueva prueba\n## Detalle"));
  assert.deepEqual(controlar(dir),[]);
  git("rm","-f",ruta);
  assert.deepEqual(controlar(dir),[]);
  assert.equal(revisarCambio(dir,[archivo(ruta,ficha)]).length,1);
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

test("el cambio del push incluye el primer commit y excluye la deuda anterior", t => {
  const {dir,guardar,commit} = repo(t);
  guardar(pagina, "fetch(viejo)");
  commit();
  guardar(pagina, "fetch(viejo)\nfetch(nuevo)");
  commit();
  guardar("nota.txt", "otro commit");
  commit();
  assert.deepEqual(controlar(dir,"HEAD"), []);
  assert.deepEqual(controlar(dir,"HEAD","HEAD~2").map(h=>h.linea), [2]);
});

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

test("contexto del asistente revisa la declaración de una pantalla modificada", () => {
  const texto = "export function RolesPage() {\n  return null;\n}";
  const avisos = a => revisarCambio(".",[a]).filter(h => h.real.includes("contexto del Asistente"));
  for (const fuente of [texto, "export const RolesPage = () => null;"]) {
    assert.match(avisos(archivo(pagina,fuente))[0].real,/identidad por canal/);
    assert.deepEqual(avisos(archivo(pagina,fuente)).map(h=>[h.tema,h.aviso,h.linea]),[["estructura-y-features",true,1]]);
  }
  assert.deepEqual(avisos({ruta:pagina,texto,antes:texto,lineas:new Set([2])}),[]);
  assert.deepEqual(avisos(archivo(prueba,texto)),[]);
  assert.deepEqual(avisos(archivo(pagina,"function helper() { return null; }")),[]);
});
