// V7B · Galería aislada. Compila la entrada de pruebas, intercepta toda la red y usa las muestras versionadas.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { build } from "vite";
import { appContextOptions, openApp } from "../capturar-etapa.mjs";
import { catalog, render, themes } from "./catalogo.mjs";
import { currentUsers } from "../../src/test/mocks/currentUsers.ts";

// Las cuatro muestras del portal tienen equivalentes del editor. Las otras cuatro ejercitan casos de contraste de MO.
const { examples } = JSON.parse(readFileSync(new URL("../../src/shared/brand/palette.json", import.meta.url), "utf8"));
const samples = { generico: null, nexobyte: examples.lime, "tower-travel": examples.night, "del-sud": examples.sky };
const difficult = [
  { id: "amarillo", name: "Amarillo", font: "poppins", colors: { primary: "#FFD400" } },
  { id: "negro", name: "Negro", font: "source-sans-3", colors: { primary: "#000000", menu: "#000000" } },
  { id: "gris", name: "Gris medio", font: "public-sans", colors: { primary: "#7A8B99", menu: "#7A8B99" } },
  { id: "rojo", name: "Rojo", font: "hanken-grotesk",
    colors: { primary: "#E53935", menu: "#B71C1C", header: "#E53935", alternateRow: "#FFCDD2", topBar: "#FFCDD2" } },
];
export const closureThemes = [...themes, ...difficult.map(({ id, name, colors }) => ({ id, name, color: colors.primary }))];
for (const { id, colors, font } of difficult) samples[id] = { colors: { ...examples.petroleum.colors, ...colors }, font };

/// Los datos de la persona que mira, para cambiarlos en este caso sin tocar los compartidos.
export function accountOf(app) {
  let account = app.responses.find(r => r.path === "/api/me" && r.method === "GET");
  if (!account && currentUsers[app.userFixture]) app.responses.push(account = { method: "GET", path: "/api/me", status: 200, body: structuredClone(currentUsers[app.userFixture]) });
  return account?.body;
}

/// Una copia por apertura. En una sesión Personal o Plataforma jamás se simula una marca de Empresa.
export function brandedApp(app, brand) {
  assert.ok(Object.hasOwn(samples, brand), "Marca desconocida: " + brand);
  const copy = { ...app, responses: structuredClone(app.responses ?? []) };
  const current = accountOf(copy);
  // Las capturas previas a E26 no tenían menú de carpetas. Mismo estado inicial que test/mocks/handlers.
  const folders = "/api/organization/forms/folders/menu";
  if (current?.access === "business" && current.features?.includes("forms") &&
      !copy.responses.some(r => r.path === folders && r.method === "GET")) {
    copy.responses.push({ method: "GET", path: folders, status: 200, body: { canManageFolders: false, folders: [] } });
  }
  for (const response of copy.responses) {
    if (response.method !== "GET" || response.path !== "/api/me" || response.status !== 200) continue;
    const account = response.body;
    const organization = account?.organizations?.find(org => org.id === account.activeTenantId);
    if (account?.access !== "business" || organization?.status !== "Active" || organization.memberStatus !== "Active") continue;
    account.organizationBrand = samples[brand] ? { version: 1, ...samples[brand] } : null;
  }
  return copy;
}



const output = path.resolve(".local/v7b");
const root = path.join(output, "visual");
const origin = "http://localhost:5192";
export const { boards } = catalog();
const cache = new Map();
export function sample(stage, id) {
  if (!cache.has(stage)) cache.set(stage, JSON.parse(readFileSync("scripts/capturas/etapa-" + stage + ".json", "utf8")).cases);
  const entry = cache.get(stage).find(item => item.id === id);
  assert.ok(entry, stage + " · " + id);
  return structuredClone(entry);
}

const cases = [
  ["V2A-Usuarios", "base-12", "usuarios-lista"],
  ["V2A-Usuario", "base-12", "m-usuario-editar-usuario"],
  ["V6A-A02", "base-12b", "usuarios-lista"],
  ["V6A-A03", "base-12b", "usuario-invitacion-sin-confirmar"],
];
const regressions = [
  ["base-12", "organizaciones-lista"], ["base-12", "m-organizaciones-lista"],
  ["9", "config-plat-sin-cambios"], ["9", "m-config-plat-sin-cambios"],
  ["14", "frm-formularios-lista"], ["14", "frm-editor-sin-cambios"], ["15", "frm-respuestas-planilla"],
  ["base-12", "cuenta-con-el-modulo-de-whatsapp"], ["base-12", "m-cuenta-con-el-modulo-de-whatsapp"],
  ["base-12", "inicio-org-con-pendientes"],
];

/// Contexto sin salida a la red: la marca elegida y los archivos compilados por `prepare`. Lo comparten las matrices.
export async function sampleContext(browser, brand, width, locale = "es-AR") {
  const viewport = { width, height: width <= 390 ? 844 : 900 };
  const context = await browser.newContext({ ...appContextOptions(viewport), serviceWorkers: "block", locale });
  context.setDefaultTimeout(8500);
  await context.addInitScript(({ culture, site }) => {
    if (location.origin !== site) return;
    // Sin sesión, el idioma sale del que la persona eligió en este navegador. Con sesión manda el de su cuenta.
    if (!localStorage.getItem("arquitecturabasemt.culture")) localStorage.setItem("arquitecturabasemt.culture", culture);
  }, { culture: locale, site: origin });
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    const file = path.resolve(root, "." + decodeURIComponent(url.pathname));
    if (url.origin !== origin || url.pathname.startsWith("/api/") || route.request().method() !== "GET" ||
        !file.startsWith(root + path.sep) || !existsSync(file)) return route.abort();
    return route.fulfill({ path: file });
  });
  return { context, open: entry => openApp(context, origin, { ...entry, app: brandedApp(entry.app, brand), viewport }) };
}

export async function inspect(browser, entry, brand, width, task, expectedError) {
  const { context, open } = await sampleContext(browser, brand, width);
  const errors = [];
  try {
    context.on("page", page => page.on("pageerror", error => errors.push(error.message || error.stack || error.name)));
    let matched = false;
    context.on("response", response => {
      if (response.status() === expectedError?.status && response.request().method() === expectedError.method &&
          new URL(response.url()).pathname === expectedError.path && !matched) {
        matched = true;
        return;
      }
      if (response.status() >= 400) errors.push(response.status() + " " + new URL(response.url()).pathname);
    });
    const app = await open(entry);
    await app.evaluate(() => document.fonts.ready);
    assert.equal(await app.evaluate(() => document.documentElement.scrollWidth), width);
    if (task) {
      const current = accountOf(brandedApp(entry.app, brand));
      const theme = await app.evaluate(() => ({
        sample: document.documentElement.dataset.brand,
        selector: Boolean(document.querySelector(".brand-selector")),
        sheet: Boolean(document.querySelector("style[data-organization-brand]")),
        font: getComputedStyle(document.body).fontFamily,
      }));
      assert.equal(theme.sample, "generico");
      assert.equal(theme.selector, false);
      assert.equal(theme.sheet, Boolean(current?.organizationBrand));
      if (current?.organizationBrand?.font === "poppins") assert.match(theme.font, /Brand Poppins/);
      await task(app, context);
    }
    assert.deepEqual(errors, []);
    if (expectedError) assert.ok(matched, "Faltó la respuesta esperada de " + expectedError.path);
  } finally {
    await context.close();
  }
}

const englishStates = ["list", "uncertain", "readonly", "lastOwner"];

/// Los nueve puntos del área de 44 px tienen que responder al mismo botón antes de medir su contenido.
function touchSurface(button) {
  const { x, y, width, height } = button.getBoundingClientRect();
  const offsets = [-21, 0, 21];
  return offsets.every(dx => offsets.every(dy =>
    button.contains(document.elementFromPoint(x + width / 2 + dx, y + height / 2 + dy))));
}

export async function checkClipping(app) {
  const selector = 'main [data-slot="app-bar"] > button[aria-expanded][aria-label]';
  const panel = app.locator(selector);
  // El icono del panel tiene 40 px. Su ::after lleva el blanco táctil a 44 y por sí solo aumenta scrollWidth.
  const present = await panel.count();
  if (present) assert.ok(await panel.evaluate(touchSurface), "El acceso al panel no tiene 44 × 44 px libres");
  const clipped = await app.evaluate(target => {
    const rule = document.createElement("style");
    rule.textContent = target + "::after { content: none !important; }";
    document.head.append(rule);
    try {
      return [...document.querySelectorAll('main [data-slot="page-cover"], main button:not([data-slot="info-tip"]), main [role="alert"]')]
        .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
        .map(el => ({ label: el.textContent || el.getAttribute("aria-label"), width: el.clientWidth, content: el.scrollWidth }));
    } finally { rule.remove(); }
  }, selector);
  assert.deepEqual(clipped, []);
}

export async function inspectEnglish(browser, brand, width, state) {
  const [, stage, id] = cases[state === "list" ? 2 : state === "uncertain" ? 3 : 1];
  const entry = sample(stage, id);
  const { responses } = entry.app;
  const account = responses.find(r => r.path === "/api/me").body;
  account.culture = "en-US";
  entry.app.readyTexts = [];
  entry.app.readyText = undefined;
  entry.app.readySelector = '[data-slot="page-cover"]';
  const conflict = "The organization must keep at least one active Owner.";
  if (state === "readonly") {
    account.permissions = ["users.read"];
    account.effectivePermissions = { organization: ["users.read"], companies: {}, platform: [] };
  }
  if (state === "lastOwner") {
    const user = responses.find(r => r.path === "/api/users/member-tomas").body;
    user.roles = [{ id: "role-owner", name: "Dueño", scope: "Organization", isSystemRole: true }];
    responses.push({ method: "PUT", path: "/api/users/member-tomas", status: 409, contentType: "application/problem+json",
      body: { status: 409, code: "Tenancy.Member.LastTenantAdmin", title: "Conflict", detail: conflict, traceId: "gallery" } });
  }
  await inspect(browser, entry, brand, width, async app => {
    if (state === "list") {
      await app.getByRole("button", { name: "Invite user", exact: true }).waitFor();
      await app.getByText("Lucía Fernández", { exact: false }).first().waitFor();
    } else {
      await app.getByRole("region", { name: "Organization access" }).waitFor();
    }
    if (state === "uncertain") await app.getByText("Delivery is unconfirmed. Check with the person before resending.").waitFor();
    if (state === "readonly") assert.equal(await app.getByRole("button", { name: /Save changes|Add company|More actions/ }).count(), 0);
    if (state === "lastOwner") {
      await app.getByRole("button", { name: /^Organization roles/ }).click();
      await app.getByRole("option", { name: "Dueño", exact: true }).click();
      const done = app.getByRole("button", { name: /^Done/ });
      if (await done.isVisible()) await done.click();
      else await app.keyboard.press("Escape");
      await app.getByRole("button", { name: "Save changes", exact: true }).click();
      await app.getByText(conflict).first().waitFor();
    }
    assert.equal(await app.evaluate(() => document.documentElement.scrollWidth), width);
    // InfoTip agranda la superficie con ::after. Medir el texto y comprobar aparte los nueve puntos del área táctil.
    if (state === "uncertain" && width <= 390) {
      const tip = app.getByRole("button", { name: "More about Unconfirmed", exact: true });
      await tip.scrollIntoViewIfNeeded();
      assert.ok(await tip.evaluate(touchSurface), "La ayuda de entrega tiene una superficie táctil libre de 44 × 44");
    }
    await checkClipping(app);
  }, state === "lastOwner" ? { method: "PUT", path: "/api/users/member-tomas", status: 409 } : undefined);
  console.log("OK EN", brand, width, state);
}

async function navigation(app) {
  const links = app.locator('[data-slot="bottom-nav"] a');
  assert.equal(await links.count(), 5);
  for (const link of await links.all()) {
    await link.focus();
    assert.ok(await link.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return document.activeElement === element && rect.left >= 0 && rect.right <= innerWidth &&
        rect.width >= 44 && rect.height >= 44 && element.scrollWidth <= element.clientWidth;
    }));
  }
  assert.match(await links.last().innerText(), /Más/);
}

async function compare(browser, brand, width, [id, stage, fixture]) {
  const phone = width <= 390;
  const list = fixture === "usuarios-lista";
  const entry = sample(stage, phone && list ? "m-" + fixture : fixture);
  const name = [id, brand, width].join("_");
  const file = path.join(output, name);
  await inspect(browser, entry, brand, width, async (app, context) => {
    assert.equal(await app.locator('[data-slot="page-cover"]').count(), 1);
    assert.equal(await app.getByRole("button", { name: "Invitar usuario", exact: true }).count(), list ? 1 : 0);
    if (list) {
      assert.equal(await app.getByRole("searchbox").count(), 1);
      assert.equal(await app.getByRole("table").count(), width >= 1280 ? 1 : 0);
    }
    if (id === "V6A-A03") {
      assert.equal(await app.getByText("No sabemos si le llegó. Consultá con la persona antes de reenviar.", { exact: true }).count(), 1);
    }
    const clipped = await app.evaluate(() =>
      [...document.querySelectorAll('[data-slot="page-cover"],[data-slot="page-actions"],[data-slot="table-container"],main th')]
        .filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.tagName));
    assert.deepEqual(clipped, []);
    await app.screenshot({ path: file + "-a.jpg", quality: 92, animations: "disabled" });
    if ((width !== 390 && width !== 1440) || !themes.some(theme => theme.id === brand)) return;
    const board = boards.find(item => item.id === (phone ? "M-" : "") + id);
    assert.ok(board);
    const reference = await context.newPage();
    const props = id === "V6A-A03" ? { estado: "Invitación: sin confirmar" } : {};
    await reference.setContent(render(board, { brand, props }), { waitUntil: "domcontentloaded" });
    await reference.waitForFunction(() => document.body.innerText.trim().length > 20);
    await reference.evaluate(() => document.fonts.ready);
    await reference.screenshot({ path: file + "-b.jpg", quality: 92, animations: "disabled" });
  });
  console.log("OK", name);
}

const versionFile = path.join(root, "version.txt");
function sourceVersion() {
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
  return git("rev-parse", "--short", "HEAD") + (git("status", "--porcelain", "--", "src", "public") ? " con cambios sin commit" : "");
}
/// De qué commit salió la app compilada que se está mirando.
export const buildVersion = () => existsSync(versionFile) ? readFileSync(versionFile, "utf8") : "sin identificar";

export async function prepare() {
  mkdirSync(output, { recursive: true });
  const version = sourceVersion();
  await build({ build: { outDir: root, rolldownOptions: { input: "src/test/etapa8VisualApp.html" } } });
  writeFileSync(versionFile, version);
}

if (import.meta.main) {
  await prepare();
  const browser = await chromium.launch({ args: ["--disable-background-networking"] });
  let failures = 0;
  async function run(name, check) {
    try { await check(); }
    catch (error) { failures++; console.error(name, error.message.slice(0, 450)); }
  }
  try {
    for (const [stage, fixture] of regressions) {
      const entry = sample(stage, fixture);
      await run(fixture, async () => {
        await inspect(browser, entry, "generico", entry.viewport.width);
        console.log("OK I08", fixture);
      });
    }
    assert.equal(closureThemes.length, 8);
    for (const { id: brand } of closureThemes) {
      await run(brand, async () => {
        await inspect(browser, sample("11", "m-plat-wa-chats-consultas"), brand, 320, navigation);
        console.log("OK I01", brand);
      });
      for (const width of [1440, 390, 320, 768]) {
        for (const state of englishStates) await run(["EN",state,brand,width].join("_"), () => inspectEnglish(browser, brand, width, state));
        for (const item of cases) await run([item[0], brand, width].join("_"), () => compare(browser, brand, width, item));
      }
    }
  } finally {
    await browser.close();
  }
  assert.equal(failures, 0, "Revisá las muestras fallidas de V7B");
}
