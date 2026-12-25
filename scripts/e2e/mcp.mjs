import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { chromium, request } from "playwright";
import { assistantApi, assistantLogin } from "../assistant-real-ui.mjs";
import { baseUrl, createEnvironment } from "../recorrido-usuario-entorno.mjs";

const mcpUrl = new URL("/mcp", baseUrl);
const organizationRoute = "/api/organization/integrations";
const listRoute = "/org/configuracion/integraciones";
const operatorEmail = "e2e-a1-operator@example.test";
const initialPermissions = ["users.read", "users.invite", "users.manage", "roles.manage", "companies.read"];
const viewport = { width: 1440, height: 900 };

async function api(page, route, status, request = {}) {
  const result = await assistantApi(page, { route, ...request });
  assert.equal(result.status, status, `${request.method ?? "GET"} ${route}`);
  return result.body;
}

async function addRole(page, name, permissions) {
  return api(page, "/api/roles", 201, { method: "POST", key: randomUUID(),
    body: { name, description: null, scope: "Organization", companyId: null, permissions } });
}

async function setModule(page, tenantId, enabled) {
  const route = `/api/platform/tenants/${tenantId}/features`;
  const features = await api(page, route, 200);
  const feature = features.find((candidate) => candidate.key === "integrations");
  assert.ok(feature, "Plataforma debe listar el módulo Integraciones.");
  if (feature.enabled !== enabled) {
    await api(page, `${route}/integrations`, 200, { method: "PUT",
      body: { enabled, source: "Manual", version: feature.version, reason: "Verificar el canal MCP aislado" } });
  }
}

async function copySecret(page, dialog = page) {
  await dialog.getByText(mcpUrl.href, { exact: true }).waitFor();
  await dialog.getByRole("button", { name: "Copiar", exact: true }).click();
  await dialog.getByRole("status").filter({ hasText: "Copiamos el secreto." }).waitFor();
  const secret = await page.evaluate(async () => {
    const copied = await navigator.clipboard.readText();
    await navigator.clipboard.writeText("");
    return copied;
  });
  assert.ok(/^abmi_[A-Za-z0-9_-]{8}_[A-Za-z0-9_-]{43}$/u.test(secret), "El botón copia una credencial MCP válida.");
  await dialog.getByRole("button", { name: "Listo", exact: true }).click();
  if (dialog === page) await page.waitForURL((url) => url.pathname === listRoute);
  else await dialog.waitFor({ state: "hidden" });
  assert.equal(await page.locator("code").filter({ hasText: /^abmi_/u }).count(), 0, "El secreto deja de mostrarse.");
  return secret;
}

async function createFromScreen(page, name, roleName) {
  await page.goto(new URL(listRoute, baseUrl).href);
  await page.getByRole("link", { name: "Nueva integración", exact: true }).click();
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill(name);
  await page.getByRole("button", { name: /^Roles de la organización/u }).click();
  await page.getByRole("option", { name: roleName, exact: true }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Revisar", exact: true }).click();
  await page.getByRole("heading", { name: "Revisá el acceso", exact: true }).waitFor();
  await page.getByRole("button", { name: "Crear integración", exact: true }).click();
  return copySecret(page);
}

// El SDK negocia y llama por Streamable HTTP; el mismo transporte local que usa Chromium acepta el certificado del entorno aislado.
function localFetch(request) {
  return async (input, options = {}) => {
    const url = new URL(input instanceof Request ? input.url : input);
    assert.equal(url.href, mcpUrl.href, "El cliente aislado solo puede hablar con su servidor MCP.");
    const response = await request.fetch(url.href, {
      method: options.method,
      headers: Object.fromEntries(new Headers(options.headers)),
      data: options.body,
      maxRedirects: 0,
    });
    try {
      const status = response.status();
      const bytes = [204, 205, 304].includes(status) ? null : await response.body();
      return new Response(bytes, { status, headers: response.headers() });
    } finally { await response.dispose(); }
  };
}

async function connect(request, secret, clients) {
  const client = new Client({ name: "verificacion-mcp-kan-341", version: "1.0.0" });
  clients.push(client);
  const transport = new StreamableHTTPClientTransport(mcpUrl, {
    requestInit: { headers: { Authorization: `Bearer ${secret}` } },
    fetch: localFetch(request),
  });
  await client.connect(transport);
  return client;
}

async function call(client, name, args = {}, expectedError) {
  const result = await client.callTool({ name, arguments: args });
  assert.equal(Boolean(result.isError), expectedError !== undefined, `Resultado de ${name}`);
  if (expectedError) assert.equal(result.structuredContent?.code, expectedError, name);
  return result.structuredContent;
}

async function checkStatus(request, secret, status) {
  const response = await request.post(mcpUrl.href, { data: { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
    headers: { Authorization: `Bearer ${secret}`, Accept: "application/json, text/event-stream" } });
  try {
    assert.equal(response.status(), status, "Estado HTTP MCP para una credencial que ya no puede entrar.");
    if (status === 401) assert.equal((await response.json()).code, "Integrations.Credential.Invalid");
  } finally { await response.dispose(); }
}

async function assertSingleEmail(env, email, before) {
  let messages = [];
  for (const until = Date.now() + 45_000; messages.length === 0 && Date.now() < until;) {
    messages = await env.messages(email, before);
    if (messages.length === 0) await delay(250);
  }
  assert.equal(messages.length, 1, "La invitación idempotente encola un solo correo.");
}

async function checkWrites(client, env, tag, invitationRole) {
  const roleRequest = { name: `Rol MCP ${tag}`, scope: "Organization", permissions: ["users.read"], idempotencyKey: randomUUID() };
  const role = await call(client, "roles_create_v1", roleRequest);
  assert.ok(role?.id, "El alta de un rol devuelve su id.");
  const repeated = await call(client, "roles_create_v1", roleRequest);
  assert.equal(repeated.id, role.id, "La misma clave conserva el rol creado.");
  await call(client, "roles_create_v1", { ...roleRequest, name: "Nombre distinto" }, "Request.IdempotencyKeyReused");

  const email = `e2e-mcp-invite-${tag}@example.test`;
  const before = new Set(await env.files());
  const invitationRequest = { email, roles: [invitationRole], idempotencyKey: randomUUID() };
  const invitation = await call(client, "users_invite_v1", invitationRequest);
  const replay = await call(client, "users_invite_v1", invitationRequest);
  assert.ok(invitation?.invitationId && invitation.invitationId === replay?.invitationId, "La invitación repetida conserva el mismo id.");
  await assertSingleEmail(env, email, before);

  return role.id;
}

async function rotate(page, name) {
  await page.getByRole("button", { name: `Acciones de ${name}` }).click();
  await page.getByRole("menuitem", { name: "Rotar el secreto", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Rotar secreto", exact: true }).click();
  return copySecret(page, page.getByRole("dialog", { name: `Secreto nuevo de «${name}»`, exact: true }));
}

async function revoke(page, name) {
  await page.getByRole("button", { name: `Acciones de ${name}` }).click();
  await page.getByRole("menuitem", { name: "Dar de baja", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Dar de baja", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
}

async function checkOtherTenant(browser, env, platform, tag, request, clients, foreignRole) {
  const email = `e2e-rep-mcp-${tag}@example.test`;
  const { tenantId } = await env.command("reports", { kind: "secondOrganization", email, name: `Organización MCP B ${tag}` });
  await setModule(platform, tenantId, true);
  const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport });
  try {
    const other = await context.newPage();
    await assistantLogin(other, env, baseUrl, email, "business");
    const roleId = await addRole(other, `Operador MCP B ${tag}`, ["roles.manage"]);
    const added = await api(other, organizationRoute, 201, { method: "POST", key: randomUUID(),
      body: { name: "Agente B", roles: [{ roleId }], expiresInDays: 30 } });
    const client = await connect(request, added.secret, clients);
    await call(client, "roles_edit_v1", { target: foreignRole.id, version: foreignRole.version, name: "Ajeno" }, "Roles.Role.NotFound");
  } finally { await context.close(); }
}

export async function runMcpRealE2E({ build = false } = {}) {
  const env = await createEnvironment({ build });
  const clients = [];
  let browser;
  let external;
  try {
    await env.command("platform", { kind: "prepare" });
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport });
    external = await request.newContext({ ignoreHTTPSErrors: true });
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseUrl.origin });
    const page = await context.newPage();
    const platform = await context.newPage();
    await assistantLogin(page, env, baseUrl, env.businessEmail, "business");
    await assistantLogin(platform, env, baseUrl, operatorEmail, "platform");
    const { activeTenantId: tenantId } = await api(page, "/api/me", 200);
    const tag = randomUUID().slice(0, 8);
    const name = `Agente MCP ${tag}`;
    const integrationRole = `Permisos de MCP ${tag}`;
    await setModule(platform, tenantId, true);
    const roleId = await addRole(page, integrationRole, initialPermissions);
    const invitationRole = `Consulta MCP ${tag}`;
    await addRole(page, invitationRole, ["users.read"]);
    const secret = await createFromScreen(page, name, integrationRole);

    const client = await connect(external, secret, clients);
    const listed = (await client.listTools()).tools.map((tool) => tool.name);
    for (const tool of ["org_users_v1", "roles_create_v1", "roles_edit_v1", "roles_remove_v1", "members_v1", "submit_feedback_v1"])
      assert.ok(listed.includes(tool), `Falta la herramienta habilitada ${tool}.`);
    assert.deepEqual((await client.listResources()).resources, []);
    const users = await call(client, "org_users_v1", { page: 1, pageSize: 10 });
    assert.ok(users?.value?.items?.length > 0, "El cliente puede leer a los usuarios de su organización.");
    const report = await call(client, "members_v1", { metrics: [{ key: "count" }] });
    assert.ok(Array.isArray(report?.rows) && report.rows.length > 0, "El reporte members@1 devuelve filas agregadas.");

    const writtenRoleId = await checkWrites(client, env, tag, invitationRole);
    const organizationAudit = await api(page, "/api/organization/audit?actorKind=Integration", 200);
    assert.ok(organizationAudit.items.some((entry) => entry.actorKind === "Integration" && entry.actorText === `Integración ${name}`),
      "La auditoría de la organización muestra la integración que escribió.");
    const created = await api(page, `/api/roles/${writtenRoleId}`, 200);
    const updated = await call(client, "roles_edit_v1", {
      target: created.id, version: created.version, permissions: ["users.invite"],
    });
    await call(client, "roles_edit_v1", {
      target: created.id, version: created.version, name: "La versión ya cambió",
    }, "General.ConcurrencyConflict");
    assert.ok(updated?.version !== created.version, "Editar el rol devuelve la versión nueva.");
    assert.equal((await call(client, "roles_remove_v1", { target: created.id, version: updated.version })).removed, true);
    await api(page, `/api/roles/${created.id}`, 404);

    const detail = `El agente no encontró su filtro de prueba ${tag}`;
    assert.ok(!listed.includes("form_catalogs_v1"), "La credencial no puede usar el catálogo de Formularios.");
    await call(client, "submit_feedback_v1", { kind: "missing", tool: "form_catalogs_v1", detail }, "Validation.Failed");
    await call(client, "submit_feedback_v1", { kind: "missing", tool: "org_users_v1", detail: "" }, "Validation.Failed");
    assert.equal((await call(client, "submit_feedback_v1", { kind: "missing", tool: "org_users_v1", detail })).received, true);
    await page.getByRole("button", { name, exact: true }).click();
    await page.getByRole("link", { name: "Abrir la ficha", exact: true }).click();
    await page.getByRole("heading", { name: "Comentarios del agente", exact: true }).waitFor();
    await page.getByRole("button", { name: /^Le faltó algo/u }).click();
    const comment = page.getByRole("dialog", { name: "Le faltó algo", exact: true });
    await comment.getByText(detail, { exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await comment.waitFor({ state: "hidden" });

    const newer = await rotate(page, name);
    await checkStatus(external, secret, 401);
    const afterRotation = await connect(external, newer, clients);
    await afterRotation.listTools();
    await revoke(page, name);
    await checkStatus(external, newer, 401);

    const foreignId = await addRole(page, `Rol ajeno a B ${tag}`, ["users.read"]);
    const foreign = await api(page, `/api/roles/${foreignId}`, 200);
    await checkOtherTenant(browser, env, platform, tag, external, clients, foreign);

    const reason = `Alta a pedido de la organización MCP ${tag}`;
    const operator = await api(platform, `/api/platform/tenants/${tenantId}/integrations`, 201, { method: "POST", key: randomUUID(),
      body: { name: `Integración de Plataforma ${tag}`, roles: [{ roleId }], expiresInDays: 30, reason } });
    const audit = await api(platform, `/api/platform/audit?tenantId=${tenantId}`, 200);
    assert.ok(audit.items.some((event) => event.targetTenantId === tenantId && event.reason === reason), "El alta a pedido deja el motivo en la auditoría.");
    await setModule(platform, tenantId, false);
    await checkStatus(external, operator.secret, 404);

    process.stdout.write("CHECK OK MCP KAN-341 · secreto, herramientas, escrituras, reporte, aislamiento, auditoría y comentarios\n");
  } finally {
    await Promise.allSettled(clients.map((client) => client.close()));
    await external?.dispose();
    await browser?.close();
    await env.stop();
  }
}
