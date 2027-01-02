// Fotos de la SPA real con los casos locales de las galerías, sin lienzos ni proveedores.
// node scripts/capturas-manual-funciones.mjs [área/tarea ...] [--salida=directorio]
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { appContextOptions, openApp, sideScroll } from "./capturar-etapa.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
export const cases = [
  ["identidad/aceptar-una-invitacion", "base-12", "invitacion-sin-cuenta"],
  ["organizacion/index", "base-12", "inicio-org-con-pendientes"],
  ["organizacion/usuarios", "base-12b", "usuarios-lista"],
  ["organizacion/roles", "base-12", "roles-lista"],
  ["organizacion/usuarios-propuesta", "acciones-del-asistente", "confirmar-propuesta-quitar-a-martin-paz"],
  ["organizacion/usuarios-propuesta-baja", "acciones-del-asistente", "confirmar-propuesta-quitar-a-martin-paz"],
  ["organizacion/roles-propuesta", "acciones-del-asistente", "confirmar-propuesta-dar-de-baja-el-rol-ventas-mayoristas"],
  ["organizacion/pagina-publica", "base-12", "inicio-org-con-pendientes"],
  ["organizacion/integraciones", "mcp", "mcp-integraciones-org-con-integraciones"],
  ["organizacion/conectar-un-cliente-mcp", "mcp", "mcp-integracion-comentarios-con-comentarios"],
  ["formularios/index", "21", "frm-formularios-21-activos"],
  ["formularios/catalogos", "13", "frm-catalogo-13-campos"],
  ["formularios/carpetas", "21", "frm-formularios-21-activos"],
  ["formularios/publicar", "20", "frm-editor-20-en-la-app-y-por-whatsapp"],
  ["formularios/cargar", "20", "frm-cargar-respuesta-nueva-respuesta"],
  ["formularios/aprobar", "21", "frm-respuesta-aprobacion-por-aprobar"],
  ["formularios/respuestas", "15", "frm-respuestas-planilla"],
  ["formularios/documentos", "25", "frm-documentos-un-propuesto"],
  ["whatsapp/index", "11", "wa-admin-lista"],
  ["whatsapp/chats", "11", "wa-chats-clientes"],
  ["whatsapp/difusiones", "11", "wa-difusiones-lista"],
  ["asistente/index", "25", "asistente-org-25-inicio-vacio"],
  ["asistente/acciones", "acciones-del-asistente", "asistente-org-acciones-invitacion-de-usuario"],
  ["asistente/acciones-carpetas", "acciones-del-asistente", "asistente-org-acciones-baja-de-rol"],
  ["asistente/reportes", "catalogo-y-reportes", "asistente-org-reporte-reporte-listo"],
  ["asistente/reportes-plataforma", "catalogo-y-reportes", "asistente-org-reporte-reporte-listo"],
  ["plataforma/index", "base-12", "organizaciones-lista"],
  ["plataforma/organizaciones", "mcp", "organizacion-mcp-modulos"],
  ["plataforma/organizaciones-propuesta", "mcp", "organizacion-mcp-modulos"],
  ["plataforma/soporte-topes-propuesta", "base-12b", "config-plat-sin-cambios"],
  ["plataforma/recuperaciones", "base-12", "recuperaciones-pedidos"],
  ["identidad/avisos", "base-12", "campana-con-avisos"],
  ["organizacion/empresas", "base-12b", "empresa-miembros"],
  ["organizacion/configuracion", "base-12b", "configuracion-la-zona-horaria-cerrada"],
  ["organizacion/auditoria", "base-12", "inicio-org-con-pendientes"],
  ["organizacion/auditoria-canal", "base-12", "inicio-org-con-pendientes"],
  ["plataforma/entrar", "9", "ingreso-operador-configurar-el-autenticador"],
  ["plataforma/operadores", "base-12b", "cuentas-invitar-operador"],
  ["plataforma/cuentas", "base-12b", "cuenta-plat-operador-sus-permisos"],
  ["plataforma/modulos", "mcp", "organizacion-mcp-modulos"],
  ["plataforma/moderacion-y-dominios", "base-12", "organizacion-suspendida"],
  ["plataforma/documentos-legales", "base-12b", "legales-tablero"],
  ["plataforma/auditoria", "base-12b", "auditoria-plat-tablero"],
  ["plataforma/trabajos", "paneles-trabajos", "trabajos-horarios"],
  ["plataforma/trabajos-trabados", "paneles-trabajos", "trabajos-trabados"],
  ["plataforma/configuracion", "base-12b", "config-plat-sin-cambios"],
  ["formularios/datos-de-las-personas", "16", "frm-datos-personas-los-datos"],
  ["formularios/dar-de-baja-y-copiar", "17", "frm-dar-de-baja-sin-envios-abiertos"],
  ["formularios/biblioteca", "22", "frm-biblioteca-con-plantillas"],
  ["formularios/corregir-y-anular", "21", "frm-respuesta-corregir-corregir"],
  ["formularios/sugerencias", "23", "frm-editor-sugerencias-sugerencias"],
  ["formularios/configuracion", "25", "frm-config-org-e25-documentos-recibidos"],
  ["whatsapp/conectar-un-numero", "11", "wa-admin-menu-del-numero"],
  ["whatsapp/bot-y-equipos", "11", "wa-equipos-lista"],
  ["whatsapp/contactos", "11", "wa-contactos-lista"],
  ["whatsapp/plantillas", "11", "wa-plantillas-lista"],
  ["whatsapp/cargar-telefonos", "11", "wa-telefonos-revisar"],
  ["whatsapp/mensajes", "14", "wa-mensajes-14-conversacion"],
  ["whatsapp/configuracion", "14", "wa-config-base2-sin-cambios"],
  ["whatsapp/whatsapp-de-la-plataforma", "11", "plat-wa-numero-conectado"],
  ["asistente/preguntar", "8b", "asistente-org-bienvenida"],
  ["asistente/panel", "base-12b", "rol-editar-el-rol-recursos-humanos"],
  ["formularios/pedir-al-asistente", "25", "asistente-org-25-pedido-con-un-texto"],
  ["asistente/reenviar-invitacion", "acciones-del-asistente", "asistente-org-acciones-invitacion-de-usuario"],
  ["asistente/conversaciones", "acciones-del-asistente", "asistente-org-acciones-invitacion-enviada"],
  ["asistente/topes-y-uso", "base-12b", "asistente-uso-org-por-persona"],
  ["asistente/configurar", "8b", "asistente-config-org-con-la-clave-de-la-plataforma"],
  ["whatsapp/asistentes", "24", "wa-asistentes-varios"],
  ["whatsapp/preguntas-sin-respuesta", "23", "wa-preguntas-sin-respuesta-pendientes"],
  ["plataforma/biblioteca-de-formularios", "22", "plat-frm-biblioteca-todas"],
  ["formularios/condiciones-y-calculos", "19", "frm-editor-calculo-la-suma-de-una-pregunta-del-bloque"],
  ["formularios/condiciones-y-calculos-mostrar-si", "19", "frm-editor-condiciones-elegir-los-valores"],
  ["formularios/por-whatsapp", "19", "wa-chats-respuesta-19-con-items-y-el-total"],
  ["formularios/por-whatsapp-enviar", "14", "wa-chats-formulario-elegir-el-formulario"],
];
export function selectCases(names) {
  const pages = new Set(names);
  for (const p of pages) if (!cases.some(([name]) => name === p)) throw new Error("Tarea desconocida: " + p);
  return cases.filter(([name]) => !pages.size || pages.has(name));
}

async function main(args) {
  const selected = selectCases(args.filter(a => !a.startsWith("--salida=")));
  const output = path.resolve(args.find(a => a.startsWith("--salida="))?.slice(9)
    ?? path.join(root, "../ArquitecturaBaseMutitenant/docs/manual"));
  const server = await createServer({ root, logLevel: "error", cacheDir: ".local/vite-manual",
    server: { host: "127.0.0.1", port: 5198, strictPort: true, hmr: false, open: false } });
  let browser;
  try {
    await server.listen();
    const origin = new URL(server.resolvedUrls.local[0]).origin;
    browser = await chromium.launch({ headless: true });
    for (const [name, stage, id] of selected) {
      const manifest = JSON.parse(await readFile(path.join(root, "scripts/capturas/etapa-" + stage + ".json"), "utf8"));
      const entry = manifest.cases.find(c => c.id === id && c.viewport.width === 1440);
      if (!entry?.app?.path.startsWith("/src/test/") || !entry.app.readySelector) throw new Error("Revisá el caso " + id);
      // El menú de la SPA actual consulta contadores que todavía no existían en las galerías más viejas.
      entry.app.responses.push(
        { method: "POST", path: "/api/organization/forms/documents/facets", status: 200, body: { total: 0, states: [], forms: [], companies: [] } },
        { method: "GET", path: "/api/platform/whatsapp/untaken", status: 200, body: { untaken: 0 } },
      );
      if (stage === "paneles-trabajos") {
        const { scheduledJobsFixture, stuckWorkFixture } = await import("../src/test/mocks/platformJobFixtures.ts");
        entry.app.responses.push(
          { method: "GET", path: "/api/platform/scheduled-jobs", status: 200, body: scheduledJobsFixture },
          { method: "GET", path: "/api/platform/stuck-work", status: 200, body: stuckWorkFixture },
        );
      }
      // El editor consulta la publicación en segundo plano; el caso de la galería no la trae.
      if (name.startsWith("formularios/condiciones-y-calculos")) entry.app.responses.push({ method: "POST",
        path: `/api/organization/forms/${new URL(entry.app.path, origin).searchParams.get("route").split("/").at(-1)}/publication-checks`, status: 200, body: {
          contentHash: "b".repeat(64), canPublish: true, nextVersionNumber: 3, hasConnectedNumber: true, hasAccountWithoutFlow: false,
          issues: [], changes: [], warnings: [], nextRecordNumber: "PED-000046", reactivates: false, componentCount: 9 } });
      // La galería de la 21 es anterior a las carpetas: acá van las del ejemplo del manual, con una abierta.
      if (name === "plataforma/configuracion") for (const provider of ["jira", "openrouter"]) entry.app.responses.push({ method: "GET",
        path: "/api/platform/settings/integrations/" + provider, status: 200, body: { version: 0, configured: false } });
      if (["formularios/biblioteca", "formularios/configuracion"].includes(name)) entry.app.responses.push({ method: "GET",
        path: "/api/organization/forms/folders/menu", status: 200, body: { canManageFolders: false, folders: [] } });
      if (name === "formularios/carpetas") {
        const folder = (id, title, icon) => ({ id, name: title, icon, systemKey: null, version: 1 });
        const forms = (...names) => ({ forms: names.map((title, index) => ({ id: `${title}-${index}`, name: title, openTarget: "Records", canAddRecord: true })),
          totalFormCount: names.length, hasMoreForms: false });
        const sales = folder("ventas", "Ventas", "💼");
        const [row] = entry.app.responses.find(r => r.path === "/api/organization/forms").body.items;
        const rows = [["Pedido de repuestos", [["compras", "Compras", "🛒", null], ["mayoristas", "Mayoristas", "📦", "Ventas"]]],
          ["Reclamo de un cliente", [["ventas", "Ventas", "💼", null]]], ["Visita a cliente", [["ventas", "Ventas", "💼", null]]]];
        entry.app.responses.unshift(
          { method: "GET", path: "/api/organization/forms", status: 200, body: { page: 1, pageSize: 10, totalCount: rows.length, totalPages: 1, hasPrevious: false, hasNext: false,
            items: rows.map(([title, folders], index) => ({ ...row, id: `form-${index}`, name: title, pending: 0,
              folders: folders.map(([id, label, icon, parentName]) => ({ id, name: label, icon, parentName })), folderCount: folders.length })) } },
          { method: "GET", path: "/api/organization/forms/filter-counts", status: 200, body: { all: rows.length, deactivated: 0 } },
          { method: "GET", path: "/api/organization/forms/folders/menu", status: 200, body: { canManageFolders: true,
            folders: [folder("compras", "Compras", "🛒"), folder("personas", "Recursos humanos", "👥"), sales] } },
          { method: "GET", path: "/api/organization/forms/folders/ventas/panel", status: 200, body: { ...sales, canManage: true, catalogCount: 2,
            ...forms("Reclamo de un cliente", "Visita a cliente"), subfolders: [
              { ...folder("mayoristas", "Mayoristas", "📦"), ...forms("Pedido de repuestos") }, { ...folder("minoristas", "Minoristas", "🏪"), ...forms() }] } },
        );
        entry.app.readyTexts = ["Mayoristas"];
        entry.app.actions = [{ type: "click", role: "button", name: "Ventas" }];
      }
      // La misma conversación, con el pedido de borrar una carpeta y lo que se lleva.
      if (name === "asistente/acciones-carpetas") {
        const title = "Borrar la carpeta Ventas";
        entry.app = JSON.parse(JSON.stringify(entry.app)
          .replaceAll("Baja de Ventas mayoristas", title)
          .replaceAll("Baja de rol", "Borrado de carpeta")
          .replace("Dá de baja el rol Ventas mayoristas, ya no lo usamos.", "Borrá la carpeta Ventas, ya no la usamos.")
          .replace("Te preparé dar de baja el rol Ventas mayoristas. Se confirma desde Roles.", "Te preparé el borrado de la carpeta Ventas. Sus formularios y catálogos se conservan.")
          .replaceAll('"roles.remove"', '"formfolders.remove"')
          .replace('"label":"Ventas mayoristas"', '"label":"Ventas","detail":"2 subcarpetas, 3 formularios y 2 catálogos. Los formularios y los catálogos se conservan."'));
        entry.app.readyText = undefined;
        entry.app.readyTexts = ["Borrado de carpeta"];
      }
      // El panel del Asistente al costado de la ficha de un rol, con una pregunta ya contestada.
      if (name === "asistente/panel") {
        entry.app = JSON.parse(JSON.stringify(entry.app).replaceAll("Recursos humanos", "Vendedores")
          .replace("Invita, edita y da de baja usuarios.", "Atiende a los clientes y carga sus pedidos."));
        const body = path => entry.app.responses.find(r => r.path === path).body;
        const me = body("/api/me");
        me.features = ["assistant"];
        me.effectivePermissions.organization.push("assistant.use");
        body("/api/roles/role-hr").userCount = 3;
        const base = "/api/organization/assistant", chat = { id: "c-1", title: "Personas con este rol", version: 2, isSaved: false,
          createdAtUtc: "2026-10-10T12:00:00Z", lastActivityAtUtc: "2026-10-10T12:00:00Z" };
        const message = (id, role, text) => ({ id, role, text, status: "Complete", version: 1, createdAtUtc: chat.createdAtUtc, attachments: [], links: [] });
        const question = message("m-1", "user", "¿Quiénes tienen este rol?");
        const answer = { ...message("m-2", "assistant", "Lo tienen 3 personas: Ana Torres, Julián Ruiz y Sofía Medina."),
          sources: [{ screen: "business.roles.detail", label: "Ver rol", path: "/org/roles/role-hr" }] };
        const event = (type, data) => `event: ${type}\ndata: ${JSON.stringify({ turnId: "t-1", ...data })}\n\n`;
        const sent = { method: "POST", path: base + "/conversations/c-1/messages" };
        const thread = (items, extra) => ({ method: "GET", path: base + "/conversations/c-1", status: 200,
          body: { conversation: chat, messages: { items, hasMore: false }, activeTurnId: null }, ...extra });
        entry.app.responses.push(
          { method: "GET", path: base, status: 200, body: { configured: true, canConfigure: false, context: true, models: [], quickQueries: [],
            dailyLimit: 50, dailyResetAtUtc: "2026-10-11T00:00:00Z", remainingMessages: 40, noticeVersion: "v1", noticeAccepted: true,
            retentionDays: 30, maxAttachmentBytes: 10485760, maxAttachments: 5, monthlyBudgetProgress: null } },
          { method: "GET", path: base + "/conversations", status: 200, body: { items: [], hasMore: false } },
          { method: "POST", path: base + "/conversations", status: 201, body: { ...chat, title: null, version: 1 } },
          thread([], {}),
          thread([question, answer], { afterResponse: sent }),
          { ...sent, status: 200, contentType: "text/event-stream", rawBody:
            event("start", { userMessageId: "m-1", assistantMessageId: "m-2", conversationVersion: 2 })
            + event("done", { message: answer, conversationVersion: 2,
              usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0, cost: { amount: 0, currency: "USD" } } }) },
        );
        entry.app.actions = [{ type: "click", role: "button", name: "Preguntarle al Asistente" },
          { type: "fill", role: "textbox", name: "Tu consulta", value: question.text },
          { type: "press", role: "textbox", name: "Tu consulta", key: "Enter" }];
        entry.app.readyTexts = ["Lo tienen 3 personas", "Ver rol"];
      }
      if (name === "organizacion/index") entry.app.readyTexts = ["Para resolver", "Invitaciones vencidas"];
      if (name === "organizacion/auditoria") {
        entry.app.path = "/src/test/etapa8VisualApp.html?as=visual-owner&route=%2Forg%2Fauditoria";
        entry.app.readyTexts = ["Creó un rol", "Invitó a una persona"];
        const who = (actorId, displayName) => ({ actorId, actorKind: "Person", actorText: displayName, displayName });
        const row = (id, action, actionText, at, person) => ({ ...who(person[0], person[1]), id, action, actionText,
          occurredAtUtc: at, whereText: "Organización", actorDisplayName: person[1], changes: [] });
        const owner = ["p-1", "Martín Pérez"], admin = ["p-2", "Lucía Gómez"];
        entry.app.responses.push(
          { method: "GET", path: "/api/organization/audit", status: 200, body: { hasMore: false, nextCursor: null, items: [
            row("a-1", "InvitationCreated", "Invitó a una persona", "2026-12-12T14:05:00Z", owner),
            row("a-2", "RoleCreated", "Creó un rol", "2026-12-11T18:30:00Z", admin),
            row("a-3", "CompanyCreated", "Creó una empresa", "2026-12-10T12:00:00Z", owner),
          ] } },
          { method: "GET", path: "/api/organization/audit/actors/paged", status: 200, body: { items: [who(...owner), who(...admin)],
            page: 1, pageSize: 10, totalCount: 2, totalPages: 1, hasPrevious: false, hasNext: false } },
        );
      }
      if (name === "organizacion/usuarios-propuesta-baja") {
        const proposal = entry.app.responses.find((response) => response.path.endsWith("/proposals/p-remove")).body;
        Object.assign(proposal, { action: "users.status.edit", values: [{ field: "isActive", value: false, display: "De baja" }] });
        entry.app.readyText = "¿Dar de baja a Martín Paz?";
      }
      if (name === "asistente/reenviar-invitacion") {
        const body = (suffix) => entry.app.responses.find((response) => response.method === "GET" && response.path.endsWith(suffix)).body;
        const [asked, answered] = body("/conversations/conv-invite").messages.items;
        asked.text = "Reenviale la invitación a ana.lopez@delta.ejemplo.com.";
        answered.text = "Te preparé el reenvío. Revisá a quién va antes de confirmar.";
        answered.proposal.action = "users.invitation.resend";
        Object.assign(body("/proposals/p-invite"), { action: "users.invitation.resend", values: [], baseVersion: 1, confirmIn: "chat",
          target: { id: "invitation-ana", label: "ana.lopez@delta.ejemplo.com", version: 1 },
          effect: "Le llega otro correo con un enlace nuevo. El anterior deja de servir." });
        for (const response of entry.app.responses)
          for (const row of response.body?.items ?? []) if (row.id === "conv-invite") row.title = "Reenviar la invitación a Ana";
        body("/conversations/conv-invite").conversation.title = "Reenviar la invitación a Ana";
        entry.app.actions = JSON.parse(JSON.stringify(entry.app.actions).replaceAll("Invitar a Ana López", "Reenviar la invitación a Ana"));
        entry.app.readyText = answered.text;
        entry.app.readySelector = entry.app.readySelector.replace("Invitación de usuario", "Reenvío de invitación");
      }
      // El mismo hilo en Plataforma: un operador cuenta las organizaciones por mes de alta.
      if (name === "asistente/reportes-plataforma") {
        const title = "Organizaciones por alta";
        entry.app.path = "/src/test/etapa8VisualApp.html?as=visual-operator&route=" + encodeURIComponent("/plataforma");
        entry.app.responses = entry.app.responses.filter((response) => response.path !== "/api/home");
        for (const response of entry.app.responses) response.path = response.path.replace("/api/organization/assistant", "/api/platform/assistant");
        const body = (suffix) => entry.app.responses.find((response) => response.path.endsWith(suffix)).body;
        const operator = JSON.parse(await readFile(path.join(root, "scripts/capturas/etapa-base-12b.json"), "utf8"))
          .cases.find((item) => item.id === "config-plat-sin-cambios").app.responses.find((response) => response.path === "/api/me").body;
        entry.app.responses.find((response) => response.path === "/api/me").body = { ...operator,
          moduleCapabilities: [{ key: "assistant", available: true, canConfigure: false, canReadUsage: false }],
          effectivePermissions: { ...operator.effectivePermissions, platform: [...operator.effectivePermissions.platform, "platform.assistant.use"] } };
        for (const list of ["tenants", "recoveries"]) entry.app.responses.push({ method: "GET", path: `/api/platform/${list}/paged`, status: 200,
          body: { items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false } });
        const [asked, answered] = body("/conversations/conv-chats").messages.items;
        asked.text = "¿Cuántas organizaciones se dieron de alta por mes desde septiembre?";
        answered.text = "Armé el reporte con las altas desde septiembre. Octubre es el mes con más organizaciones nuevas.";
        Object.assign(answered.report, { dataset: "organizations", title });
        Object.assign(body("/reports/" + answered.report.id), { dataset: "organizations", title, totalRows: 4,
          columns: [{ key: "created_at", type: "date", label: "Alta" }, { key: "count", type: "number", label: "Cantidad" }],
          rows: [["2026-09-01", 4], ["2026-10-01", 9], ["2026-11-01", 6], ["2026-12-01", 7]] });
        for (const response of entry.app.responses) for (const row of response.body?.items ?? []) if (row.id === "conv-chats") row.title = title;
        body("/conversations/conv-chats").conversation.title = title;
        entry.app.actions = [{ type: "click", role: "button", name: title, exact: true }];
        entry.app.readyTexts = ["Cantidad", "Excel", "CSV"];
      }
      // Lo que le preparó el Asistente a un operador, en su pantalla de siempre y con el motivo vacío.
      const platformProposal = (proposal) => entry.app.responses.push({ method: "GET", path: "/api/platform/assistant/proposals/p-platform", status: 200,
        body: { id: "p-platform", conversationId: "c-platform", kind: "action", version: 1, state: "new", values: [], confirmIn: "screen", ...proposal } });
      if (name === "plataforma/organizaciones-propuesta") {
        const gamma = { name: "Gamma S.A.", status: "PendingApproval", companyCount: 1, memberCount: 1, ownerName: "Ana Ruiz", ownerEmail: "ana.ruiz@gamma.ejemplo.com",
          owners: [], createdAtUtc: "2026-12-20T15:00:00Z" };
        Object.assign(entry.app.responses.find((response) => response.path === "/api/platform/tenants/grupo-delta").body, gamma);
        platformProposal({ action: "tenants.approve", baseVersion: 4, target: { id: "grupo-delta", label: "Gamma S.A.", version: 4, detail: "gamma" } });
        entry.app.path += encodeURIComponent("?proposal=p-platform");
        entry.app.actions = [];
        entry.app.readyText = "¿Aprobar Gamma S.A.?";
      }
      if (name === "plataforma/soporte-topes-propuesta") {
        entry.app.responses.find((response) => response.path === "/api/me").body.moduleCapabilities = [{ key: "helpdesk", available: true, canConfigure: true, canReadUsage: false }];
        entry.app.responses.push({ method: "GET", path: "/api/platform/helpdesk/settings", status: 200, body: { requestsPerHour: 10, dailyIncidentLimit: 20,
          maxCaptures: 5, maxCaptureMegabytes: 5, videoMaxBytes: 104857600, videoMaxDurationSeconds: 300, videoGrantsPerHour: 10, videoTools: "Ready",
          confirmationDays: 7, closedRetentionDays: 90, inactiveRetentionDays: 365, version: 8 } });
        platformProposal({ action: "helpdesk.settings.edit", baseVersion: 8, target: { id: "settings", label: "Configuración de Soporte", version: 8 },
          values: [{ field: "requestsPerHour", value: 20, label: "20", before: "10" }] });
        entry.app.path = "/src/test/etapa8VisualApp.html?as=visual-operator&route=" + encodeURIComponent("/plataforma/configuracion/soporte?proposal=p-platform");
        entry.app.actions = [{ type: "click", role: "button", name: "Revisar cambios" }];
        entry.app.readyText = undefined;
        entry.app.readyTexts = ["Pedidos por hora", "Propuesta del asistente"];
      }
      if (name === "organizacion/auditoria-canal") {
        entry.app.path = "/src/test/etapa8VisualApp.html?as=visual-owner&route=%2Forg%2Fauditoria";
        entry.app.readyTexts = ["Martín Pérez, por WhatsApp", "Integración BI de ventas, por MCP"];
        const person = (id, actionText, at, displayName, channel) => ({ id, action: "Created", actionText, actorId: displayName, actorKind: "User",
          actorText: "Persona", actorDisplayName: displayName, occurredAtUtc: at, whereText: "Organización", changes: [], ...channel });
        entry.app.responses.push(
          { method: "GET", path: "/api/organization/audit", status: 200, body: { hasMore: false, nextCursor: null, items: [
            person("a-1", "Invitó a a***@example.test", "2026-12-12T14:05:00Z", "Martín Pérez", { channel: "WhatsApp", channelText: "por WhatsApp" }),
            { id: "a-2", action: "Created", actionText: "Creó carpeta · Cobranzas", actorId: null, actorKind: "Integration", actorText: "Integración BI de ventas",
              occurredAtUtc: "2026-12-12T11:20:00Z", whereText: "Organización", changes: [], channel: "Mcp", channelText: "por MCP" },
            person("a-3", "Creó rol · Cobranzas", "2026-12-11T18:30:00Z", "Lucía Gómez"),
            person("a-4", "Creó empresa · Delta", "2026-12-10T12:00:00Z", "Martín Pérez"),
          ] } },
          { method: "GET", path: "/api/organization/audit/actors/paged", status: 200, body: { items: [], page: 1, pageSize: 10, totalCount: 0,
            totalPages: 0, hasPrevious: false, hasNext: false } },
        );
      }
      if (name === "organizacion/pagina-publica") {
        entry.app.path = "/src/test/etapa8VisualApp.html?as=visual-owner&route=%2Forg%2Fpagina";
        entry.app.readyTexts = ["Publicada", "Ver página", "Correo de contacto"];
        entry.app.responses.push({ method: "GET", path: "/api/organization/public-page", status: 200, body: {
          slug: "grupo-delta", name: "Grupo Delta", description: "Servicios del grupo", logoDataUri: null,
          contactEmail: "contacto@example.test", contactPhone: null, address: null, website: null,
          isPublished: true, publishBlockedAtUtc: null, publishBlockedReason: null, version: 8,
        } });
      }
      const context = await browser.newContext({ ...appContextOptions(entry.viewport), locale: "es-AR", serviceWorkers: "block" });
      context.setDefaultNavigationTimeout(150000);
      // En frío, Vite transforma los módulos de la primera ruta antes de que aparezca el contenido.
      context.setDefaultTimeout(90000);
      const errors = [];
      try {
        await context.route("**/*", route => {
          const url = new URL(route.request().url());
          return url.origin === origin && !url.pathname.startsWith("/api/") ? route.continue() : route.abort();
        });
        context.on("page", page => page.on("pageerror", e => errors.push(e.message)));
        context.on("response", r => { if (r.status() >= 400 && r.status() !== 304) errors.push(r.status() + " " + new URL(r.url()).pathname); });
        const page = await openApp(context, origin, entry);
        if (await sideScroll(page)) errors.push("desborde horizontal");
        if (errors.length) throw new Error(errors.join(", "));
        const [area, file] = name.split("/");
        const folder = path.join(output, area, "img");
        const shot = await page.screenshot({ type: "jpeg", quality: 86, animations: "disabled" });
        await mkdir(folder, { recursive: true });
        await writeFile(path.join(folder, file + ".jpg"), shot);
        console.log("ok", name);
      } catch (e) {
        console.error("FALLÓ", name, e.message.split("\n").slice(0, 4).join(" "), errors.slice(0, 3));
        process.exitCode = 1;
      } finally { await context.close(); }
    }
  } finally {
    await browser?.close();
    await server.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
