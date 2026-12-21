import assert from "node:assert/strict";
import labels from "../src/locales/es/enums.json" with { type: "json" };
import { base12bSteps } from "./recorrido-usuario-base12b.mjs";
import { identityRow, inspectOwner, inspectRow, listIdentity, openCompanyMembers, openOrganization, visitAccount } from "./test-e2e-real-listas.mjs";
import { navigationResponses, responsesForAction } from "./test-e2e-real-whatsapp-action.mjs";

const get = (route) => (response) => new URL(response.url()).pathname === route && response.request().method() === "GET";

async function filteredItem(page, base, route, endpoint, filters) {
  const url = new URL(route, base);
  url.search = new URLSearchParams(filters).toString();
  const [reply] = await navigationResponses(page, [(response) => {
    const params = new URL(response.url()).searchParams;
    return get(endpoint)(response) && Object.entries(filters).every(([key, value]) => params.get(key) === value);
  }], () => page.goto(url.href));
  assert.equal(reply.status(), 200);
  const result = await reply.json();
  assert.equal(result.totalCount, 1, "La búsqueda identifica una sola fila de esta preparación.");
  assert.ok(result.items[0].id);
  return result.items[0];
}

async function returnToList(page, name, id, from) {
  await page.getByRole("link", { name, exact: true }).click();
  const route = new URL(page.url());
  assert.equal(route.pathname, from.pathname);
  for (const [key, value] of from.searchParams) assert.equal(route.searchParams.get(key), value);
  await page.waitForFunction((expected) => document.activeElement?.getAttribute("data-detail-id") === expected, id);
}

async function platformAccess(ctx, step) {
  const { platformPage: page, organization, base, owner, operator } = ctx;
  let tenant;
  await step("01", page, async () => {
    tenant = await filteredItem(page, base, "/plataforma/organizaciones", "/api/platform/tenants/paged", { search: organization });
    assert.equal(tenant.name, organization);
    const identity = listIdentity(page, tenant.id, organization);
    await inspectRow(page, identity, [organization, "Activa"]);
    await page.waitForFunction((id) => document.activeElement?.getAttribute("data-detail-id") === id, tenant.id);
    await openOrganization(page, organization, tenant.id);
    await page.getByRole("heading", { name: organization, exact: true }).waitFor();
    return "El detalle breve volvió a la identidad y Ver ficha completa abrió la organización de la preparación.";
  });
  const panel = page.getByRole("tabpanel");
  await step("02", page, async () => {
    await page.getByRole("tab", { name: /^Dueños/u }).click();
    const [reply] = await responsesForAction(page, [get("/api/platform/tenants/" + tenant.id)], () => inspectOwner(page, owner));
    assert.equal(reply.status(), 200);
    const detail = await reply.json();
    assert.equal(detail.id, tenant.id);
    assert.equal(detail.owners.length, 1);
    assert.equal(detail.owners[0].email, owner);
    await listIdentity(panel, detail.owners[0].id).waitFor();
    assert.equal(await panel.locator('[data-slot="row-actions"]').count(), 0);
    await page.getByRole("tab", { name: "Historial", exact: true }).click();
    await panel.waitFor();
    await panel.getByRole("status").waitFor({ state: "hidden" });
    // El alta por autoservicio de esta preparación no produce movimientos de Plataforma.
    await panel.getByText("Todavía no hay historial", { exact: true }).waitFor();
    assert.equal(await panel.locator('[data-slot="row-actions"]').count(), 0);
    assert.equal(await panel.getByRole("alert").count(), 0);
    return "Dueños confirmó identidad y estado sin acciones de fila. Historial mostró explícitamente el estado vacío.";
  });
  await step("03", page, async () => {
    await page.getByRole("tab", { name: /^Módulos/u }).click();
    const identity = panel.locator("button[data-detail-id]").first();
    const key = await identity.getAttribute("data-detail-id");
    assert.ok(key);
    const endpoint = "/api/platform/tenants/" + tenant.id + "/features";
    const writes = [];
    const watch = (request) => {
      if (new URL(request.url()).pathname.startsWith(endpoint) && request.method() !== "GET") writes.push(request.method());
    };
    page.on("request", watch);
    try {
      const [reply] = await responsesForAction(page, [get(endpoint)], () => identity.click());
      assert.equal(reply.status(), 200);
      const modules = (await reply.json()).filter((module) => module.key === key);
      assert.equal(modules.length, 1);
      const dialog = page.getByRole("dialog");
      const origin = dialog.getByText("Origen", { exact: true });
      await origin.waitFor();
      if (modules[0].source != null) {
        const label = labels.TenantFeatureSource[modules[0].source];
        assert.ok(label);
        assert.equal((await origin.locator("xpath=following-sibling::dd").innerText()).trim(), label);
      }
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.deepEqual(writes, []);
    } finally { page.off("request", watch); }
    return "El detalle mostró el origen y releyó el catálogo de esa organización sin cambiar el módulo.";
  });
  await step("04", page, async () => {
    const row = await filteredItem(page, base, "/plataforma/cuentas", "/api/platform/accounts/paged", { kind: "Operator", search: operator });
    const list = new URL(page.url());
    assert.equal(row.kind, "Operator");
    const account = await visitAccount(page, row.id, row.displayName || operator);
    assert.equal(account.kind, "Operator");
    assert.equal(account.primaryEmail, operator);
    assert.ok(account.operatorPermissions?.length);
    await page.getByRole("heading", { name: row.displayName || operator, exact: true }).waitFor();
    await page.getByRole("tab", { name: /^Permisos/u, selected: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Cambiar permisos", exact: true }).count(), 0);
    assert.equal(await page.getByRole("button", { name: `Acciones de ${row.displayName || operator}`, exact: true }).count(), 0);
    await returnToList(page, "Volver a Cuentas", row.id, list);
    return "Se leyeron permisos individuales sin autoedición. Regresaron el filtro de operadores, la búsqueda y el foco.";
  });
}

async function businessAccess(ctx, step) {
  const { page, organization, owner, base } = ctx;
  const roles = base12bSteps(ctx);
  await step("05", page, roles["01"]);
  await step("06", page, roles["02"]);
  let company, list;
  const name = organization + " Centro";
  await step("07", page, async () => {
    company = await filteredItem(page, base, "/org/empresas", "/api/companies/paged", { search: name });
    assert.equal(company.name, name);
    list = new URL(page.url());
    const [reply] = await responsesForAction(page, [get("/api/companies/" + company.id)], () =>
      inspectRow(page, listIdentity(page, company.id, name), [name]));
    assert.equal(reply.status(), 200);
    assert.equal((await reply.json()).id, company.id);
    await openCompanyMembers(page, name, company.id);
    await page.getByRole("heading", { name, exact: true }).waitFor();
    return "La consulta confirmó la primera empresa y el menú de esa misma fila abrió Miembros.";
  });
  await step("08", page, async () => {
    const panel = page.getByRole("tabpanel");
    await page.getByRole("tab", { name: /^Miembros/u, selected: true }).waitFor();
    const identity = listIdentity(panel, null);
    await identity.waitFor();
    assert.equal(await identity.count(), 1, "La persona invitada a la organización sin empresa no debe figurar en sus miembros.");
    const memberId = await identity.getAttribute("data-detail-id");
    assert.ok(memberId);
    const [reply] = await responsesForAction(page, [get("/api/companies/" + company.id + "/members/paged")], () =>
      inspectRow(page, identity, [owner, "Activo"]));
    assert.equal(reply.status(), 200);
    const member = (await reply.json()).items.find((item) => item.memberId === memberId);
    assert.equal(member?.email, owner);
    assert.equal(member.state, "Active");
    assert.equal(await identityRow(page, listIdentity(page, memberId)).count(), 1);
    await returnToList(page, "Volver a Empresas", company.id, list);
    return "La membresía activa es local a la empresa. Se recuperaron la búsqueda y el foco.";
  });
  await ctx.signOut(page, organization);
}

export const accessJourney = Object.freeze({
  claves: Object.freeze(["v7c-accesos"]),
  title: "V7C · Accesos, empresas y organizaciones",
  definitions: [
    { id: "V7C-01", title: "Organizaciones", expected: "Consultar por nombre y entrar a la ficha desde el menú de la misma fila." },
    { id: "V7C-02", title: "Dueños e Historial", expected: "Identificar al Dueño activo por su correo y comprobar que las filas son de consulta." },
    { id: "V7C-03", title: "Módulos", expected: "Comparar el origen del módulo sin habilitarlo ni desactivarlo." },
    { id: "V7C-04", title: "Operador actual", expected: "Abrir sus permisos individuales y volver al filtro sin posibilidad de autoedición." },
    { id: "V7C-05", title: "Permisos incluidos", expected: "Guardar un rol con lectura incluida y protegida." },
    { id: "V7C-06", title: "Dos sesiones", expected: "Cambiar un rol por el menú. La segunda sesión recibe 403 al delegar lo revocado." },
    { id: "V7C-07", title: "Empresas", expected: "Abrir el detalle de la empresa y elegir Ver miembros desde el menú." },
    { id: "V7C-08", title: "Miembros", expected: "Distinguir el acceso a la organización de la asignación local y volver a la lista con foco." },
  ],
  manual: ["Comprobar la consulta, la selección de acciones y el retorno del foco en un teléfono físico con lector de pantalla."],
  async run(ctx) {
    const step = (id, target, action) => ctx.record("V7C-" + id, ctx.width, () => target, action, (error) => error.name);
    await platformAccess(ctx, step);
    await businessAccess(ctx, step);
  },
});
