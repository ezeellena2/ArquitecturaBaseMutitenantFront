// V7B · Galería aislada. Compila la entrada de pruebas, intercepta toda la red y usa las muestras versionadas.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { build } from "vite";
import { appContextOptions, openApp } from "../capturar-etapa.mjs";
import { catalog, render, themes } from "./catalogo.mjs";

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
  await context.addInitScript(({ value, culture, site }) => {
    if (location.origin !== site) return;
    sessionStorage.setItem("arquitecturabasemt.brand", value);
    // Sin sesión, el idioma sale del que la persona eligió en este navegador. Con sesión manda el de su cuenta.
    if (!localStorage.getItem("arquitecturabasemt.culture")) localStorage.setItem("arquitecturabasemt.culture", culture);
  }, { value: brand, culture: locale, site: origin });
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    const file = path.resolve(root, "." + decodeURIComponent(url.pathname));
    if (url.origin !== origin || url.pathname.startsWith("/api/") || route.request().method() !== "GET" ||
        !file.startsWith(root + path.sep) || !existsSync(file)) return route.abort();
    return route.fulfill({ path: file });
  });
  return { context, open: entry => openApp(context, origin, { ...entry, viewport }) };
}

export async function inspect(browser, entry, brand, width, task, expectedError) {
  const { context, open } = await sampleContext(browser, brand, width);
  const errors = [];
  try {
    context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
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
      assert.equal(await app.evaluate(() => document.documentElement.dataset.brand), brand);
      await task(app, context);
    }
    assert.deepEqual(errors, []);
    if (expectedError) assert.ok(matched, "Faltó la respuesta esperada de " + expectedError.path);
  } finally {
    await context.close();
  }
}

const englishStates = ["list", "uncertain", "readonly", "lastOwner"];

async function english(browser, brand, width, state) {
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
      assert.ok(await tip.evaluate(button => {
        const { x, y, width, height } = button.getBoundingClientRect();
        const offsets = [-21, 0, 21];
        return offsets.every(dx => offsets.every(dy =>
          button.contains(document.elementFromPoint(x + width / 2 + dx, y + height / 2 + dy))));
      }), "La ayuda de entrega tiene una superficie táctil libre de 44 × 44");
    }
    const clipped = await app.evaluate(() => [...document.querySelectorAll('main [data-slot="page-cover"], main button:not([data-slot="info-tip"]), main [role="alert"]')]
      .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1).map(el => el.textContent));
    assert.deepEqual(clipped, []);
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
    if (width !== 390 && width !== 1440) return;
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
    assert.equal(themes.length, 4);
    for (const { id: brand } of themes) {
      await run(brand, async () => {
        await inspect(browser, sample("11", "m-plat-wa-chats-consultas"), brand, 320, navigation);
        console.log("OK I01", brand);
      });
      for (const width of [1440, 390, 320, 768]) {
        for (const state of englishStates) await run(["EN",state,brand,width].join("_"), () => english(browser, brand, width, state));
        for (const item of cases) await run([item[0], brand, width].join("_"), () => compare(browser, brand, width, item));
      }
    }
  } finally {
    await browser.close();
  }
  assert.equal(failures, 0, "Revisá las muestras fallidas de V7B");
}
