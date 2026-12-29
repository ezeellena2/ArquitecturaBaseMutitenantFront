import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { Script } from "node:vm";
import { contrast, findControlOverlaps, findCuts, findOverlaps, findTextOverlaps, findUnreadable, isBrokenWord, isErrorScreen, isRawKey, isToken } from "./controles-visuales.mjs";
import { clear, entryOf, list, markMissing, openings, options, plan, sheet, translator } from "./matriz-cierre.mjs";
import { accountOf, brandedApp, closureThemes } from "./prueba-usuarios.mjs";

test("cambia la respuesta de Empresa sin mezclar aperturas ni otros accesos", () => {
  const original = { userFixture: "business-admin", responses: [] };
  const brands = closureThemes.map(({ id }) => accountOf(brandedApp(original, id)).organizationBrand);
  assert.equal(new Set(brands.map(item => JSON.stringify(item))).size, 8);
  assert.equal(brands[0], null);
  assert.ok(brands.some(item => item?.font === "poppins"));
  assert.deepEqual(original.responses, []);
  for (const userFixture of ["consumer-empty", "platform-operator", "visual-unavailable-suspended"]) {
    const me = accountOf(brandedApp({ userFixture, responses: [] }, "amarillo"));
    assert.equal(me.organizationBrand, undefined);
  }
});

const word = (text, more = {}) => ({ word: text, lines: 2, width: 80, container: 40, hyphens: false, ...more });

test("completa el menú de carpetas en las galerías anteriores sin desplazar respuestas de la pantalla", () => {
  const { app } = entryOf(list.pantallas.find(s => s.id === "frm-editor"), 1440);
  const path = "/api/organization/forms/folders/menu";
  const first = brandedApp(app, "amarillo");
  expectMenu(first, { canManageFolders: false, folders: [] });
  const body = { canManageFolders: true, folders: [{ id: "carpeta-1" }] };
  app.responses.push({ method: "GET", path, status: 200, body });
  expectMenu(brandedApp(app, "negro"), body);
  function expectMenu({ responses }, expected) {
    assert.deepEqual(responses.filter(r => r.path === path), [{ method: "GET", path, status: 200, body: expected }]);
  }
});

test("avisa por una palabra partida sin guion o que entraba entera", () => {
  assert.equal(isBrokenWord(word("Reenviar", { lines: 3 })), true, "«Ree / nvi / ar» en una columna angosta");
  assert.equal(isBrokenWord(word("Organización,", { container: 200 })), true);
  assert.equal(isBrokenWord(word("1.250.000,00", { container: 200 })), true, "un monto que entraba entero");
  assert.equal(isBrokenWord(word("Reenviar", { lines: 1 })), false);
  assert.equal(isBrokenWord(word("Organizaciones", { hyphens: true })), false, "la cortó el navegador con guion");
  assert.equal(isBrokenWord(word("Organi\u00ADzaciones")), false);
});

test("no avisa por correos, enlaces, identificadores ni códigos más largos que su lugar", () => {
  for (const text of ["lucia.fernandez@delta.example", "https://delta.example/ayuda", "www.delta.example", "(delta.example)", "member_tomas", "VIS000123", "gpt4omini", "…efgh", "••••4521"]) {
    assert.equal(isToken(text), true, text);
    assert.equal(isBrokenWord(word(text)), false, text);
  }
  for (const text of ["Reenviar", "«Organización».", "2026", "15%"]) assert.equal(isToken(text), false, text);
  assert.equal(isBrokenWord(word("arquitecturabase", { whole: "soporte@arquitecturabase-ejemplo.com" })), false, "un pedazo de un correo");
  assert.equal(isBrokenWord(word("4111111111111111111")), false, "un número más largo que su contenedor");
});

const box = (x, y, width, height) => ({ x, y, width, height });
const text = (rect, more = {}) => ({ text: "Cobranza", rect, owners: [], layer: 0, ...more });
const control = (rect, more = {}) => ({ id: 0, name: "Subir", rect, layer: 0, clear: false, ...more });

test("avisa por un texto que pisa un botón de su misma fila", () => {
  assert.deepEqual(findOverlaps([text(box(10, 10, 100, 16))], [control(box(98.5, 4, 40, 28))]).map(o => [o.text, o.name, o.pixels]), [["Cobranza", "Subir", 12]]);
});

test("avisa por una unidad tapada por el campo de al lado y no por la que va adentro del campo", () => {
  const field = control(box(80, 0, 100, 36), { name: "Páginas", field: true });
  assert.equal(findOverlaps([text(box(0, 10, 100, 16))], [field]).length, 1);
  assert.deepEqual(findOverlaps([text(box(90, 10, 30, 16))], [field]), []);
});

test("avisa cuando un campo con borde tapa solo una parte del alto, y no cuando toca el aire de las letras", () => {
  const field = y => control(box(0, y, 100, 36), { name: "Nunca", solid: true });
  assert.deepEqual(findOverlaps([text(box(10, 100, 80, 16))], [field(72)]).map(o => o.name), ["Nunca"], "tapa la mitad de arriba");
  assert.deepEqual(findOverlaps([text(box(10, 100, 80, 16))], [field(67)]), [], "3 px de aire");
});

test("avisa por un texto encima de otro y no por dos renglones pegados", () => {
  const one = text(box(10, 10, 60, 16), { node: 1, text: "Obligatoria" });
  assert.deepEqual(findTextOverlaps([one, text(box(50, 12, 60, 16), { node: 2, text: "Opciones" })]).map(o => [o.text, o.name, o.pixels]), [["Obligatoria", "Opciones", 20]]);
  assert.equal(findTextOverlaps([text(box(305, 421.75, 45, 16), { node: 1 }), text(box(265.8, 431.5, 60, 16), { node: 2 })]).length, 1, "«Opciones» sobre «Obligat / oria»");
  assert.deepEqual(findTextOverlaps([one, text(box(10, 22, 60, 16), { node: 2 })]), [], "el renglón de abajo");
  assert.deepEqual(findTextOverlaps([one, text(box(10, 10, 60, 16), { node: 1 })]), [], "el mismo texto");
  assert.deepEqual(findTextOverlaps([one, text(box(10, 10, 60, 16), { node: 2, layer: 1 })]), [], "otra capa");
});

test("avisa por un botón encima de otro y no por el que va adentro de una fila o de un buscador", () => {
  const icon = (id, x, more = {}) => control(box(x, 0, 36, 36), { id, inside: [], name: "Botón " + id, ...more });
  assert.equal(findControlOverlaps([icon(1, 0), icon(2, 20)]).length, 1);
  assert.equal(findControlOverlaps([icon(1, 0), icon(2, 0)]).length, 1, "uno justo encima del otro");
  assert.deepEqual(findControlOverlaps([icon(1, 0), icon(2, 36)]), []);
  assert.deepEqual(findControlOverlaps([icon(1, 260), control(box(0, 0, 300, 36), { id: 2, inside: [] })]), [], "adentro de un buscador");
  assert.deepEqual(findControlOverlaps([icon(1, 0), icon(2, 20, { inside: [1] })]), []);
});

test("avisa por un texto que no se distingue del fondo", () => {
  assert.equal(Math.round(contrast([0, 0, 0], [255, 255, 255])), 21);
  const found = findUnreadable([{ text: "Igual", color: [255, 255, 255], background: [250, 250, 250] }, { text: "Gris", color: [120, 120, 120], background: [255, 255, 255] }, { text: "Sobre una foto", color: [255, 255, 255], background: null }]);
  assert.deepEqual(found.map(t => t.text), ["Igual"]);
});

test("no avisa por vecinos, renglones distintos, el propio botón, capas flotantes ni enlaces que cubren la fila", () => {
  const line = box(10, 10, 100, 16);
  assert.deepEqual(findOverlaps([text(line)], [control(box(109, 4, 40, 28))]), [], "se tocan");
  assert.deepEqual(findOverlaps([text(line)], [control(box(60, 22, 60, 28))]), [], "el renglón de abajo");
  assert.deepEqual(findOverlaps([text(line, { owners: [0] })], [control(box(0, 0, 140, 40))]), []);
  assert.deepEqual(findOverlaps([text(line)], [control(box(60, 4, 60, 28), { layer: 1 })]), []);
  assert.deepEqual(findOverlaps([text(line)], [control(box(0, 0, 300, 40), { clear: true })]), []);
});

test("lista lo que se corta a lo ancho y deja pasar los puntos suspensivos", () => {
  const cuts = findCuts({
    tables: [{ width: 597, container: 392, rect: box(0, 0, 392, 200) }],
    fields: [{ text: "Buscar por nombre o número", width: 170, container: 64 }, { text: "Buscar", width: 40, container: 64 }, { text: "Un texto largo", multiline: true, width: 300, container: 200 }, { text: "Escribí un mensaje", multiline: true, width: 100, container: 25 }],
    boxes: [{ text: "Hoy Ayer", width: 420, container: 300 }],
    texts: [{ text: "Cortado", by: "corta", lost: 14 }, { text: "Con puntos", by: "puntos", lost: 40 }, { text: "Pestañas", by: "desplaza", lost: 40 },
      { text: "A medias", byHeight: "corta", lostHeight: 6 }, { text: "Sigue abajo", byHeight: "desplaza", lostHeight: 6 }, { text: "Afuera", outside: 12 }],
  });
  assert.deepEqual(cuts.map(c => c.text), ["tabla", "Hoy Ayer", "Escribí un mensaje", "Buscar por nombre o número", "Cortado", "A medias", "Afuera"]);
});

test("avisa por una clave que quedó a la vista en lugar de su texto", () => {
  for (const text of ["library", "formsLibrary:categories", "navigation.administration"]) assert.equal(isRawKey(text), true, text);
  for (const text of ["Biblioteca", "Library", "Ventas", "hs", "since"]) assert.equal(isRawKey(text), false, text);
});

test("reconoce la pantalla de error en los dos idiomas", () => {
  assert.ok(isErrorScreen(["No pudimos abrir esta pantalla"]));
  assert.ok(isErrorScreen(["Usuarios", "We couldn't find this page"]));
  assert.equal(isErrorScreen(["Usuarios"]), undefined);
});

test("las muestras de Trabajos incluyen las respuestas de la pantalla elegida en los cuatro anchos", () => {
  const home = entryOf(list.pantallas.find(s => s.id === "trabajos-inicio"), 1440).app;
  assert.ok(home.responses.find(r => r.path === "/api/me").body.effectivePermissions.platform.includes("platform.jobs.read"));
  assert.ok(home.responses.some(r => r.path === "/api/platform/stuck-work"));
  for (const [id, route] of [["horarios", "scheduled-jobs"], ["historial", "scheduled-jobs/runs"],
    ["ficha", "scheduled-jobs/rate-limit.counter-cleanup"], ["funcion", "stuck-work"],
    ["trabados", "stuck-work"], ["tecnico", "stuck-work/technical"]]) {
    const screen = list.pantallas.find(s => s.id === "trabajos-" + id);
    assert.ok(screen, id);
    assert.equal(plan([screen]).length, 34);
    for (const width of [1440, 768, 390, 320]) {
      const { app } = entryOf(screen, width);
      assert.ok(app.responses.some(r => r.path === "/api/platform/" + route && r.status === 200), id);
      const me = app.responses.find(r => r.path === "/api/me").body;
      assert.ok(me.effectivePermissions.platform.includes("platform.assistant.use"));
      assert.ok(me.moduleCapabilities.some(c => c.key === "assistant" && c.available));
    }
  }
});

test("la lista no repite ids y cada pantalla apunta a un caso que existe", () => {
  const ids = [...list.pantallas, ...list.pendientes].map(s => s.id);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
  for (const screen of list.pantallas) {
    assert.match(screen.id, /^[a-z0-9-]+$/);
    assert.ok(screen.nombre && screen.area, screen.id);
    for (const width of screen.anchos ?? [1440, 390]) assert.match(entryOf(screen, width).app.path, /^\/src\/test\//, screen.id);
  }
  for (const item of list.pendientes) assert.ok(item.nombre && item.area && item.motivo, item.id);
});

test("en el teléfono usa la pareja del caso, y con otra ruta conserva las respuestas sin sus pasos", () => {
  assert.match(entryOf({ id: "x", caso: "base-12:usuarios-lista" }, 390).id, /^m-/);
  assert.equal(entryOf({ id: "x", caso: "base-12:usuarios-lista" }, 768).id, "usuarios-lista");
  const { app } = entryOf({ id: "x", caso: "8b:asistente-plat-bienvenida", ruta: "/plataforma/cuentas" }, 1440);
  assert.equal(new URL(app.path, "http://localhost").searchParams.get("route"), "/plataforma/cuentas");
  assert.deepEqual(app.actions, []);
  assert.ok(app.responses.some(r => r.path === "/api/platform/recoveries/paged"));
});

test("el Asistente se abre en el Inicio en la compu y en su pantalla en el teléfono, con los mismos pasos", () => {
  for (const [id, home, phone] of [["asistente-conversacion", "/org", "/org/asistente"], ["asistente-personal", "/", "/asistente"], ["asistente-plataforma", "/plataforma", "/plataforma/asistente"]]) {
    for (const [width, expected] of [[1440, home], [768, home], [390, phone]]) {
      const { app } = entryOf(list.pantallas.find(s => s.id === id), width);
      assert.equal(new URL(app.path, "http://localhost").searchParams.get("route"), expected, `${id} a ${width}`);
      assert.ok(app.actions.length, id);
    }
  }
});

test("cada pantalla sale en ocho marcas y cuatro anchos, y en inglés solo en Genérico a 768 y 320", () => {
  const shots = plan([{ id: "x" }]);
  assert.equal(shots.length, 34);
  assert.equal(new Set(shots.map(s => s.key)).size, 34);
  const groups = openings(shots);
  assert.equal(groups.length, 26, "compu, tableta y teléfono por marca y dos en inglés");
  for (const group of groups) assert.equal(new Set(group.map(s => s.brand)).size, 1);
  assert.deepEqual(groups.flat().map(s => s.key).toSorted(), shots.map(s => s.key).toSorted());
  assert.deepEqual(shots.filter(s => s.language === "en").map(s => [s.brand, s.width]), [["generico", 768], ["generico", 320]]);
});

test("una pantalla que solo existe en el teléfono no se pide en los demás anchos", () => {
  assert.deepEqual([...new Set(plan([{ id: "x", anchos: [390, 320] }]).map(s => s.width))], [390, 320]);
});

test("un caso puede cambiar los datos, la persona, la pestaña y los pasos sin tocar el original", () => {
  const screen = id => entryOf(list.pantallas.find(s => s.id === id), 1440).app;
  assert.equal(screen("movimientos").responses[0].path, "/api/organization/audit");
  assert.deepEqual(screen("sin-permiso").responses.find(r => r.path === "/api/me").body.permissions, ["users.read"]);
  assert.ok(screen("configuracion").responses.find(r => r.path === "/api/me").body.permissions.length > 1);
  assert.deepEqual(screen("empresa-roles").actions.at(-1), { type: "click", role: "tab", name: "Roles" });
  assert.equal(screen("acceso-restringido").actions.length, 4);
  assert.equal(new URL(screen("sitio-publico").path, "http://localhost").searchParams.get("site"), "grupo-delta");
  assert.throws(() => entryOf({ id: "x", caso: "base-12:usuarios-lista", datos: ["no-existe"] }, 1440), /no hay datos «no-existe»/);
});

test("busca en inglés el botón que el caso nombra en español", () => {
  const to = translator(new Map([["a", "Guardar"], ["b", "Acciones de {{name}}"], ["c", "Guardar"]]), new Map([["a", "Save"], ["b", "Actions for {{name}}"], ["c", "Keep"]]));
  assert.match("Save", to("Guardar", true));
  assert.match("Keep", to("Guardar", true));
  assert.doesNotMatch("Save changes", to("Guardar", true));
  assert.match("Save changes", to("Guardar", false));
  assert.match("Actions for Laura Díaz", to("Acciones de Laura Díaz", true));
  assert.equal(to("Lucía Fernández", true), "Lucía Fernández");
  const joined = translator(new Map([["a", "Cuándo"], ["b", "Ahora"]]), new Map([["a", "When"], ["b", "Now"]]));
  assert.match("When Now", joined("Cuándo Ahora", true), "la etiqueta y lo elegido");
  assert.match("When *", joined("Cuándo *", true), "la etiqueta obligatoria");
});

test("--solo rechaza una pantalla que no existe", () => {
  assert.deepEqual(options(["--solo", "usuarios, roles", "--no-build"]).solo, ["usuarios", "roles"]);
  assert.throws(() => options(["--solo", "usuarioz"]), /no existe usuarioz/);
  assert.throws(() => options(["--paginas", "0"]), /de 1 a 12/);
  assert.equal(options([]).dir, ".local/cierre");
  assert.throws(() => options(["--carpeta", "src"]), /dentro de .local/);
  assert.throws(() => options(["--carpeta", ".local/../src"]), /dentro de .local/);
});

test("la hoja conserva lo guardado de las demás pantallas y escapa los datos", () => {
  const folder = mkdtempSync(path.join(tmpdir(), "cierre-"));
  try {
    const screens = ["uno", "dos"].map(id => ({ id, nombre: id, area: "Área" }));
    for (const id of ["uno", "dos"]) writeFileSync(path.join(folder, id + "_generico_es_768.json"), JSON.stringify({ findings: [{ control: "error", text: "</script>", detail: "x" }], width: 768, height: 900 }));
    assert.deepEqual(sheet(screens, [], folder).map(s => s.screen), ["uno", "dos"]);
    const html = readFileSync(path.join(folder, "index.html"), "utf8");
    assert.equal(html.split("</script>").length, 2);
    assert.ok(!html.includes("DATA_HERE"));
    assert.doesNotThrow(() => new Script(html.match(/<script>([\s\S]+)<\/script>/)[1]), "el código de la hoja se puede leer");
  } finally { rmSync(folder, { recursive: true }); }
});

test("la hoja sabe qué captura no salió, de qué corrida es cada una y si la última terminó", () => {
  const folder = mkdtempSync(path.join(tmpdir(), "cierre-"));
  try {
    const screens = ["uno", "dos"].map(id => ({ id, nombre: id, area: "Área" }));
    markMissing(folder, "uno_generico_es_768", "se cerró la pestaña", { started: "2026-12-24T20:00:00.000Z", version: "abc" });
    writeFileSync(path.join(folder, "corrida.json"), JSON.stringify({ started: "2026-12-24T20:00:00.000Z", version: "abc", asked: 68, done: 0, finished: false }));
    const [shot] = sheet(screens, [], folder);
    assert.equal(shot.missing, true);
    assert.deepEqual(shot.findings.map(f => [f.control, f.text]), [["captura", "se cerró la pestaña"]]);
    const data = JSON.parse(readFileSync(path.join(folder, "index.html"), "utf8").match(/run,expected\}=(\{.*\});\r?\n/)[1]);
    assert.equal(data.expected, 68);
    assert.equal(data.run.finished, false);
    writeFileSync(path.join(folder, "uno_generico_es_768.jpg"), "");
    writeFileSync(path.join(folder, "dos_amarillo_es_320.jpg"), "");
    writeFileSync(path.join(folder, "apuntes_de_otro.jpg"), "");
    clear(folder);
    assert.deepEqual(readdirSync(folder).toSorted(), ["apuntes_de_otro.jpg", "corrida.json", "index.html"], "solo borra sus capturas");
  } finally { rmSync(folder, { recursive: true }); }
});
