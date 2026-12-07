// Galería de la etapa catalogo-y-reportes (scripts/capturas/etapa-catalogo-y-reportes.json): la tarjeta de un reporte del
// asistente en el hilo, en los seis estados del tablero F0 (Asistente-Org-Reporte y su teléfono), a 1440, 390 y 320. La app se
// fotografía en el arnés visual con respuestas ficticias: la sesión, Inicio y el asistente son los de la galería de las acciones
// del asistente (Valeria Castro, Dueña de Grupo Delta, con WhatsApp y el asistente), y el reporte, el del contrato
// (`GET …/assistant/reports/{id}`). El tablero agrupa por «Estado», que el dataset whatsapp_chats@1 no tiene: la tarjeta agrupa
// por equipo, bandeja y esperando respuesta, con las cifras del tablero. No acredita el back.
// `node scripts/galeria-etapa-catalogo-y-reportes.mjs` vuelve a escribir el JSON; su test comprueba que el archivo es el que
// sale de acá y que cada estado de cada tablero está una vez por ancho.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { boardWidths, caseId } from "./galeria-etapa-12.mjs";

export const galleryFile = "scripts/capturas/etapa-catalogo-y-reportes.json";
/** La hora de la galería: la de las acciones del asistente, de donde salen la sesión y el asistente. */
export const galleryNow = "2026-10-10T12:00:00Z";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const actionsGallery = "scripts/capturas/etapa-acciones-del-asistente.json";
const actionsCase = "asistente-org-acciones-invitacion-de-usuario";

/** El tablero F0 de la etapa: la tarjeta en el hilo, en la compu y en el teléfono (a 390 y a 320). */
export const galleryBoards = [["Asistente-Org-Reporte", "asistente-reporte"], ["M-Asistente-Org-Reporte", "asistente-reporte"]];
const viewports = { 1440: { width: 1440, height: 900 }, 390: { width: 390, height: 844 }, 320: { width: 320, height: 844 } };

// ── Sesión, Inicio y asistente: los de la galería de las acciones ────────────────────────────────────────────────────────
const shellPaths = ["/api/reference-data", "/api/me", "/api/organization/assistant", "/api/home", "/api/organization/whatsapp/untaken", "/api/notifications"];
/** Las respuestas de la sesión de la galería de las acciones: la Dueña con WhatsApp y el asistente. */
export function actionsShell() {
  const gallery = JSON.parse(readFileSync(path.join(root, actionsGallery), "utf8"));
  const source = gallery.cases.find((entry) => entry.id === actionsCase);
  if (!source) throw new Error(`Falta ${actionsCase} en ${actionsGallery}.`);
  return shellPaths.map((apiPath) => {
    const found = source.app.responses.find((response) => response.method === "GET" && response.path === apiPath && !response.query);
    if (!found) throw new Error(`Falta GET ${apiPath} en ${actionsCase}.`);
    return found;
  });
}

// ── La conversación y su reporte ────────────────────────────────────────────────────────────────────────────────────────
const api = (method, apiPath, body, status = 200, extra = {}) => ({ method, path: apiPath, status, ...(body === undefined ? {} : { body }), ...extra });
const problem = (status, code, detail) => ({ type: "about:blank", title: "Error", status, detail, code, traceId: "00-galeria-catalogo-y-reportes-00" });
const assistantApi = "/api/organization/assistant";
export const conversationId = "conv-chats";
export const conversationTitle = "Chats por equipo";
export const reportId = "0192f3a4-5b6c-7d8e-9f01-000000000128";
export const reportApi = `${assistantApi}/reports/${reportId}`;
export const question = "¿Cuántos chats de WhatsApp tuvo cada equipo en los últimos 30 días, por bandeja, y cuántos esperan respuesta?";
export const answer = "Armé el reporte con los chats de los últimos 30 días, por equipo y bandeja. Ventas es el equipo con más chats esperando respuesta.";
const conversation = (id, title, isSaved = false) => ({ id, title, version: 2, isSaved, createdAtUtc: galleryNow, lastActivityAtUtc: galleryNow, available: true });

function conversationResponses() {
  const message = (id, role, text, extra = {}) => ({ id, role, text, status: "Complete", version: 1, createdAtUtc: galleryNow, attachments: [], links: [], ...extra });
  return [
    api("GET", `${assistantApi}/conversations/${conversationId}`, {
      conversation: conversation(conversationId, conversationTitle),
      messages: { items: [message(`${conversationId}-u0`, "user", question),
        message(`${conversationId}-a0`, "assistant", answer, { report: { id: reportId, dataset: "whatsapp_chats", version: 1 } })], hasMore: false },
      activeTurnId: null,
    }),
    api("GET", `${assistantApi}/conversations`, { items: [conversation("conv-auditor", "Permisos del rol Auditor", true)], hasMore: false }, 200, { query: { saved: "true" } }),
    api("GET", `${assistantApi}/conversations`, { items: [conversation(conversationId, conversationTitle), conversation("conv-semana", "Quién entró esta semana"),
      conversation("conv-empresas", "Empresas sin administrador"), conversation("conv-cambios", "Cambios de ayer en Roles")], hasMore: false }, 200, { query: { saved: "false" } }),
  ];
}

/** Las columnas del dataset whatsapp_chats@1 por las que agrupa la tarjeta (WhatsAppTexts.resx del back) y su cantidad. */
export const columns = [
  { key: "team", type: "uuid", label: "Equipo" }, { key: "inbox", type: "enum", label: "Bandeja" },
  { key: "awaiting_reply", type: "bool", label: "Esperando respuesta" }, { key: "count", type: "number", label: "Cantidad" },
];
/** Las filas del tablero: el equipo ya con su nombre (las columnas uuid agrupadas vienen con el nombre). */
export const rows = [
  ["Ventas", "Customers", true, 42], ["Ventas", "Customers", false, 31], ["Ventas", "Internal", false, 118],
  ["Soporte", "Customers", true, 18], ["Soporte", "Customers", false, 25], ["Soporte", "Internal", false, 96],
  ["Cobranzas", "Customers", true, 40],
];
export const title = "Chats de WhatsApp por equipo, bandeja y esperando respuesta";
/** El reporte como lo lee la tarjeta; `unavailable` lo da por no disponible, sin filas. */
export function report(unavailable = null) {
  return unavailable
    ? { id: reportId, dataset: "whatsapp_chats", version: 1, title, columns: [], rows: [], totalRows: 0, unavailable }
    : { id: reportId, dataset: "whatsapp_chats", version: 1, title, columns, rows, totalRows: 128, unavailable: null };
}

/** Los textos de la tarjeta (locales/es/assistant.json, reportCard) que dicen que la captura está lista. */
export const texts = {
  total: "128 filas en total", loading: "Cargando el reporte…", unavailable: "Este reporte ya no está disponible", failed: "No se pudo cargar el reporte.",
  permission: "Ya no tenés el permiso para ver los chats de WhatsApp.", module: "El módulo WhatsApp está apagado en la organización.",
  subject: "Incluye a una persona que se dio de baja.",
};

const ready = { card: '[role="group"][aria-label^="Reporte"]' };
const click = (name) => ({ type: "click", role: "button", name, exact: true });

/** Los seis estados del tablero: listo, cargando, los tres «ya no disponible» y el error con «Reintentar». */
function reportStates(phone) {
  const actions = phone ? [click("Conversaciones"), click(conversationTitle)] : [click(conversationTitle)];
  const on = (name, options) => ({ name, route: phone ? "/org/asistente" : "/org", actions, readySelector: ready.card, ...options });
  const with_ = (response) => [...conversationResponses(), response];
  return [
    on("Reporte listo", { responses: with_(api("GET", reportApi, report())), readyTexts: [texts.total, "Descargar Excel", "Descargar CSV"] }),
    on("Cargando", { responses: conversationResponses(), readyText: texts.loading, hang: { path: reportApi, method: "GET" } }),
    on("Ya no disponible: sin el permiso", { responses: with_(api("GET", reportApi, report("permission"))), readyTexts: [texts.unavailable, texts.permission] }),
    on("Ya no disponible: módulo apagado", { responses: with_(api("GET", reportApi, report("module"))), readyTexts: [texts.unavailable, texts.module] }),
    on("Ya no disponible: una persona dada de baja", { responses: with_(api("GET", reportApi, report("subject"))), readyTexts: [texts.unavailable, texts.subject] }),
    on("Error al cargar", { responses: with_(api("GET", reportApi, problem(500, "General.Unexpected", "Algo salió mal."), 500)), readyTexts: [texts.failed, "Reintentar"] }),
  ];
}

export const boardStates = {
  "Asistente-Org-Reporte": () => reportStates(false), "M-Asistente-Org-Reporte": () => reportStates(true),
};

const appPath = (route) => `/src/test/etapa8VisualApp.html?${new URLSearchParams({ as: "visual-owner", route })}`;

export function buildGallery() {
  const shell = actionsShell();
  const cases = [];
  for (const [board, group] of galleryBoards) {
    for (const state of boardStates[board]()) {
      for (const width of boardWidths(board)) {
        const app = { path: appPath(state.route), captureMode: "harness", site: "main", userFixture: "visual-owner", now: galleryNow,
          actions: state.actions, readySelector: state.readySelector,
          ...(state.readyText ? { readyText: state.readyText } : {}), ...(state.readyTexts ? { readyTexts: state.readyTexts } : {}),
          ...(state.hang ? { hang: state.hang } : {}),
          responses: [...state.responses, ...shell] };
        cases.push({ id: caseId(board, state.name, width), group, board, state: state.name, stateKey: "estado", props: { estado: state.name },
          viewport: viewports[width], label: state.name, captureExtent: "viewport", app });
      }
    }
  }
  return {
    version: 1, stage: "catalogo-y-reportes", issuer: "http://localtest.me:5192",
    evidence: "Catálogo de capacidades y reportes (KAN-335): API y sesión ficticias para comparar la tarjeta de un reporte del asistente con el tablero F0 (Asistente-Org-Reporte y su teléfono) en sus seis estados; la tarjeta agrupa por equipo, bandeja y esperando respuesta, porque whatsapp_chats@1 no tiene el «Estado» del tablero. No acredita E2E ni el back.",
    cases, pending: [],
  };
}

export const galleryText = () => `${JSON.stringify(buildGallery(), null, 2)}\n`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(path.join(root, galleryFile), galleryText(), "utf8");
  console.info(`Escribí ${galleryFile}.`);
}
