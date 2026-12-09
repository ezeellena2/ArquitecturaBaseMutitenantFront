import { writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { at320, click, fill, galleryApp, galleryCase, press, scroll } from "../src/test/gallery.ts";
import { visualOperator } from "../src/test/mocks/currentUsers.ts";
import { platformSettingsCaptureResponses, platformSettingsFixture } from "../src/test/mocks/platformSettings.ts";

const settingsPath = "/api/platform/settings";
const zone = "Vigencia máxima de la cola de salida";
const bot = "Respuestas automáticas del bot";
const chat = "Mensajes de chat y plantillas";
const legal = "Avisos legales obligatorios de baja o cierre";
const reasonDialog = "¿Guardar la configuración?";
const proofDialog = "Confirmá que sos vos";
const reasonStart = "Las respuestas del bot que salen tarde confunden";
const defaults = {
  botAutoReplyMinutes: 15,
  chatAndTemplatesHours: 24,
  broadcastsHours: 24,
  accountNoticesAndAlertsHours: 24,
  mandatoryLegalNoticesHours: 72,
};
const boardZoneSelector = (phone) => phone
  ? `.ap-sec:has-text("${zone}")`
  : `.hoja[aria-label="${zone}"] > h2`;
const scrollToZone = (phone) => phone ? scroll(chat, "textbox", "center") : scroll(zone, "heading", "start");
const dialog = { role: "dialog", name: reasonDialog };
const initial = { ...platformSettingsFixture, outboxValidity: defaults };
const responsesWith = (options = {}) => {
  const existing = platformSettingsCaptureResponses(options);
  return existing.map((response) => response.method === "GET" && response.path === settingsPath
    ? { ...response, body: initial }
    : response);
};
const proofRequired = responsesWith().map((response) => response.method === "PUT" && response.path === settingsPath
  ? { ...response, status: 403, body: { code: "Auth.Platform.ReauthenticationRequired", traceId: "capture-outbox-proof" } }
  : response);
const readOnly = [{ method: "GET", path: "/api/me", status: 200, body: { ...visualOperator,
  effectivePermissions: { ...visualOperator.effectivePermissions, platform: ["platform.settings.read"] },
} }, ...responsesWith()];
const saved = [{ method: "GET", path: settingsPath, status: 200,
  afterResponse: { method: "PUT", path: settingsPath },
  body: { ...initial, version: 2, outboxValidity: { ...defaults, botAutoReplyMinutes: 10 } },
}, ...responsesWith()];

function makeCase(board, state, {
  actions = [scrollToZone(board.startsWith("M-"))], responses = responsesWith(), readyText = zone,
  readySelector = "main", boardAnchor = boardZoneSelector(board.startsWith("M-")), boardBlock = "start",
} = {}) {
  const app = galleryApp("visual-operator", "/plataforma/configuracion", responses, {
    actions, readyText, readySelector, now: "2026-12-08T16:00:00Z",
  });
  return galleryCase("vigencias", board, state, app, {
    boardActions: boardAnchor ? [{ type: "scroll", selector: boardAnchor, block: boardBlock }] : [],
  });
}

function states(board) {
  const phone = board.startsWith("M-");
  const anchor = scrollToZone(phone);
  const changed = [anchor, fill(bot, "10")];
  const reason = phone ? `${reasonStart}.` : `${reasonStart}: se descartan a los 10 minutos.`;
  const withReason = [...changed, click("Guardar cambios"), fill("Motivo", reason, dialog)];
  const save = [...withReason, click("Guardar", "button", dialog)];
  const invalid = [anchor, fill(bot, "0"), ...(phone ? [] : [fill(legal, "12")]), click("Guardar cambios"), anchor];
  return [
    makeCase(board, "Sin cambios"),
    makeCase(board, "La (i) de chat y plantillas", {
      actions: [anchor, press(`Más información sobre ${chat}`)],
      readySelector: "[role=tooltip]", readyText: "Si la ventana de 24 horas de Meta cierra antes",
    }),
    makeCase(board, "Con cambios", { actions: changed }),
    makeCase(board, "Un plazo fuera de rango", { actions: invalid, readyText: "Tiene que ser de 1 a 60." }),
    makeCase(board, "Guardar: motivo", { actions: [...withReason, click(reasonDialog, "heading", dialog)], readyText: reasonDialog, readySelector: "[role=dialog]",
      boardAnchor: phone ? null : "[role=alertdialog]", boardBlock: "center" }),
    makeCase(board, "Guardar: confirmá que sos vos", { actions: save, responses: proofRequired,
      readyText: proofDialog, readySelector: "[role=dialog]", boardAnchor: phone ? null : "[aria-modal=true][role=dialog]", boardBlock: "center" }),
    makeCase(board, "Otra persona cambió la configuración", { actions: [...save, scroll("Ver lo nuevo", "button", "center")],
      responses: responsesWith({ conflict: true }), readyText: "Otra persona cambió esto mientras lo editabas.",
      boardAnchor: phone ? null : ".w-cartel", boardBlock: "center" }),
    makeCase(board, "Solo lectura", { responses: readOnly }),
    ...(phone ? [] : [makeCase(board, "Guardado: el aviso", { actions: save, responses: saved, readyText: "Guardamos la configuración." })]),
  ];
}

const phone = states("M-Config-Plat-MCP");
export const gallery = {
  version: 1,
  stage: "vigencias-outbox",
  issuer: "http://localtest.me:5192",
  evidence: "KAN-475. Zona de vigencias máximas de la cola de salida y guardado de Configuración de Plataforma, contra Config-Plat-MCP y su móvil aprobados.",
  cases: [...states("Config-Plat-MCP"), ...phone, ...phone.map(at320)],
  pending: [],
};

export const galleryFile = fileURLToPath(new URL("./capturas/etapa-vigencias-outbox.json", import.meta.url));
export const galleryText = () => JSON.stringify(gallery, null, 2) + "\n";
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) writeFileSync(galleryFile, galleryText(), "utf8");
