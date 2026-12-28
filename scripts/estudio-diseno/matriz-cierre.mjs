// Pasada visual de cierre: una vista por pantalla de `pantallas-cierre.json`, en las cuatro marcas y los cuatro anchos.
// Los controles no frenan la corrida: quedan listados arriba de la hoja .local/cierre/index.html.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright";
import { currentUsers } from "../../src/test/mocks/currentUsers.ts";
import { scheduledJobsFixture, scheduledRunsFixture, stuckWorkFixture, technicalWorkFixture } from "../../src/test/mocks/platformJobFixtures.ts";
import { buildVersion, prepare, sample, sampleContext } from "./prueba-usuarios.mjs";
import { resources, visualFindings } from "./controles-visuales.mjs";
import { themes } from "./catalogo.mjs";

const home = ".local/cierre";
export const widths = [1440, 768, 390, 320];
// Chromium no dibuja una captura más alta. La pantalla más larga de hoy mide menos de 6.000.
const tallest = 16000;
export const list = JSON.parse(readFileSync(new URL("./pantallas-cierre.json", import.meta.url), "utf8"));
const reference = value => { const cut = value.indexOf(":"); return [value.slice(0, cut), value.slice(cut + 1)]; };

/// Las capturas de la pasada: cada pantalla en las cuatro marcas y los cuatro anchos, y en inglés solo donde se cortan los textos.
export function plan(screens, { marca, ancho } = {}) {
  const spanish = themes.flatMap(({ id }) => widths.map(width => ({ brand: id, width, language: "es" })));
  const english = [768, 320].map(width => ({ brand: "generico", width, language: "en" }));
  return screens.flatMap(screen => [...spanish, ...english]
    .filter(v => (screen.anchos ?? widths).includes(v.width) && (!marca || marca.includes(v.brand)) && (!ancho || ancho.includes(v.width)))
    .map(v => ({ screen, ...v, key: [screen.id, v.brand, v.language, v.width].join("_") })));
}

/// Abrir la pantalla es lo que más tarda. Una misma apertura sirve para las cuatro marcas, que se cambian con el selector de la
/// app, y para los dos teléfonos, que solo cambian de ancho. En el teléfono el selector no está: ahí se abre una vez por marca.
export function openings(shots) {
  const groups = new Map();
  for (const shot of shots) {
    const key = [shot.screen.id, shot.language, ...(shot.width < 768 ? ["telefono", shot.brand] : [shot.width])].join("|");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(shot);
  }
  return [...groups.values()];
}

/// Los datos de la persona que mira, para cambiarlos en este caso sin tocar los compartidos.
function accountOf(app) {
  let account = app.responses.find(r => r.path === "/api/me" && r.method === "GET");
  if (!account && currentUsers[app.userFixture]) app.responses.push(account = { method: "GET", path: "/api/me", status: 200, body: structuredClone(currentUsers[app.userFixture]) });
  return account?.body;
}

/// El caso de la galería que muestra la pantalla en ese ancho. En el teléfono manda su pareja `m-`, si existe.
export function entryOf(screen, width) {
  const [stage, id] = reference(screen.caso);
  const phone = screen.telefono ? reference(screen.telefono) : [stage, "m-" + id];
  let entry;
  if (width < 768) {
    try { entry = sample(...phone); }
    catch (error) { if (screen.telefono) throw error; }
  }
  entry ??= sample(stage, id);
  const { app } = entry;
  if (stage === "paneles-trabajos" || screen.id === "trabajos-inicio") {
    app.now = scheduledJobsFixture.observedAtUtc;
    const account = accountOf(app);
    account.firstName = "Martín";
    if (stage === "paneles-trabajos") {
      const assistant = sample("8b", "asistente-plat-bienvenida").app;
      account.moduleCapabilities = accountOf(assistant).moduleCapabilities;
    }
    account.effectivePermissions.platform = [...new Set([...account.effectivePermissions.platform, "platform.assistant.use", "platform.jobs.read"])];
    const job = scheduledJobsFixture.jobs.find(row => row.id === "rate-limit.counter-cleanup");
    const runs = scheduledRunsFixture.filter(run => run.jobId === job.id);
    const responses = {
      "scheduled-jobs": scheduledJobsFixture,
      ["scheduled-jobs/" + job.id]: { ...job, work: stuckWorkFixture.functions.find(row => row.key === job.function.key) ?? null },
      "scheduled-jobs/runs": { items: runs, hasMore: false, nextCursor: null },
      "stuck-work": stuckWorkFixture,
      "stuck-work/technical": technicalWorkFixture,
    };
    for (const [path, body] of Object.entries(responses)) {
      app.responses.push({ method: "GET", path: "/api/platform/" + path, status: 200, body: structuredClone(body) });
    }
  }
  if (screen.omitir) app.actions = app.actions.slice(0, -screen.omitir);
  // Los contadores del menú y los datos del Inicio se piden en muchas pantallas y hay casos anteriores a ellos.
  for (const { caso, rutas } of list.contadores) app.responses.push(...sample(...reference(caso)).app.responses.filter(r => rutas.includes(r.path)));
  // Un paso que solo hace falta en la tableta, como mostrar las conversaciones que ahí arrancan plegadas.
  if (screen.abrir768 && width === 768) app.actions = [{ type: "click", role: "button", name: screen.abrir768, exact: true }, ...app.actions ?? []];
  const url = new URL(app.path, "http://localhost");
  if (screen.sitio) url.searchParams.set("site", screen.sitio);
  // En la compu el Asistente vive en el Inicio: su propia dirección es solo del teléfono.
  if (screen.rutaCompu && width >= 768) {
    url.searchParams.set("route", screen.rutaCompu);
    app.path = url.pathname + url.search;
  }
  if (screen.ruta) {
    url.searchParams.set("route", screen.ruta);
    Object.assign(app, { path: url.pathname + url.search, actions: [], readySelector: "main", readyHeading: undefined, readyText: undefined, readyTexts: undefined });
  }
  for (const name of screen.datos ?? []) {
    assert.ok(list.datos[name], `${screen.id}: no hay datos «${name}»`);
    app.responses.unshift(...list.datos[name].map(r => ({ method: "GET", status: 200, ...r })));
  }
  if (screen.cuenta) Object.assign(accountOf(app), screen.cuenta);
  if (screen.pasos) app.actions = [...app.actions ?? [], ...structuredClone(screen.pasos)];
  if (screen.pestana) app.actions = [...app.actions ?? [], { type: "click", role: "tab", name: screen.pestana }];
  if (screen.espera) Object.assign(app, { readySelector: "main", readyText: screen.espera, readyTexts: undefined });
  return entry;
}

const escaped = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const slot = /\{\{[^}]+\}\}/;

/// Los pasos de los casos nombran los botones en español. Para abrirlos en inglés se busca el mismo texto en los recursos.
export function translator(es, en) {
  const pairs = [...es].flatMap(([key, text]) => en.has(key) ? [[text, en.get(key)]] : []);
  const exactly = text => pairs.filter(([source]) => source === text).map(([, target]) => target);
  return (text, exact) => {
    const found = [...exactly(text)];
    // El nombre de un desplegable junta su etiqueta y lo elegido («Cuándo Ahora»), y la etiqueta obligatoria lleva un asterisco.
    if (!found.length) for (const { index } of text.matchAll(/ /g)) {
      const rest = text.slice(index + 1);
      for (const label of exactly(text.slice(0, index))) for (const value of rest === "*" ? [rest] : exactly(rest)) found.push(label + " " + value);
    }
    if (!found.length) for (const [source, target] of pairs) {
      if (!slot.test(source) || source.replace(slot, "").trim().length < 3) continue;
      const names = source.match(new RegExp(slot, "g"));
      const values = text.match(new RegExp("^" + source.split(new RegExp(slot, "g")).map(escaped).join("(.+)") + "$"));
      if (values) found.push(names.reduce((result, name, i) => result.replace(name, values[i + 1]), target));
    }
    const either = "(?:" + [...new Set([...found, text])].map(escaped).join("|") + ")";
    return found.length ? new RegExp(exact ? "^" + either + "$" : either, exact ? "" : "i") : text;
  };
}
const administration = ["es", "en"].map(language => JSON.parse(readFileSync(new URL(`../../src/locales/${language}/common.json`, import.meta.url), "utf8")).navigation.administration);
let translate;
/// La misma pantalla para una persona que usa el producto en inglés. Los datos quedan como están: los carga la organización.
function inEnglish({ app }) {
  translate ??= translator(resources("es"), resources("en"));
  const account = accountOf(app);
  if (account) account.culture = "en-US";
  // El paso `otp` busca los casilleros por su nombre en español: acá se completan uno por uno.
  app.actions = app.actions?.flatMap(action => action.type !== "otp" ? [action]
    : [...action.value].map((value, i) => ({ type: "fill", role: "textbox", name: `Código ${i + 1}`, value, exact: true })));
  for (const action of app.actions ?? []) {
    // Las fechas se escriben como las lee quien usa el producto en inglés: 20/12/2026, 09:00 pasa a 12/20/2026, 9:00 AM.
    if (action.type === "fill") action.value = action.value.replace(/^(\d\d)\/(\d\d)\/(\d{4})(?:, (\d\d):(\d\d))?$/, (_, day, month, year, hour, minute) =>
      `${month}/${day}/${year}` + (hour ? `, ${hour % 12 || 12}:${minute} ${hour < 12 ? "AM" : "PM"}` : ""));
    for (const field of ["name", "label", "waitFor"]) if (action[field]) action[field] = translate(action[field], action.exact);
    if (action.within) action.within.name = translate(action.within.name, true);
  }
  Object.assign(app, { readyHeading: undefined, readyText: undefined, readyTexts: undefined });
  if (/aria-label/.test(app.readySelector)) app.readySelector = "main";
}

/// A 768 el contenido tiene su menor ancho con un panel del menú abierto. Si la pantalla no trae el suyo, se abre Administración.
/// Donde un paso ya abrió otra columna (`abrir768`) no se suma.
async function openPanel(page) {
  const opened = await page.evaluate(names => {
    if ([...document.querySelectorAll('[role="dialog"],[role="menu"],[role="listbox"]')].some(e => e.checkVisibility())) return false;
    const button = [...document.querySelectorAll("button[aria-expanded]")].find(e => names.includes(e.getAttribute("aria-label")) && e.checkVisibility());
    if (!button || button.closest("aside,nav,body").querySelector('button[aria-expanded="true"]')) return false;
    button.click();
    return true;
  }, administration);
  if (opened) await page.waitForTimeout(400);
}

/// Espera a que no quede nada cargando y agranda la ventana hasta que entre toda la pantalla, también lo que se desplaza dentro de una
/// columna. Al agrandarla puede aparecer más contenido, así que vuelve a medir. Devuelve cuánto quedó sin mostrar.
async function settle(page, width, loading) {
  if (!loading) await page.waitForFunction(() => ![...document.querySelectorAll('[data-slot*="skeleton"],[data-slot*="loading"],[data-slot="first-load"]')].some(e => e.checkVisibility()), null, { timeout: 3000 }).catch(() => {});
  let column = Infinity, left = 0;
  for (let round = 0; round < 8; round++) {
    const hidden = await page.evaluate(() => {
      const missing = e => e.scrollHeight - e.clientHeight;
      const frame = [document.documentElement, ...document.querySelectorAll('main,[role="dialog"],[role="alertdialog"]')];
      const columns = [...document.body.querySelectorAll("*")].filter(e => missing(e) > 1 && !frame.includes(e) && e.localName !== "textarea" && ["auto", "scroll"].includes(getComputedStyle(e).overflowY) && e.checkVisibility());
      return { frame: Math.max(0, ...frame.map(missing)), column: Math.max(0, ...columns.map(missing)) };
    });
    const { height } = page.viewportSize();
    left = hidden.frame > 1 ? hidden.frame : 0;
    // Una columna de alto fijo no cambia con la ventana: si no mejoró, no se insiste.
    const more = left || (hidden.column > 1 && hidden.column < column ? hidden.column : 0);
    column = Math.min(column, hidden.column);
    if (!more || height >= tallest) break;
    await page.setViewportSize({ width, height: Math.min(height + Math.ceil(more), tallest) });
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(120);
  return left;
}

/// Elige la marca con el selector de la app, sin volver a cargarla. Devuelve si pudo.
async function changeBrand(page, brand) {
  const changed = await page.evaluate(id => {
    const button = document.querySelector(`.brand-swatch[data-swatch="${id}"]`)?.closest("button");
    button?.click();
    return Boolean(button);
  }, brand);
  if (changed) await page.waitForFunction(id => document.documentElement.dataset.brand === id, brand);
  return changed;
}

const firstLine = error => error.message.split("\n")[0].slice(0, 220);

/// Saca las capturas de una apertura. Devuelve las que necesitan abrir la pantalla de nuevo.
async function capture(browser, shots, saved, { dir, started, version }) {
  const [{ screen, brand, width, language }] = shots;
  // Si esta vez no se puede sacar, la hoja lo dice y no muestra la captura anterior.
  for (const { key } of shots) for (const kind of ["json", "jpg"]) rmSync(`${dir}/${key}.${kind}`, { force: true });
  const troubles = new Set();
  const { context, open } = await sampleContext(browser, brand, width, language === "en" ? "en-US" : "es-AR");
  try {
    const entry = entryOf(screen, width);
    if (language === "en") inEnglish(entry);
    context.on("page", page => {
      page.on("pageerror", error => troubles.add("Error de la página: " + firstLine(error)));
      // Un pedido que falla ya se anota con su ruta: el navegador lo repite en la consola sin decir cuál fue.
      page.on("console", message => { if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) troubles.add("Error de consola: " + message.text().split("\n")[0].slice(0, 220)); });
    });
    context.on("requestfailed", request => { if (request.failure()?.errorText !== "net::ERR_ABORTED") troubles.add("Archivo que no se pudo cargar: " + new URL(request.url()).pathname); });
    context.on("response", response => {
      const { pathname } = new URL(response.url()), method = response.request().method(), status = response.status();
      if (status === 501) troubles.add(`Sin respuesta simulada: ${method} ${pathname}`);
      else if (status >= 400 && !entry.app.responses.some(r => r.status === status && r.path === pathname && r.method === method)) troubles.add(`Respondió ${status}: ${method} ${pathname}`);
    });
    let page, note;
    try { page = await open(entry); }
    catch (error) {
      page = context.pages()[0];
      if (!page) throw error;
      // En inglés los pasos son los del caso en español, traducidos: si alguno no aparece, la hoja lo aclara y no es un aviso.
      if (language === "en") note = "En inglés no se pudieron repetir todos los pasos de esta vista.";
      else troubles.add("No llegó a la vista esperada: " + firstLine(error));
    }
    if (width === 768 && !screen.abrir768) await openPanel(page);
    const { height } = page.viewportSize();
    for (const [index, shot] of shots.entries()) {
      if (shot.brand !== brand && !await changeBrand(page, shot.brand)) return shots.slice(index);
      if (shot.width !== page.viewportSize().width) await page.setViewportSize({ width: shot.width, height });
      const left = await settle(page, shot.width, Boolean(entry.app.hang));
      const problems = [...troubles, ...left ? [`La captura no llega al final de la pantalla: faltan ${left} px`] : []];
      const findings = [...await visualFindings(page, { showsError: screen.muestraError }), ...problems.map(detail => ({ control: "error", text: detail, detail }))];
      await page.screenshot({ path: `${dir}/${shot.key}.jpg`, quality: 78, animations: "disabled" });
      writeFileSync(`${dir}/${shot.key}.json`, JSON.stringify({ findings, note, started, version, ...page.viewportSize() }));
      saved(findings.length > 0);
    }
    return [];
  } finally { await context.close(); }
}

/// La hoja se arma siempre con todo lo guardado: repetir algunas pantallas conserva las demás. Lo que no se pudo sacar entra con su motivo.
export function sheet(screens, pending, folder = home) {
  const planned = plan(screens);
  const shots = planned.flatMap(({ screen, key, brand, width, language }) => existsSync(`${folder}/${key}.json`)
    ? [{ screen: screen.id, key, brand, width, language, ...JSON.parse(readFileSync(`${folder}/${key}.json`, "utf8")) }] : []);
  const run = existsSync(folder + "/corrida.json") ? JSON.parse(readFileSync(folder + "/corrida.json", "utf8")) : null;
  const data = { screens: screens.map(({ id, nombre, area, anchos = widths }) => ({ id, nombre, area, anchos })), pending, widths, shots, run, expected: planned.length,
    themes: themes.map(({ id, name, color }) => ({ id, name, color })) };
  const template = readFileSync(new URL("./matriz-cierre.html", import.meta.url), "utf8");
  writeFileSync(folder + "/index.html", template.replace("DATA_HERE", () => JSON.stringify(data).replaceAll("<", "\\u003c")));
  return shots;
}

/// Deja anotado por qué no salió una captura.
export function markMissing(folder, key, reason, run = {}) {
  const detail = "No se pudo sacar: " + reason;
  writeFileSync(`${folder}/${key}.json`, JSON.stringify({ missing: true, started: run.started, version: run.version, findings: [{ control: "captura", text: reason, detail }] }));
}

/// Saca de la carpeta las capturas de corridas anteriores, y nada más que eso.
export function clear(folder) {
  const own = new RegExp(`^[a-z0-9-]+_(${themes.map(t => t.id).join("|")})_(es|en)_(${widths.join("|")})\\.(jpg|json)$`);
  for (const file of readdirSync(folder).filter(f => own.test(f))) rmSync(`${folder}/${file}`);
}

export function options(args) {
  const { values } = parseArgs({ args, options: { solo: { type: "string" }, marca: { type: "string" }, ancho: { type: "string" }, paginas: { type: "string", default: "6" }, carpeta: { type: "string", default: home }, "no-build": { type: "boolean" } } });
  const pick = (name, known) => {
    const chosen = values[name]?.split(",").map(v => v.trim()).filter(Boolean);
    const unknown = chosen?.filter(v => !known.includes(v)) ?? [];
    assert.deepEqual(unknown, [], `--${name}: no existe ${unknown.join(", ")}`);
    return chosen;
  };
  const pages = Number(values.paginas);
  assert.ok(Number.isInteger(pages) && pages >= 1 && pages <= 12, "--paginas va de 1 a 12");
  const dir = path.relative(".", values.carpeta).replaceAll(path.sep, "/");
  assert.match(dir, /^\.local\/[^.]/, "--carpeta tiene que estar dentro de .local");
  return { dir, solo: pick("solo", list.pantallas.map(s => s.id)), marca: pick("marca", themes.map(t => t.id)),
    ancho: pick("ancho", widths.map(String))?.map(Number), pages, build: !values["no-build"] };
}

if (import.meta.main) {
  const { dir, solo, marca, ancho, pages, build } = options(process.argv.slice(2));
  mkdirSync(dir, { recursive: true });
  if (build) await prepare();
  // La pasada entera arranca de cero. Una parcial conserva lo demás, y la hoja dice de qué corrida es cada captura.
  if (!solo && !marca && !ancho) clear(dir);
  const shots = plan(list.pantallas.filter(s => !solo || solo.includes(s.id)), { marca, ancho });
  assert.ok(shots.length, "Ninguna de esas pantallas existe en ese ancho");
  const queue = openings(shots), started = Date.now(), broken = [], retried = new Set();
  const run = { dir, started: new Date(started).toISOString(), version: buildVersion() };
  let done = 0, flagged = 0;
  // La hoja se rehace cada tanto: si la corrida se corta, muestra lo que se llegó a sacar y avisa que no terminó.
  const report = finished => {
    writeFileSync(dir + "/corrida.json", JSON.stringify({ started: run.started, version: run.version, asked: shots.length, done, failed: broken.length, finished }));
    sheet(list.pantallas, list.pendientes, dir);
  };
  report(false);
  const browser = await chromium.launch({ args: ["--disable-background-networking"] });
  const saved = withFindings => {
    if (withFindings) flagged++;
    if (++done % 100 === 0) {
      console.log(`${done} de ${shots.length}`);
      report(false);
    }
  };
  async function next() {
    while (queue.length) {
      const opening = queue.shift();
      try { queue.push(...(await capture(browser, opening, saved, run)).map(shot => [shot])); }
      catch (error) {
        // Con la PC cargada una pestaña puede cerrarse sola: lo que falta se intenta una vez más.
        const missing = opening.filter(({ key }) => !existsSync(`${dir}/${key}.json`));
        const again = missing.filter(shot => !retried.has(shot));
        for (const shot of again) retried.add(shot);
        if (again.length) queue.push(again);
        else {
          for (const { key } of missing) markMissing(dir, key, firstLine(error), run);
          broken.push(...missing);
          console.error("SIN CAPTURA", missing.map(({ key }) => key).join(", "), firstLine(error));
        }
      }
    }
  }
  try {
    await Promise.all(Array.from({ length: pages }, next));
    report(true);
    console.log(`${done} capturas en ${((Date.now() - started) / 60000).toFixed(1)} min, ${flagged} con avisos. Hoja: ${dir}/index.html`);
  } finally { await browser.close(); }
  if (broken.length) {
    console.error(`Quedaron ${broken.length} sin captura. Para repetirlas: node scripts/estudio-diseno/matriz-cierre.mjs --no-build --solo ${[...new Set(broken.map(b => b.screen.id))].join(",")}`);
    process.exitCode = 1;
  }
}
