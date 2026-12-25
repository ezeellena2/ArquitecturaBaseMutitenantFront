import assert from "node:assert/strict";
import { act, apiResponse, enableModule, pick, sessionOf } from "./recorrido-usuario-forms.mjs";
import { signOutOwnerFromHome } from "./recorrido-usuario-formularios.mjs";

const settingsPath = "/org/configuracion";
const listPath = settingsPath + "/integraciones";
const integrationsApi = "/api/organization/integrations";
export const mcpDefinitions = [
  { id: "MCP-01", title: "Integraciones · Habilitar y preparar el rol", expected: "Plataforma habilita Integraciones en Módulos con motivo. La Dueña ve el área Integraciones en Roles y guarda un rol de lectura que se puede asignar." },
  { id: "MCP-02", title: "Integraciones · Administrar una credencial de la organización", expected: "La Dueña entra desde Configuración, carga los datos, los revisa y crea una credencial. Ve el secreto una vez, abre su ficha desde el listado y ve los comentarios. Puede rotar el secreto y dar de baja la credencial." },
  { id: "MCP-03", title: "Integraciones · Crear a pedido en Plataforma", expected: "El operador ve las integraciones de la organización, completa el motivo obligatorio, recibe el secreto una sola vez y vuelve al listado." },
];

async function createRole(page, base, name) {
  await page.goto(new URL("/org/roles/nuevo", base).href);
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill(name);
  await pick(page, page, "Vale en", "Toda la organización");
  await page.getByRole("button", { name: "Abrir o cerrar Integraciones", exact: true }).waitFor();
  await page.getByRole("button", { name: "Abrir o cerrar Roles", exact: true }).click();
  await page.getByRole("checkbox", { name: "Ver roles", exact: true }).click();
  await act(page, apiResponse("POST", "/api/roles"), () =>
    page.getByRole("button", { name: "Crear rol", exact: true }).filter({ visible: true }).last().click(), { status: 201 });
  await page.getByRole("heading", { name, exact: true }).waitFor();
}

async function chooseRole(page, form, role, width) {
  await pick(page, form, "Roles de la organización", role);
  if (width === 390) await page.getByRole("button", { name: "Listo (1)", exact: true }).click();
  else await page.keyboard.press("Escape");
  await page.getByRole("listbox").waitFor({ state: "hidden" });
}

/** Al crear en la organización, la entrega es el último paso de la página. Al rotar y en Plataforma, un diálogo. */
async function dismissSecret(page, dialogName) {
  const secret = dialogName ? page.getByRole("dialog", { name: dialogName }) : page.getByRole("main");
  await secret.locator("code").first().waitFor();
  assert.ok(await secret.locator("code").first().evaluate((node) => node.textContent.startsWith("abmi_")), "La respuesta presenta el secreto una sola vez.");
  await secret.getByRole("button", { name: "Listo", exact: true }).click();
  if (dialogName) await secret.waitFor({ state: "hidden" });
  else await page.waitForURL((url) => url.pathname === listPath);
  // La dirección cambia antes de que termine de cargar el listado: se espera a que la entrega salga de la pantalla.
  await page.locator("code").filter({ hasText: /abmi_/u }).first().waitFor({ state: "detached" });
}

async function createCredential(page, form, api, { role, name, width }) {
  await form.getByRole("textbox", { name: "Nombre", exact: true }).fill(name);
  await chooseRole(page, form, role, width);
  const create = form.getByRole("button", { name: "Crear integración", exact: true }).filter({ visible: true }).last();
  const platform = api !== integrationsApi;
  if (!platform) {
    await form.getByRole("button", { name: "Revisar", exact: true }).click();
    await form.getByRole("heading", { name: "Revisá el acceso", exact: true }).waitFor();
    await form.getByRole("button", { name: "Volver", exact: true }).click();
    assert.equal(await form.getByRole("textbox", { name: "Nombre", exact: true }).inputValue(), name, "Volver conserva los datos.");
    await form.getByRole("button", { name: "Revisar", exact: true }).click();
  } else {
    await create.click();
    await form.getByText("Escribí el motivo.", { exact: true }).waitFor();
    await form.getByRole("textbox", { name: "Motivo", exact: true }).fill("La Dueña lo solicitó durante el recorrido.");
  }
  await act(page, apiResponse("POST", api), () => create.click(), { status: 201 });
  await dismissSecret(page, platform ? /^Creamos «/u : undefined);
}

async function credentialAction(page, id, name, action, responseStatus) {
  const rotate = action === "rotate";
  await page.getByRole("button", { name: "Acciones de " + name, exact: true }).click();
  await page.getByRole("menuitem", { name: rotate ? "Rotar el secreto" : "Dar de baja", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: rotate ? /^¿Rotar el secreto/u : /^¿Dar de baja/u });
  await act(page, apiResponse("POST", integrationsApi + "/" + id + "/" + action), () =>
    dialog.getByRole("button", { name: rotate ? "Rotar secreto" : "Dar de baja", exact: true }).click(), { status: responseStatus });
  await dialog.waitFor({ state: "hidden" });
  if (rotate) await dismissSecret(page, /^Secreto nuevo de/u);
}

export async function runMcpJourney(ctx) {
  const { page, platformPage, width, base, owner, operator, record } = ctx;
  const role = "Lectura MCP " + width;
  const orgName = "BI de ventas " + width;
  const platformName = "Servicio a pedido " + width;
  const diagnostic = (screen) => () => "Revisar la pantalla en " + new URL(screen.url()).pathname + ".";
  try {
    await ctx.login(owner, "business", page);
    await page.waitForURL((url) => url.pathname === "/org");
    const { tenantId } = await sessionOf(page);
    await record("MCP-01", width, () => page, async () => {
      await enableModule(platformPage, base, tenantId, "Integraciones", "Habilitación para el recorrido de MCP.", operator);
      await createRole(page, base, role);
      return "Módulo habilitado y rol de lectura guardado.";
    }, diagnostic(page));
    await record("MCP-02", width, () => page, async () => {
      await page.goto(new URL(settingsPath, base).href);
      await page.getByRole("link", { name: "Integraciones", exact: true }).click();
      await page.getByRole("link", { name: "Nueva integración", exact: true }).click();
      await createCredential(page, page, integrationsApi, { role, name: orgName, width });
      await page.getByRole("button", { name: orgName, exact: true }).click();
      await page.getByRole("link", { name: "Abrir la ficha", exact: true }).click();
      await page.getByRole("heading", { name: "Comentarios del agente", exact: true }).waitFor();
      await page.getByText("Todavía no hay comentarios.", { exact: true }).waitFor();
      const id = new URL(page.url()).pathname.split("/").at(-1);
      await credentialAction(page, id, orgName, "rotate", 200);
      await credentialAction(page, id, orgName, "revoke", 204);
      await page.getByText("De baja", { exact: true }).first().waitFor();
      return "Alta y rotación con secreto efímero, comentarios vacíos y baja visible.";
    }, diagnostic(page));
    await record("MCP-03", width, () => platformPage, async () => {
      await platformPage.goto(new URL("/plataforma/organizaciones/" + tenantId, base).href);
      await platformPage.getByRole("tab", { name: "Integraciones", exact: true }).click();
      await platformPage.getByRole("button", { name: "Crear a pedido", exact: true }).click();
      const form = platformPage.getByRole("dialog", { name: "Crear integración a pedido", exact: true });
      const api = "/api/platform/tenants/" + tenantId + "/integrations";
      await createCredential(platformPage, form, api, { role, name: platformName, width });
      await platformPage.getByText(platformName, { exact: true }).first().waitFor();
      return "Creación a pedido con motivo validado y credencial visible en el listado.";
    }, diagnostic(platformPage));
  } finally {
    await signOutOwnerFromHome(ctx).catch(() => {});
  }
}
