import { writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { api, at320, click, galleryApp, galleryCase } from "../src/test/gallery.ts";
import { buildGallery as buildStage23Gallery } from "./galeria-etapa-23.mjs";

const wa = "/api/organization/whatsapp";
const assistantApi = `${wa}/assistant/agents`;
const get = (path, body) => api("GET", path, body);
const paged = (items) => ({ items, page: 1, pageSize: 20, totalCount: items.length,
  totalPages: items.length === 0 ? 0 : 1, hasPrevious: false, hasNext: false });
const id = (number) => `00000000-0000-4000-8000-${String(2400 + number).padStart(12, "0")}`;
const support = { id: id(1), name: "Soporte" };
const sales = { id: id(2), name: "Ventas" };
const general = { id: id(9), name: "Atención general" };
const primary = { id: id(3), name: "Delta", isPrimary: true, isActive: true, teams: [], teamCount: 0 };
const supportAgent = { id: id(4), name: "Delta Soporte", isPrimary: false, isActive: true, teams: [support], teamCount: 1 };
const salesAgent = { id: id(5), name: "Delta Ventas", isPrimary: false, isActive: true, teams: [sales], teamCount: 1 };
const inactive = { id: id(6), name: "Delta Catálogo", isPrimary: false, isActive: false, teams: [], teamCount: 0 };
const exampleChat = buildStage23Gallery().cases.find(({ board, state }) => board === "WA-Chats-Casos" && state === "Responde con el conocimiento").app;
const me = exampleChat.responses.find(({ path }) => path === "/api/me");
const badge = { pending: { topics: 0, questions: 0 } };
const navigationResponses = [get(`${wa}/unanswered-topics/filter-counts`, badge),
  get("/api/organization/forms/missing/filter-counts", badge)];
const shared = [me, get(`${wa}/untaken`, { customers: 1, internal: 0 }), ...navigationResponses];

function app(route, responses, readyTexts, actions = [], readySelector = "main") {
  return galleryApp("visual-owner", route, [...shared, ...responses], { now: exampleChat.now, readyTexts, actions, readySelector });
}

function agents(rows, readyTexts, actions = []) {
  const active = rows.filter(({ isActive }) => isActive).length;
  return app("/org/whatsapp/asistentes", [get(assistantApi, paged(rows)),
    get(`${assistantApi}/filter-counts`, { all: rows.length, active, inactive: rows.length - active })], readyTexts, actions);
}

function teamEditor(agent, alternate = false) {
  const members = [{ id: id(7), name: "Lucía Fernández" }, { id: id(8), name: "Carolina Vega" }];
  const team = { ...support, inbox: "Customers", memberCount: members.length, memberPreview: members.map(({ name }) => name),
    notifyAfterMinutes: 10, version: 3, assistantId: agent?.id ?? null, assistantName: agent?.name ?? null };
  return app("/org/whatsapp/equipos", [get(`${wa}/teams`, paged([team])), get(`${wa}/teams/${team.id}`, { ...team, members }),
    get(`${wa}/teams/member-options`, paged(members)), get(assistantApi, paged([primary, supportAgent, salesAgent, inactive]))],
  ["Asistente de este equipo"], [click(`Acciones de ${team.name}`), click("Editar", "menuitem"),
    ...(alternate ? [click(`Asistente de este equipo ${agent.name}`)] : [])], alternate ? "body" : "[role='dialog']");
}

const initial = ["Hola, necesito ayuda.", "Hola, gracias por escribir a Grupo Delta. ¿En qué te ayudamos?"];
const supported = [...initial, "Consultar un pedido", "Pasanos el número de pedido que figura en el remito y lo buscamos."];
const explained = [...supported, "Es el pedido 4032.", "Gracias, Martina. Lo busco y te escribo."];
const transferred = [...explained, "Quiero hacer otro pedido.", "¿Es para tu casa o para tu comercio?"];

function conversation(agent, team, lines, previousAgent = null, explain = false) {
  const label = agent?.name ?? null;
  const lastText = lines.at(-1);
  const nameChat = (row) => ({ ...row, assistantName: label, team, lastMessagePreview: lastText });
  const responses = exampleChat.responses.map((response) => {
    const { body, path } = response;
    if (path.endsWith("/customers/conversations")) return { ...response, body: { ...body,
      conversations: { ...body.conversations, items: body.conversations.items.map(nameChat) } } };
    if (body?.conversation) {
      const [inbound, outbound] = body.messages.items;
      const items = lines.map((message, index) => {
        const received = index % 2 === 0;
        const current = index === lines.length - 1;
        const sender = agent && (index > 1 || lines[1] !== initial[1]) ? (current ? agent : previousAgent ?? agent) : null;
        return { ...(received ? inbound : outbound), id: id(20 + index), text: message,
          assistantName: received ? null : sender?.name ?? null,
          assistantActionId: !received && current && sender ? outbound.assistantActionId : null,
          createdAtUtc: new Date(Date.parse(inbound.createdAtUtc) + index * 30_000).toISOString() };
      });
      return { ...response, body: { ...body, conversation: nameChat(body.conversation), messages: paged(items) } };
    }
    if (path.includes("/actions/")) return { ...response, body: { ...body, assistantName: label,
      caseName: "Seguimiento de pedidos", why: "Martina consultó por su pedido.", text: lastText } };
    return response;
  });
  const missingBadges = navigationResponses.filter(({ path }) => !responses.some((response) => response.path === path));
  return { ...exampleChat, readyTexts: [lastText], responses: [...responses, ...missingBadges],
    actions: explain ? [click("Por qué respondió esto")] : [] };
}

export function buildGallery() {
  const cases = [];
  const add = (group, board, state, fixture) => cases.push(galleryCase(group, board, state, fixture));
  const pair = (group, board, state, fixture) => {
    add(group, board, state, fixture);
    add(group, `M-${board}`, state, fixture);
  };

  const rows = [primary, salesAgent, supportAgent, inactive];
  pair("asistentes", "WA-Asistentes", "Varios", agents(rows, [primary.name, supportAgent.name, salesAgent.name]));
  pair("asistentes", "WA-Asistentes", "Un asistente de baja", agents(rows, [inactive.name, "De baja"]));
  add("asistentes", "WA-Asistentes", "Un solo asistente", agents([primary], [primary.name]));
  add("asistentes", "WA-Asistentes", "Nuevo asistente", agents(rows, ["Nuevo asistente"], [click("Nuevo asistente")]));
  pair("equipos", "WA-Equipo-Asistente", "Con su asistente", teamEditor(supportAgent));
  pair("equipos", "WA-Equipo-Asistente", "Sin elegir: contesta el principal", teamEditor(null));
  add("equipos", "WA-Equipo-Asistente", "Elegir el asistente", teamEditor(supportAgent, true));
  pair("chats", "WA-Chats-Casos-24", "Eligió Soporte", conversation(supportAgent, support, supported));
  pair("chats", "WA-Chats-Casos-24", "Pasó a Ventas", conversation(salesAgent, sales, transferred, supportAgent));
  pair("chats", "WA-Chats-Casos-24", "Un chat nuevo: el menú", conversation(null, null, initial));
  add("chats", "WA-Chats-Casos-24", "Por qué respondió esto", conversation(supportAgent, support, explained, null, true));
  add("chats", "WA-Chats-Casos-24", "Un equipo sin asistente: el principal", conversation(primary, general,
    [...initial, "¿Atienden los sábados?", "Sí, los sábados de 9 a 13."]));
  add("chats", "WA-Chats-Casos-24", "Un solo asistente: sin menú", conversation(primary, null,
    ["Hola, ¿me pueden ayudar?", "¡Hola! Soy Delta. Contame cómo te puedo ayudar."]));
  for (const board of ["M-WA-Asistentes", "M-WA-Equipo-Asistente", "M-WA-Chats-Casos-24"]) {
    cases.push(at320(cases.find((entry) => entry.board === board)));
  }

  return { version: 1, stage: "24", issuer: "http://127.0.0.1:5193", cases, pending: [],
    evidence: "E24 · Tableros aprobados y pantallas con respuestas simuladas para comparar el diseño." };
}

export const galleryFile = fileURLToPath(new URL("./capturas/etapa-24.json", import.meta.url));
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  writeFileSync(galleryFile, `${JSON.stringify(buildGallery(), null, 2)}\n`, "utf8");
}
