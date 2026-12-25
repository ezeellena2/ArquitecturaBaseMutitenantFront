// U01–U29. Cada situación entra por la pantalla de producción y usa la API de la galería, sin salida a la red.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { boards, inspect, prepare, sample } from "./prueba-usuarios.mjs";
import { render, themes } from "./catalogo.mjs";

const dir = ".local/v7b/matriz";
const widths = [1440, 390, 768, 320];
const list = "usuarios-lista";
const member = "m-usuario-editar-usuario";
const resend = "usuarios-reenviar-una-invitacion-sin-confirmar";
const again = "usuario-reenviar-una-invitacion-sin-confirmar";
const sources = [
  list, list, "usuarios-entrega-por-que", list, list, list, list,
  member, member, member, member, member, member, "usuario-diego-por-borrar", member,
  list, "usuarios-entrega-por-que", resend, "usuarios-invitar-usuario-lo-que-no-podes-dar", resend, list,
  "usuario-invitacion-pendiente", "usuario-invitacion-enviada", "usuario-invitacion-sin-confirmar",
  again, "usuario-invitacion-no-se-pudo-enviar", "usuario-invitacion-por-telefono-sin-confirmar",
  "usuario-roles-lo-que-no-podes-dar", again,
];
const situations = readFileSync("docs/design/estudio/V7A/piloto.md", "utf8").split(/\r?\n/)
  .filter(line => /^\| U\d\d \| V/.test(line)).map((line, index) => {
    const [, code, pair, name] = line.split("|").map(cell => cell.trim());
    const [id, option] = pair.split(" · ");
    assert.equal(code, "U" + String(index + 1).padStart(2, "0"));
    for (const prefix of ["", "M-"]) {
      const board = boards.find(b => b.id === prefix + id);
      assert.equal(board?.props.estado.options[Number(option) - 1], name, prefix + id + " · " + code);
    }
    return { code, id, name, number: index + 1 };
  });
assert.equal(situations.length, 29);
assert.equal(sources.length, situations.length);
assert.equal(themes.length, 4);

const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" });
const problem = (method, path, status, code, detail, extra = {}) => ({
  method, path, status, contentType: "application/problem+json", body: { status, code, detail, traceId: "v7b", ...extra },
});

function setup(n, width) {
  const phone = width <= 390;
  const id = sources[n - 1];
  const stage = (n <= 15 && n !== 3) ? "base-12" : "base-12b";
  const entry = sample(stage, phone && id === list ? "m-" + id : id);
  const { app } = entry;
  const data = app.responses;
  const me = data.find(r => r.path === "/api/me").body;
  const first = data[0];
  const user = first.body;
  const endpoint = first.path;
  const error = (method, status, code, detail, extra) => {
    const result = problem(method, endpoint, status, code, detail, extra);
    data.unshift(result);
    return result;
  };
  let expected;
  if (n === 2) {
    const invite = sample("base-12b", "usuarios-invitar-usuario-lo-que-no-podes-dar");
    data.push(...invite.app.responses.filter(r => r.path === "/api/roles/paged"));
  }
  if ([4, 5, 6, 7, 12, 13, 21].includes(n)) {
    delete app.readyText;
    delete app.readyTexts;
  }
  // Al abrir una fila, la lista pide la ficha de esa persona.
  if (n === 3 || n === 17) data.push(...user.items.map(row => ({ method: "GET", path: "/api/users/" + row.memberId, status: 200, body: row })));
  if (n === 4) {
    app.hang = endpoint + "?*";
    app.readySelector = '[data-slot="first-load"]';
  }
  if ([5, 6, 21].includes(n)) {
    first.body = { ...user, items: [], totalCount: 0, totalPages: 0, hasNext: false };
    if (n === 5) {
      const counts = data.find(r => r.path === "/api/users/filter-counts");
      counts.body = { all: 0, active: 0, invited: 0, expired: 0, inactive: 0, pendingDeletion: 0 };
    } else app.path += encodeURIComponent("?search=sincoincidencias");
  }
  if (n === 7) {
    expected = error("GET", 429, "Security.RateLimit.Exceeded", "Límite", { retryAfter: 60 });
    expected.headers = { "Retry-After": "60" };
  }
  if (n === 11) {
    user.roles = [{ id: "role-owner", name: "Dueño", isSystemRole: true, scope: "Organization" }];
    expected = error("PUT", 409, "Tenancy.Member.LastTenantAdmin", "Tiene que quedar al menos un Dueño activo.");
  }
  if (n === 12) expected = error("GET", 404, "General.NotFound", "No disponible");
  if (n === 13) {
    me.permissions = ["users.read"];
    me.effectivePermissions = { organization: ["users.read"], companies: {}, platform: [] };
  }
  if (n === 14) expected = error("DELETE", 409, "General.ConcurrencyConflict", "La ficha cambió.");
  if (n === 15) {
    const put = { method: "PUT", path: endpoint, status: 200, body: { version: 2 } };
    data.unshift(put, { ...first, afterResponse: { method: "PUT", path: endpoint }, body: { ...user, companies: [], version: 2 } });
  }
  if (n === 16) {
    const expired = user.items.at(-1);
    expired.state = "Expired";
    expired.invitationExpiresAtUtc = "2026-10-12T15:00:00Z";
  }
  if (n === 20 || n === 29) {
    const updated = structuredClone(user);
    const destination = n === 20 ? updated.items.find(r => r.invitationDelivery === "Uncertain") : updated;
    const request = { method: "POST", path: "/api/users/invitations/" + destination.invitationId + "/resend" };
    destination.invitationId = "invitation-renewed";
    destination.invitationDelivery = "Sent";
    if (n === 20) data.unshift({ method: "GET", path: "/api/users/" + destination.memberId, afterResponse: request, status: 200, body: destination });
    data.unshift({ ...request, status: 200, body: destination.invitationId }, { ...first, afterResponse: request, body: updated });
  }
  return { entry, expected };
}

async function exercise(n, page) {
  const text = name => page.getByText(name, { exact: false }).first().waitFor();
  const dialog = page.getByRole("dialog").last();
  if (n === 2) {
    await button(page, "Invitar usuario").click();
    await dialog.waitFor();
  }
  if (n === 19 || n === 28) {
    const owner = page.getByRole("option", { name: "Dueño", exact: true });
    assert.equal(await owner.getAttribute("aria-disabled"), "true");
    await owner.scrollIntoViewIfNeeded();
    const rect = await owner.boundingBox();
    assert.ok(rect);
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
    assert.equal(await owner.getAttribute("aria-selected"), "false");
    await page.getByRole("tooltip").filter({ hasText: "Tiene permisos que no tenés." }).waitFor();
  }
  if ([3, 17, 19, 28].includes(n)) {
    const tip = page.locator('[data-slot="tooltip-content"]');
    await tip.waitFor();
    await tip.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
    assert.ok(await tip.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return rect.left >= 7 && rect.right <= innerWidth - 7 && el.scrollWidth <= el.clientWidth + 1;
    }), "La ayuda de entrega tiene que entrar completa con margen a ambos lados");
  }
  if (n === 4) assert.equal(await page.getByText("Ningún usuario coincide con los filtros").count(), 0);
  if (n === 5) await text("Todavía no hay usuarios en la organización");
  if (n === 6 || n === 21) {
    await text("Ningún usuario coincide con los filtros");
    assert.equal(await page.getByRole("searchbox").inputValue(), "sincoincidencias");
  }
  if (n === 7) assert.ok(await button(page, /^Reintentá en /).isDisabled());
  if (n === 9 || n === 15) {
    await button(page, "Acciones de Delta S.A.").press("Enter");
    const menu = page.getByRole("menuitem", { name: n === 9 ? "Cambiar roles" : "Quitar de la empresa", exact: true });
    if (n === 15) {
      const request = page.waitForRequest(r => r.method() === "PUT");
      await menu.click();
      await dialog.getByText("¿Quitar a Tomás Acosta de Delta S.A.?", { exact: true }).waitFor();
      await button(dialog, "Quitar").click();
      const body = (await request).postDataJSON();
      assert.equal(body.version, 1);
      assert.deepEqual(body.companies, []);
      await text("Quitamos a Tomás Acosta");
    } else {
      await menu.click();
      await dialog.waitFor();
    }
  }
  if (n === 10) {
    await button(page, "Agregar empresa").click();
    await dialog.waitFor();
  }
  if (n === 11) {
    await button(page, /^Roles de la organización/).click();
    await page.getByRole("option", { name: "Dueño", exact: true }).click();
    const done = button(page, /^Listo/);
    if (await done.isVisible()) await done.click();
    else await page.keyboard.press("Escape");
    await button(page, "Guardar cambios").click();
    await text("Tiene que quedar al menos un Dueño activo.");
  }
  if (n === 12) {
    await text("No encontramos esta página");
    assert.equal(await page.getByText("Tomás Acosta").count(), 0);
  }
  if (n === 13) {
    await page.getByRole("region", { name: "Acceso a la organización" }).waitFor();
    assert.equal(await button(page, /Guardar cambios|Agregar empresa|Más acciones/).count(), 0);
  }
  if (n === 14) {
    const tip = page.locator('[data-slot="page-cover"] [data-slot="info-tip"]');
    assert.ok(await tip.evaluate(el => getComputedStyle(el).color === getComputedStyle(el.closest('[data-slot="page-cover"]')).color), "Ayuda legible sobre la marca");
    await button(page, "Quitar de la organización").click();
    await button(dialog, "Quitar").click();
    await text(/Otra persona cambió esto mientras lo editabas|Alguien cambió esto/);
  }
  if (n === 16) await text("Vencida");
  if (n === 18 || n === 25) await button(dialog, "Reenviar").waitFor();
  if (n === 20 || n === 29) {
    const request = page.waitForRequest(r => r.method() === "POST");
    await button(dialog, "Reenviar").click();
    const sent = await request;
    assert.ok(sent.headers()["idempotency-key"]);
    await text("Reenviamos la invitación");
    if (n === 20) {
      const identity = button(page, "011 15-5555-8812");
      const path = "/api/users/" + await identity.getAttribute("data-detail-id");
      const response = page.waitForResponse(r => r.request().method() === "GET" && new URL(r.url()).pathname === path);
      await identity.click();
      assert.equal((await response).status(), 200);
      await dialog.getByText("Enviada", { exact: true }).waitFor();
      return;
    }
    await text("Enviada");
  }
}

async function capture(browser, situation, brand, width) {
  const { code, id, name, number } = situation;
  const { entry, expected } = setup(number, width);
  const key = [code, brand, width].join("-");
  await inspect(browser, entry, brand, width, async (app, context) => {
    await exercise(number, app);
    await app.evaluate(() => document.fonts.ready);
    assert.equal(await app.evaluate(() => document.documentElement.scrollWidth), width);
    await app.screenshot({ path: dir + "/" + key + ".jpg", animations: "disabled", quality: 85 });
    if (width === 390 || width === 1440) {
      const board = boards.find(item => item.id === (width === 390 ? "M-" : "") + id);
      const reference = await context.newPage();
      await reference.setContent(render(board, { brand, props: { estado: name } }), { waitUntil: "domcontentloaded" });
      await reference.waitForFunction(() => document.body.innerText.trim().length > 20);
      await reference.evaluate(() => document.fonts.ready);
      await reference.screenshot({ path: dir + "/" + key + "-ref.jpg", animations: "disabled", quality: 85 });
    }
    if (number === 2) await button(app.getByRole("dialog"), "Cancelar").click();
    if (number === 6) {
      await button(app, "Limpiar filtros").click();
      await app.waitForFunction(() => document.querySelector('input[type="search"]')?.value === "");
    }
  }, expected);
  console.log("OK", key);
}

export async function matrix(filters = []) {
  const tasks = themes.flatMap(({ id }) => widths.flatMap(width => situations.map(s => ({
    s, id, width, key: [s.code, id, width].join("-"),
  }))));
  const selected = tasks.filter(t => !filters.length || filters.includes(t.key));
  assert.equal(selected.length, filters.length || 464);
  mkdirSync(dir, { recursive: true });
  const template = readFileSync(new URL("./matriz-usuarios.html", import.meta.url), "utf8");
  const data = JSON.stringify({ situations, themes, widths }).replaceAll("<", "\\u003c");
  writeFileSync(dir + "/index.html", template.replace("DATA_HERE", () => data));
  const browser = await chromium.launch({ args: ["--disable-background-networking"] });
  const failures = [];
  async function next() {
    while (selected.length > 0) {
      const { s, id, width, key } = selected.shift();
      try { await capture(browser, s, id, width); }
      catch (error) {
        failures.push(key);
        console.error("ERROR", key, error.message.slice(0, 600));
      }
    }
  }
  try { await Promise.all([next(), next(), next()]); }
  finally { await browser.close(); }
  assert.deepEqual(failures, []);
}

if (import.meta.main) {
  await prepare();
  await matrix(process.argv.slice(2));
}
