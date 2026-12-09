import { writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { boardWidths, caseId, meOf } from "./galeria-etapa-12.mjs";
import { platformAccountDetailFixture } from "../src/test/mocks/platformAccountDetail.ts";
import { platformPermissionsFixture } from "../src/test/mocks/platformPermissions.ts";
import { platformSettingsCaptureResponses } from "../src/test/mocks/platformSettings.ts";
import { visualOperator } from "../src/test/mocks/currentUsers.ts";

const now = "2026-12-08T16:00:00Z";
const settings = "/org/configuracion";
const listPath = settings + "/integraciones";
const newPath = listPath + "/nueva";
const orgApi = "/api/organization/integrations";
const tenantRoute = "/plataforma/organizaciones/grupo-delta";
const tenantApi = "/api/platform/tenants/grupo-delta";
const platApi = tenantApi + "/integrations";
const owner = meOf();
const api = (method, path, body, status = 200, query) => ({ method, path, status, body, ...(query ? { query } : {}) });
const paged = (items) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
const click = (role, name, exact = true) => ({ type: "click", role, name, exact });
const fill = (name, value) => ({ type: "fill", role: "textbox", name, value, exact: true });
const sectionScroll = (name) => ({ type: "scroll", role: "heading", name, exact: true });
const menu = (name, action) => [click("button", "Acciones de " + name), click("menuitem", action)];
const credentialRole = (roleId, roleName, companyId = null, companyName = null) => ({ roleId, roleName, companyId, companyName });
const credential = (id, name, last4, expiresAtUtc, roles, extra) => ({
  id, name, last4, expiresAtUtc, roles, prefix: "7Kq2xR9m", status: "active", lastUsedAtUtc: "2026-12-08T17:32:00Z",
  version: 2, description: "El tablero de inteligencia comercial.", createdAtUtc: "2026-12-08T13:15:00Z",
  createdBy: { kind: "user", name: "Lucía Fernández" }, revokedAtUtc: null, ...extra,
});
const sales = credential("ventas", "BI de ventas", "8f2a", "2027-03-08T15:00:00Z", [credentialRole("auditor", "Auditor")]);
const agent = credential("compras", "Agente de compras", "41c7", "2026-12-14T15:00:00Z",
  [credentialRole("ventas", "Ventas", "norte", "Delta Norte S.A.")], { lastUsedAtUtc: "2026-12-08T12:05:00Z" });
const expired = credential("erp", "ERP contable", "c09e", "2026-12-01T03:00:00Z", [credentialRole("rrhh", "Recursos humanos")],
  { status: "expired", lastUsedAtUtc: "2026-12-01T02:58:00Z" });
const revoked = credential("gerencia", "Tablero de gerencia", "77d1", "2027-04-15T15:00:00Z", [credentialRole("auditor", "Auditor")],
  { status: "revoked", revokedAtUtc: "2026-11-20T18:00:00Z", lastUsedAtUtc: "2026-11-19T21:40:00Z" });
const rows = [agent, sales, credential("stock", "Conector de stock", "5b30", "2027-06-06T15:00:00Z",
  [credentialRole("ventas-mayoristas", "Ventas mayoristas"), credentialRole("deposito", "Depósito", "sur", "Delta Sur S.R.L.")],
  { lastUsedAtUtc: null }), expired, revoked];
const sampleSecret = "abmi_7Kq2xR9m_Zr4V1tXw8bN3pLq6sYc0dFh2jKm5nPq7rSt9uVwe41b";
const comments = [
  { id: "missing", kind: "missing", tool: "org_users_v1", detail: "Necesitaba filtrar los usuarios por fecha de alta.", traceId: null, createdAtUtc: "2026-12-08T17:35:00Z" },
  { id: "error", kind: "error", tool: null, detail: "Probé con <limit>200</limit> en el pedido y tampoco cambió nada.", traceId: null, createdAtUtc: "2026-12-08T14:02:00Z" },
  { id: "unclear", kind: "unclear", tool: "catalogoptions_edit_v1", detail: "No queda claro qué identifica «target».", traceId: null, createdAtUtc: "2026-12-07T19:48:00Z" },
];
const chooseRole = (width) => [click("button", "Roles de la organización", false), click("option", "Auditor"),
  width === 1440 ? { type: "press", role: "option", name: "Auditor", key: "Escape" } : click("button", "Listo (1)")];
const filled = (width) => [fill("Nombre", "BI de ventas"), fill("Descripción", "El tablero de inteligencia comercial."), ...chooseRole(width)];
const orgShell = [
  api("GET", "/api/me", { ...owner, features: [...owner.features, "integrations"],
    effectivePermissions: { ...owner.effectivePermissions, organization: [...owner.effectivePermissions.organization, "integrations.manage"] } }),
  api("GET", "/api/organization/whatsapp/untaken", { customers: 0, internal: null }),
  api("GET", "/api/organization/settings", { name: "Grupo Delta", defaultCulture: "es-AR", defaultTimeZoneId: "America/Argentina/Buenos_Aires", defaultCurrency: "ARS", version: 4 }),
  api("GET", "/api/organization/settings/domains/paged", paged([{ id: "dominio", domain: "delta.ejemplo.com", status: "Verified", managedEmailCount: 10, version: 1 }])),
  api("GET", orgApi + "/roles", paged([{ id: "auditor", name: "Auditor" }, { id: "rrhh", name: "Recursos humanos" }])),
];
const operator = { ...visualOperator, effectivePermissions: { ...visualOperator.effectivePermissions,
  platform: [...new Set([...visualOperator.effectivePermissions.platform, "platform.tenants.read", "platform.tenants.manage", "platform.integrations.manage", "platform.integrations.read", "platform.accounts.manage", "platform.accounts.read", "platform.operators.manage", "platform.settings.read", "platform.settings.manage"])] } };
const tenant = { id: "grupo-delta", name: "Grupo Delta", status: "Active", source: "SelfService", createdAtUtc: "2026-01-12T15:00:00Z",
  companyCount: 3, memberCount: 12, version: 4, owners: [{ id: "lucia", displayName: "Lucía Fernández", email: "lucia.fernandez@delta.ejemplo.com", identityStatus: "Active", membershipStatus: "Active" }] };
const feature = (enabled) => ({ key: "integrations", enabled, source: enabled ? "Manual" : "Plan", expiresOn: null, version: 1 });
const platformShell = [
  api("GET", "/api/me", operator), api("GET", tenantApi, tenant),
  api("GET", tenantApi + "/history", { items: [], nextCursor: null, hasMore: false }),
  api("GET", platApi + "/roles", paged([{ id: "auditor", name: "Auditor" }])),
];
const inventory = (items = rows) => [
  api("GET", orgApi, paged(items.filter((row) => row.status === "expired")), 200, { status: "expired" }), api("GET", orgApi, paged(items)),
];
const platformInventory = (enabled = true) => [api("GET", tenantApi + "/features", [feature(enabled)]), api("GET", platApi, paged(rows))];
const tenantSection = [click("tab", "Integraciones")];
const listUrl = (width) => width === 1440 ? settings : listPath;
const fixturePath = (fixture, route) => "/src/test/etapa8VisualApp.html?" + new URLSearchParams({ as: fixture, route });
const asApp = (width, data) => {
  const fixture = data.platform ? "visual-operator" : "visual-owner";
  return { path: fixturePath(fixture, typeof data.route === "function" ? data.route(width) : data.route),
    captureMode: "harness", site: "main", userFixture: fixture, now, readySelector: data.readySelector ?? "main",
    ...data.readyText && { readyText: data.readyText }, ...data.actions && { actions: typeof data.actions === "function" ? data.actions(width) : data.actions },
    responses: [...data.responses, ...(data.platform ? platformShell : orgShell)] };
};

const caseOf = (board, group, state, data, props = { estado: state }) => boardWidths(board).map((width) => ({
  id: caseId(board, state, width), group, board, state, stateKey: Object.keys(props).find((key) => props[key] === state), props,
  viewport: { width, height: width === 1440 ? 900 : 844 }, label: state, captureExtent: "viewport", app: asApp(width, data),
}));
const pair = (board, group, state, data) => ["", "M-"].flatMap((prefix) => caseOf(prefix + board, group, state, data));
const platformTenant = (state, mobile, data) => [
  ...caseOf("Organizacion-MCP", "plataforma", state, { ...data, platform: true, route: tenantRoute }, { pestana: "Integraciones", mcp: state }),
  ...caseOf("M-Organizacion-MCP", "plataforma", mobile, { ...data, platform: true, route: tenantRoute }),
];

export const gallery = {
  version: 1, stage: "integraciones-mcp", issuer: "http://localtest.me:5192",
  evidence: "KAN-341. Tableros aprobados de Integraciones MCP con datos ficticios, en tres anchos. Los tableros compartidos muestran también zonas de KAN-475 y KAN-476.",
  pending: [],
  cases: [
    ...pair("MCP-Integraciones-Org", "listado", "Con integraciones", { route: listUrl, responses: inventory(), readyText: "Agente de compras" }),
    ...pair("MCP-Integraciones-Org", "listado", "Sin integraciones", { route: listUrl, responses: inventory([]), readyText: "Todavía no hay integraciones." }),
    ...caseOf("M-MCP-Integraciones-Org", "listado", "Configuración: la entrada", { route: settings, responses: inventory(), readyText: "5 integraciones" }),
    ...caseOf("MCP-Integracion-Alta", "alta", "Nueva: vacía", { route: newPath, responses: [], readyText: "Roles de la organización" }),
    ...pair("MCP-Integracion-Alta", "alta", "Nueva: llena", { route: newPath, responses: [], actions: filled, readyText: "Auditor" }),
    ...pair("MCP-Integracion-Secreto", "secreto", "Recién creada", { route: newPath, responses: [...inventory(), api("POST", orgApi, { ...sales, secret: sampleSecret }, 201)],
      actions: (width) => [...filled(width), click("button", "Crear integración")], readySelector: '[role="dialog"]', readyText: "Dirección del servidor MCP" }),
    ...pair("MCP-Integracion-Secreto", "secreto", "Después de rotar", { route: listUrl,
      responses: [...inventory(), api("POST", orgApi + "/erp/rotate", { ...expired, status: "active", expiresAtUtc: "2027-03-08T15:00:00Z", secret: sampleSecret })],
      actions: [...menu("ERP contable", "Rotar el secreto"), click("button", "Rotar secreto")], readySelector: '[role="dialog"]', readyText: "El secreto anterior ya no anda." }),
    ...pair("MCP-Integracion-Rotar", "rotacion", "Confirmación", { route: listUrl, responses: inventory(), actions: menu("ERP contable", "Rotar el secreto"),
      readySelector: '[role="dialog"]', readyText: "Vence en" }),
    ...pair("MCP-Integracion-Baja", "baja", "Confirmación", { route: listUrl, responses: inventory(), actions: menu("BI de ventas", "Dar de baja"),
      readySelector: '[role="dialog"]', readyText: "Deja de andar en el acto" }),
    ...["Con comentarios", "Sin comentarios", "Dada de baja"].flatMap((state) => {
      const row = state === "Dada de baja" ? revoked : sales;
      const feedback = state === "Sin comentarios" ? [] : comments;
      return pair("MCP-Integracion-Comentarios", "comentarios", state, { route: listPath + "/" + row.id, readyText: "Comentarios del agente",
        responses: [api("GET", orgApi + "/" + row.id, row), api("GET", orgApi + "/" + row.id + "/feedback", paged(feedback))],
        actions: (width) => width === 1440 ? [sectionScroll("Comentarios del agente")] : [] });
    }),
    ...platformTenant("Sin diálogo", "Integraciones", { responses: platformInventory(), actions: tenantSection, readyText: "BI de ventas" }),
    ...platformTenant("Crear a pedido: motivo", "Integraciones: crear a pedido", { responses: platformInventory(),
      actions: [...tenantSection, click("button", "Crear a pedido")], readyText: "Motivo", readySelector: '[role="dialog"]' }),
    ...platformTenant("El secreto, una sola vez", "Integraciones: el secreto, una sola vez", {
      responses: [...platformInventory(), api("POST", platApi, { ...sales, secret: sampleSecret }, 201)],
      actions: (width) => [...tenantSection, click("button", "Crear a pedido"), ...filled(width),
        fill("Motivo", "La organización lo pidió."), click("button", "Crear integración")],
      readyText: "Dirección del servidor MCP", readySelector: '[role="dialog"]' }),
    ...platformTenant("Rotar a pedido: motivo", "Integraciones: rotar con motivo", { responses: platformInventory(),
      actions: [...tenantSection, ...menu("ERP contable", "Rotar el secreto a pedido")], readyText: "Motivo", readySelector: '[role="dialog"]' }),
    ...platformTenant("Dar de baja a pedido: motivo", "Integraciones: dar de baja con motivo", { responses: platformInventory(),
      actions: [...tenantSection, ...menu("BI de ventas", "Dar de baja a pedido")], readyText: "Motivo", readySelector: '[role="dialog"]' }),
    ...platformTenant("Integraciones: módulo apagado", "Integraciones: módulo apagado", { responses: platformInventory(false), actions: tenantSection,
      readyText: "El módulo Integraciones está apagado en Grupo Delta." }),
  ],
};

const modules = { platform: true, route: tenantRoute, responses: platformInventory(),
  actions: [click("tab", "Módulos", false)], readyText: "Integraciones" };
gallery.cases.push(...caseOf("Organizacion-MCP", "modulos", "Módulos", modules, { pestana: "Módulos" }),
  ...caseOf("M-Organizacion-MCP", "modulos", "Módulos", modules));

const roleCase = { route: "/org/roles/sistemas", actions: [click("button", "Abrir o cerrar Integraciones", true)],
  responses: [api("GET", "/api/roles/sistemas", { id: "sistemas", name: "Sistemas", scope: "Organization", companyId: null,
    isSystemRole: false, grantable: true, permissions: [], userCount: 0, version: 1 }),
  api("GET", "/api/permissions", [{ area: "integrations", name: "Integraciones", permissions: [{ code: "integrations.manage",
    name: "Administrar integraciones", description: "Crear, editar, rotar y dar de baja credenciales de integración.", includes: [], grantable: true }] }])],
  readyText: "Administrar integraciones" };
const roleState = "Editar el rol Sistemas: Integraciones y MCP";
gallery.cases.push(...caseOf("Rol-MCP", "roles", roleState, roleCase, { modo: roleState }),
  ...caseOf("M-Rol-MCP", "roles", roleState, roleCase));

const account = platformAccountDetailFixture({ kind: "Operador" });
const accountCase = { platform: true, route: "/plataforma/cuentas/" + account.id,
  responses: [api("GET", "/api/platform/accounts/" + account.id, account), api("GET", "/api/platform/permissions", platformPermissionsFixture()),
    api("GET", "/api/platform/audit", { items: [], hasMore: false, nextCursor: null })],
  actions: (width) => [...(width === 1440 ? [click("button", "Cambiar permisos")] : menu(account.displayName, "Cambiar permisos")),
    click("button", "Abrir o cerrar Integraciones")], readyText: "Ver integraciones" };
const accountState = "Operador: cambiar permisos";
gallery.cases.push(...caseOf("Cuenta-Plat-MCP", "operadores", accountState, accountCase, { cuenta: accountState }),
  ...caseOf("M-Cuenta-Plat-MCP", "operadores", accountState, accountCase));

gallery.cases.push(...pair("Config-Plat-MCP", "retencion", "Sin cambios", { platform: true, route: "/plataforma/configuracion",
  responses: platformSettingsCaptureResponses(), actions: [sectionScroll("Privacidad y retención")], readyText: "Comentarios de integraciones MCP" }));

const alertState = "Una integración vence pronto";
const bell = { route: (width) => width === 1440 ? settings : "/avisos",
  responses: [...inventory(), api("GET", "/api/notifications", { items: [{ id: "vence-compras", kind: "integrationCredentialExpiring",
    params: { name: agent.name, expiresAtUtc: agent.expiresAtUtc }, occurredAtUtc: "2026-12-07T15:00:00Z", link: listPath + "/" + agent.id, read: false }], unread: 1 })],
  actions: (width) => width === 1440 ? [click("button", "Avisos: 1")] : [], readyText: "vence el 14/12/2026" };
gallery.cases.push(...caseOf("Campana-MCP", "campana", alertState, bell, { campana: alertState }),
  ...caseOf("M-Campana-MCP", "campana", alertState, bell));

export const galleryFile = fileURLToPath(new URL("./capturas/etapa-mcp.json", import.meta.url));
export const galleryText = () => JSON.stringify(gallery, null, 2) + "\n";
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) writeFileSync(galleryFile, galleryText(), "utf8");
