import { writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { api, at320, click, fill, galleryApp, galleryCase, scroll } from "../src/test/gallery.ts";
import { visualOperator } from "../src/test/mocks/currentUsers.ts";
import { referenceDataFixture } from "../src/test/mocks/handlers.ts";
import { meOwner, rows, surveyDetail } from "./galeria-etapa-17.mjs";

const now = "2026-10-16T14:00:00Z";
const wa = "/api/organization/whatsapp";
const formRoot = "/api/organization/forms";
const id = (value) => `00000000-0000-4000-8000-${String(2300 + value).padStart(12, "0")}`;
const paged = (items) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: items.length ? 1 : 0, hasPrevious: false, hasNext: false });
const get = (path, body, query) => api("GET", path, body, 200, query);
const post = (path, body) => api("POST", path, body);
const permissions = [...new Set([...meOwner.effectivePermissions.organization, "whatsapp.manage", "whatsapp.customers", "formsuggestions.manage", "formrules.manage"])];
const owner = { ...meOwner, features: ["whatsapp", "forms", "assistant"], permissions,
  effectivePermissions: { ...meOwner.effectivePermissions, organization: permissions } };
const withoutAssistant = { ...owner, features: ["whatsapp", "forms"] };
const operator = { ...visualOperator, moduleCapabilities: [{ key: "assistant", available: false, canConfigure: true, canReadUsage: false }] };

function app(route, fixtures, readyTexts, actions = [], user = owner, readySelector = "main") {
  const topicsBadge = { pending: { topics: 0, questions: 0 } };
  const badges = user.access === "business" && user.features?.includes("assistant")
    ? [get(`${wa}/unanswered-topics/filter-counts`, topicsBadge), get(`${formRoot}/missing/filter-counts`, topicsBadge)] : [];
  return galleryApp(user.access === "platform" ? "visual-operator" : "visual-owner", route, [get("/api/me", user),
    ...(user.access === "platform" ? [] : [get(`${wa}/untaken`, { customers: 2, internal: null })]), ...fixtures, ...badges],
  { now, readyTexts, actions, readySelector });
}

const limits = { maxReplyLength: 400, repliesPerDay: 20, formOffersPerDay: 2 };
const working = { used: 1, limit: 50, resetsAtUtc: "2026-10-17T03:00:00Z", timeZoneId: "America/Argentina/Buenos_Aires", monthlyExhausted: false };
const profile = { name: "Asistente de Grupo Delta", presentation: "Hola, soy el asistente de Grupo Delta.", tone: "Cercano", scope: "Ventas y soporte", boundaries: "No promete entregas", unknownResponse: "Deriva al equipo", handoffMessage: "Te paso con alguien del equipo." };
const cases = [
  { id: id(1), name: "Envíos", when: "Pregunta por los envíos", audience: "Customers", input: "Any", action: { kind: "AnswerFromKnowledge" }, position: 0, active: true },
  { id: id(2), name: "Pedido de service", when: "Se rompió un equipo", audience: "Internal", input: "Any", action: { kind: "OfferForm", formId: id(4) }, position: 1, active: true },
  { id: id(3), name: "Cualquier otra cosa", when: "Cualquier otra cosa", audience: "Both", input: "Any", action: { kind: "Handoff" }, position: 2, active: true, isFallback: true },
];
const agent = { profile, cases, limits: { customers: limits, internal: { ...limits, formOffersPerDay: 10 } },
  knowledge: { business: { name: "Grupo Delta", description: "Ferretería y mantenimiento" }, location: { kind: "Unknown" },
    hours: { days: Array.from({ length: 7 }, () => ({ state: "Unknown", slots: [] })), specialDates: [] },
    products: "Ferretería y mantenimiento", policies: "Envíos a Córdoba", faq: [] },
  version: 11, knowledgeVersion: 4, maximums: { maxReplyLength: 600, maxRepliesPerDay: 30, maxFormOffersPerDay: 50 }, conversationQuota: working };
const attention = { customers: { mode: "Assistant", returnRule: "Idle", version: 21, idleMinutes: 30 },
  internal: { mode: "Person", returnRule: "Never", version: 22, idleMinutes: null } };
const agentApi = `${wa}/assistant/agent`;
const simulation = { actions: [{ caseId: id(1), why: "La consulta coincide con la cobertura de envíos.", used: [],
  preview: { kind: "AnswerFromKnowledge", text: "Sí, hacemos envíos a Córdoba." } }] };
function assistant(tab, texts, actions = [], changes = [], options = {}) {
  const route = `/org/whatsapp/asistente?tab=${tab}${options.testing ? "&probar=1" : ""}`;
  return app(route, [...changes, get(agentApi, agent), get(`${wa}/attention`, attention),
    get(`${agentApi}/form-options`, paged([{ id: id(4), name: "Pedido de service", audience: "Employees" }])),
    post(`${agentApi}/test`, simulation)], texts, actions);
}

const customers = `${wa}/customers/conversations`;
const conversationApi = `${customers}/${id(6)}`;
const chatRoute = `/org/whatsapp/chats/${id(6)}`;
const conversation = { id: id(6), inbox: "Customers", contactId: id(7), contactName: "Martina López", displayNumber: "+5491134567893",
  tags: ["Mayorista"], linkedToAccount: false, accountId: null, windowOpenUntilUtc: "2026-10-17T13:00:00Z", lastMessageAtUtc: now,
  lastMessagePreview: "¿Hacen envíos a Córdoba?", readOnly: false, unread: false, assignedToMe: false, assignee: null, team: null,
  channel: { id: id(8), displayNumber: "+5491134567890", status: "Connected" }, version: 3, attentionMode: "Assistant", pinned: false };
const incoming = { id: id(9), kind: "Text", direction: "Inbound", author: null, text: "¿Hacen envíos a Córdoba?", status: "Received", createdAtUtc: "2026-10-16T13:59:00Z" };
const reply = { ...incoming, id: id(10), createdAtUtc: now, direction: "Outbound", status: "Read", text: "Sí, hacemos envíos a Córdoba.", assistantActionId: id(11) };
const audio = { ...incoming, id: id(12), kind: "Media", mediaKind: "Audio", text: null, transcript: "Se rompió la heladera en la sucursal Centro." };
// La página del contrato trae los mensajes del más nuevo al más viejo.
function chat(texts, actions = [], changes = {}, messages = [reply, incoming], detail = {}) {
  const current = { ...conversation, ...changes };
  return app(chatRoute, [get(customers, { conversations: paged([current]), counts: { customers: 1, internal: 0, untaken: 1 } }),
    get(conversationApi, { conversation: current, messages: paged(messages), ...detail }), get(`${conversationApi}/forms`, { available: true, forms: paged([]) }),
    get(`${wa}/customers/inbox-teams`, paged([])), get(`${wa}/internal/inbox-teams`, paged([])),
    get(`${conversationApi}/actions/${id(11)}`, { caseName: "Envíos", kind: "AnswerFromKnowledge", why: "Consultó la cobertura de envíos.", used: [], text: reply.text, createdAtUtc: now })],
  texts, actions);
}

const whatsappTopic = { id: id(20), topic: "Envíos al interior", description: "Consultas sobre envíos fuera de la ciudad.", questions: 4, people: 3, lastAtUtc: now, state: "Unreviewed", version: 4 };
const missingTopic = { ...whatsappTopic, id: id(21), topic: "Reclamos de clientes", description: "Registro y seguimiento de reclamos.", questions: 5 };
const topicRoutes = { whatsapp: [`${wa}/unanswered-topics`, "/org/whatsapp/preguntas"], forms: [`${formRoot}/missing`, "/org/formularios/faltan"] };
function topics(area, state = "pending", actions = [], texts) {
  const [endpoint, path] = topicRoutes[area];
  const item = area === "whatsapp" ? whatsappTopic : missingTopic;
  const total = { topics: 1, questions: item.questions };
  const zero = { topics: 0, questions: 0 };
  const pending = state === "empty" || state === "dismissed" ? zero : total;
  const response = state === "empty" ? [] : [state === "dismissed" ? { ...item, state: "Dismissed", dismissedBy: "Lucía Fernández", dismissedAtUtc: now } : item];
  return app(`${path}${state === "dismissed" ? "?status=dismissed" : ""}`, [get(endpoint, paged(response)),
    get(`${endpoint}/filter-counts`, { pending, unreviewed: pending, open: zero, dismissed: state === "dismissed" ? total : zero })],
  texts ?? [state === "empty" ? area === "whatsapp" ? "No hay preguntas sin respuesta." : "Nadie pidió formularios que no existen." : item.topic], actions);
}

const baseForm = { ...surveyDetail(), id: rows.visita.id, name: rows.visita.name, prefix: rows.visita.prefix, deactivated: null, retirement: null,
  canManage: true, canPublish: true, appOnly: false, offerWhen: "Cuando un vendedor cuenta que visitó a un cliente." };
const formApi = `${formRoot}/${baseForm.id}`;
const formRoute = `/org/formularios/${baseForm.id}`;
const decisions = { name: baseForm.name, revision: 0, rules: [], questions: [], selectedOptions: { roles: [], members: [], templates: [], questionOptions: [] },
  hasPublishedVersion: true, conversationQuota: working };
const suggestions = { revision: 1, source: { name: rows.visita.name, appOnly: false, selectedOptions: [], questions: [], hasPublishedVersion: true },
  selectedDestinations: [{ id: id(4), name: "Pedido de service", state: "Available", selectedQuestions: [] }],
  suggestions: [{ id: id(5), destinationId: id(4), mode: "Assistant", conditions: [], mappings: [] }] };
const lifecycle = { openSends: 2, lastExpiresAtUtc: "2026-10-16T16:00:00Z", recordCount: 24, loadsInApp: true,
  assistantOffers: true, incomingSuggestions: 2, pendingApprovals: 2, hasFiles: true, hasWorkflow: true };
function formEditor(suffix, texts, actions = [], changes = [], user = owner) {
  return app(`${formRoute}${suffix}`, [...changes, get(formApi, baseForm), get(`${formApi}/lifecycle`, lifecycle),
    get(`${formRoot}/settings`, { maxFileMiB: 7, platformMaxFileMiB: 20, version: 1 }),
    get(`${formRoot}/catalogs`, paged([])), get(`${formRoot}/catalogs/filter-counts`, { all: 0, active: 0 }),
    post(`${formApi}/records/facets`, { total: 24, dimensions: [] }), get(`${formApi}/rules`, decisions),
    post(`${formApi}/rules/proposals`, { rule: { event: "Received", conditions: [], actions: [{ kind: "BuildPdf" }] } }),
    get(`${formApi}/suggestions`, suggestions), get(`${formApi}/suggestions/revisions`, paged([{ revision: 1, savedAtUtc: now, savedBy: "Lucía Fernández" }])),
    get(`${formApi}/suggestions/revisions/1`, suggestions), get(`${formApi}/suggestions/options/forms/${id(4)}/questions`, { questions: [] })],
  texts, actions, user);
}

const platforms = "/api/platform/assistant";
const model = { id: id(31), name: "Sonnet", provider: "Anthropic", providerModelId: "claude-sonnet", inputPricePerMillion: { amount: 3, currency: "USD" },
  outputPricePerMillion: { amount: 15, currency: "USD" }, isActive: true, version: 3 };
const settings = { unsupportedProvider: false, defaultModelId: model.id, allowedModelIds: [model.id], effort: "medium", dailyMessageLimit: 50,
  monthlyOrganizationBudget: { amount: 100, currency: "USD" }, monthlyPersonalBudget: { amount: 50, currency: "USD" }, personalEnabled: false,
  retentionDays: 30, hasKey: true, maskedKeySuffix: "…efgh", version: 20, maxReplyLength: 600, maxRepliesPerDay: 30, maxFormOffersPerDay: 50 };
const reference = referenceDataFixture();
const platformReference = { ...reference, currencies: [...reference.currencies,
  { code: "USD", numericCode: "840", minorUnits: 2, symbol: "US$", displaySymbol: "US$", name: "Dólar estadounidense", namePlural: "Dólares estadounidenses", isEnabled: true, sortOrder: 2 }] };
const platformSettings = app("/plataforma/asistente/configuracion?tab=retention", [get(`${platforms}/settings`, settings),
  get(`${platforms}/models`, paged([model])), get("/api/reference-data", platformReference)],
  ["Máximos del asistente de WhatsApp"], [], operator);

const q = { fieldId: id(39), type: "ShortText", label: "Cliente", maxLength: 80, decimals: null, catalogFields: null };
const recordId = id(40);
const recordRoot = `${formApi}/records`;
const recordApi = `${recordRoot}/${recordId}`;
const record = { id: recordId, formName: baseForm.name, versionNumber: 3, submittedAtUtc: now, displayNumber: "VIS-000130", channel: "whatsapp",
  respondent: { kind: "Member", id: id(41), name: "Tomás Acosta" }, companies: [], questions: [q], titles: [],
  values: { [q.fieldId]: { kind: "text", text: "Ferretería Rosales" } }, sentBy: { byAssistant: true, atUtc: now },
  origin: { proposed: [{ fieldId: q.fieldId, value: { kind: "text", text: "Rosales" }, corrected: true }] },
  chain: [{ recordId: id(42), definitionId: id(4), displayNumber: "SER-000003", formName: "Pedido de service", relation: "Next" }] };
function recordApp(texts, actions = []) {
  return app(`${formRoute}/respuestas/${recordId}/completa`, [get(recordApi, record), get(formApi, baseForm),
    post(`${recordApi}/navigation`, { previousId: null, nextId: null, position: 1, total: 1 }),
    get(`${recordRoot}/columns`, { name: baseForm.name, prefix: baseForm.prefix, versions: [3], columns: [], searchLabels: [], canLoad: false })], texts, actions);
}

export function buildGallery() {
  const cases = [];
  const add = (group, board, state, fixture, options) => cases.push(galleryCase(group, board, state, fixture, options));
  const pair = (group, desktop, mobile, state, fixture, phoneState = state) => {
    add(group, desktop, state, fixture);
    add(group, mobile, phoneState, fixture);
  };
  const agentProfile = assistant("perfil", ["Nombre", "Cómo se presenta"]);
  const agentCases = assistant("casos", ["Envíos", "Pedido de service"]);
  pair("asistente", "WA-Asistente", "M-WA-Asistente", "Perfil", agentProfile);
  pair("asistente", "WA-Asistente", "M-WA-Asistente", "Casos", agentCases);
  add("asistente", "WA-Asistente", "Sin perfil", assistant("perfil", ["Cómo se presenta"], [], [get(agentApi, { ...agent, profile: null, cases: [] })]));
  add("asistente", "WA-Asistente-Casos", "Casos", agentCases);
  pair("asistente", "WA-Asistente-Casos", "M-WA-Asistente", "Editar un caso", assistant("casos", ["Qué hacer"],
    [click("Acciones de Envíos"), click("Editar caso", "menuitem")]));
  add("asistente", "WA-Asistente-Limites", "Límites: Clientes", assistant("limites", ["Volver a ofrecer un formulario rechazado"]));
  add("asistente", "WA-Asistente-Limites", "Límites: Internos", assistant("limites", ["Volver a ofrecer un formulario rechazado"],
    [{ ...click("Bandeja", "button"), exact: false }, click("Internos", "option")]));
  pair("asistente", "WA-Asistente-Limites", "M-WA-Asistente", "Conocimiento", assistant("conocimiento", ["Datos del negocio", "Horarios"]));
  const testAgent = assistant("perfil", ["No se mandó nada.", simulation.actions[0].preview.text],
    [fill("Mensajes", "¿Hacen envíos a Córdoba?"), click("Probar")], [], { testing: true });
  pair("asistente", "WA-Asistente-Probar", "M-WA-Asistente", "¿Hacen envíos a Córdoba?", testAgent, "Probar: lo que haría");
  const testDaily = assistant("perfil", ["Mensajes"], [fill("Mensajes", "¿Hacen envíos a Córdoba?")],
    [get(agentApi, { ...agent, conversationQuota: { ...working, used: 50 } })], { testing: true });
  pair("asistente", "WA-Asistente-Probar", "M-WA-Asistente", "Cupo del día agotado", testDaily, "Probar: cupo del día agotado");
  add("asistente", "WA-Asistente-Probar", "Tope de IA agotado", assistant("perfil", ["Mensajes"], [],
    [get(agentApi, { ...agent, conversationQuota: { ...working, monthlyExhausted: true } })], { testing: true }));
  add("asistente", "WA-Modo-Atencion", "Clientes", assistant("atencion", ["Quién atiende los chats nuevos", "Minutos sin mensajes"]));
  add("asistente", "M-WA-Modo-Atencion", "Atención de la bandeja", assistant("atencion", ["Quién atiende los chats nuevos"]));

  const answer = chat([reply.text]);
  pair("chat", "WA-Chats-Casos", "M-WA-Chats-Casos", "Responde con el conocimiento", answer);
  pair("chat", "WA-Chats-Casos", "M-WA-Chats-Casos", "Por qué respondió esto",
    chat(["Consultó la cobertura de envíos."], [click("Por qué respondió esto")]));
  pair("chat", "WA-Chats-Asistente", "M-WA-Conversacion-Asistente", "Modo Asistente", answer);
  add("chat", "M-WA-Modo-Atencion", "Asistente", answer);
  add("chat", "M-WA-Modo-Atencion", "Fijada", chat(["Fijada"], [], { pinned: true }));
  const needsPerson = (reason, text) => chat([text], [], { attentionMode: "Person", needsPerson: { atUtc: now, reason, limit: reason === "DailyOfferLimit" ? 1 : null } });
  pair("chat", "WA-Chats-Casos", "M-WA-Chats-Casos", "No pudo responder", needsPerson("AssistantFailed", "El asistente no pudo responder"));
  pair("chat", "WA-Chats-Casos", "M-WA-Chats-Casos", "Tope de ofrecimientos", needsPerson("DailyOfferLimit", "Llegó al tope de ofrecimientos del día"));
  add("chat", "WA-Chats-Casos", "El tope del día", needsPerson("DailyReplyLimit", "Llegó al tope de respuestas de hoy"));
  const audioApp = chat([audio.transcript], [], {}, [reply, audio]);
  pair("chat", "WA-Chats-Audio", "M-WA-Conversacion-Asistente", "Transcripto", audioApp, "Audio transcripto");
  add("chat", "WA-Chats-Audio", "No se pudo pasar a texto", chat(["No pudimos pasar este audio a texto"], [],
    { attentionMode: "Person", needsPerson: { atUtc: now, reason: "AudioTranscriptionFailed" } }, [{ ...audio, transcript: null, transcriptionFailed: true }]));
  const linkedOffer = { id: id(13), definitionId: id(4), versionId: id(14), versionNumber: 2, name: "Pedido de service",
    prefill: [{ fieldId: id(15), label: "Equipo", value: { text: "Heladera de la sucursal Centro" } }] };
  pair("chat", "WA-Chats-Sugerencia", "M-WA-Conversacion-Asistente", "Sugerencia", chat(["Sugerencia del asistente", linkedOffer.name],
    [], {}, [reply, incoming], { suggestions: [linkedOffer] }));

  for (const [area, desktop, mobile, topic] of [["whatsapp", "WA-Preguntas-Sin-Respuesta", "M-WA-Preguntas-Sin-Respuesta", whatsappTopic],
    ["forms", "FRM-Faltan", "M-FRM-Faltan", missingTopic]]) {
    pair("temas", desktop, mobile, "Pendientes", topics(area));
    pair("temas", desktop, mobile, "Acciones de un tema", topics(area, "pending", [click(`Acciones de ${topic.topic}`)], ["Marcar como revisado"]));
    pair("temas", desktop, mobile, "Descartados", topics(area, "dismissed"));
    pair("temas", desktop, mobile, "Vacío", topics(area, "empty"));
    add("temas", desktop, "Descartar un tema", topics(area, "pending", [click(`Acciones de ${topic.topic}`), click("Descartar", "menuitem")],
      [`¿Descartar «${topic.topic}»?`]));
  }
  const alert = { id: "assistantUnanswered:5", kind: "assistantUnanswered", params: { count: "3" }, occurredAtUtc: now,
    link: topicRoutes.whatsapp[1], read: false };
  const notifications = [get("/api/notifications", { items: [alert], unread: 1 })];
  const home = get("/api/home", { organization: { users: { total: 11 }, roles: { total: 7 }, companies: { total: 3 },
    publicPage: { state: "Published" }, settings: { domain: "delta.ejemplo.com" }, audit: { lastChangeAtUtc: now } }, companies: [], pending: [] });
  add("temas", "Campana-23", "Con avisos", app("/org", [...notifications, home], ["3 preguntas sin respuesta del asistente"], [click("Avisos: 1")], owner, "body"), { stateKey: "campana" });
  add("temas", "M-Campana-23", "Con avisos", app("/avisos", notifications, ["3 preguntas sin respuesta del asistente"]));

  add("formularios", "FRM-Editor-Asistente", "Con «Cuándo lo ofrece»", formEditor("", ["Cuándo lo ofrece el asistente"], [click("Canales")]));
  add("formularios", "FRM-Editor-Asistente", "Sin «Cuándo lo ofrece»", formEditor("", ["Cuándo lo ofrece el asistente"], [click("Canales")], [get(formApi, { ...baseForm, offerWhen: null })]));
  add("formularios", "FRM-Editor-Asistente", "Sin el asistente", formEditor("", ["Para quién es"], [click("Canales")], [], withoutAssistant));
  add("formularios", "FRM-Editor-Asistente", "Solo en la app", formEditor("", ["Cuándo lo ofrece el asistente"], [click("Canales")], [get(formApi, { ...baseForm, appOnly: true })]));
  add("formularios", "FRM-Editor-Sugerencias", "Sugerencias", formEditor("/sugerencias", ["Qué sugerir después", "Pedido de service"]));
  add("formularios", "FRM-Editor-Sugerencias", "Editar una sugerencia", formEditor(`/sugerencias?idea=${id(5)}`, ["Cómo se ofrece", "Formulario a sugerir"]));
  add("formularios", "FRM-Editor-Sugerencias", "Historial", formEditor("/sugerencias?historial=1", ["Historial de las sugerencias"]));
  add("formularios", "FRM-Editor-Sugerencias", "Hacia un dado de baja", formEditor("/sugerencias", ["El formulario está dado de baja."], [],
    [get(`${formApi}/suggestions`, { ...suggestions, selectedDestinations: [{ ...suggestions.selectedDestinations[0], state: "Deactivated" }] })]));
  add("formularios", "FRM-Editor-Sugerencias", "Sin el asistente", formEditor("/sugerencias", ["Preguntar siempre"], [], [], withoutAssistant));
  add("formularios", "FRM-Editor-Sugerencias", "Solo en la app", formEditor("/sugerencias", ["Qué sugerir después"], [],
    [get(`${formApi}/suggestions`, { ...suggestions, source: { ...suggestions.source, appOnly: true } })]));
  const draftRule = formEditor("/reglas", ["Qué tiene que pasar"], [click("Desde texto")]);
  pair("formularios", "FRM-Editor-Reglas-23", "M-FRM-Reglas-23", "Armar desde un texto", draftRule);
  for (const [state, quota, reason] of [["Tope de IA agotado", { ...working, monthlyExhausted: true }, "Se agotó el tope de IA del mes."],
    ["Cupo del día agotado", { ...working, used: 50 }, "Usaste tus"]]) {
    pair("formularios", "FRM-Editor-Reglas-23", "M-FRM-Reglas-23", state, formEditor("/reglas", [reason], [click("Desde texto")], [get(`${formApi}/rules`, { ...decisions, conversationQuota: quota })]));
  }
  add("formularios", "FRM-Editor-Reglas-23", "La regla propuesta", formEditor("/reglas", ["Regla 1"],
    [click("Desde texto"), fill("Qué tiene que pasar", "Al recibir la visita, generá un PDF."), click("Armar")]));
  add("formularios", "FRM-Respuesta-Cadena", "La mandó el asistente", recordApp(["Cómo empezó", "El asistente"]));
  add("formularios", "FRM-Respuesta-Cadena", "Los datos que propuso", recordApp(["Corregido al completar"], [click("Ver los datos propuestos")]));
  add("formularios", "FRM-Respuesta-Cadena", "La cadena", recordApp(["SER-000003"]));
  add("formularios", "FRM-Dar-De-Baja-23", "Con envíos abiertos", app("/org/formularios", [get(formRoot, paged([rows.visita])),
    get(`${formRoot}/filter-counts`, { all: 1, deactivated: 0 }), get(`${formRoot}/pending`, paged([])), get(`${formApi}/lifecycle`, lifecycle)],
  ["No lo ofrece más", "2 hacia este formulario"], [click(`Acciones de ${baseForm.name}`), click("Dar de baja", "menuitem")]));
  add("formularios", "FRM-Editor-Baja-23", "El detalle", formEditor("", ["No lo ofrece.", "vuelven si se reactiva"],
    [click("Quién lo dio de baja, cuándo y qué pasa en WhatsApp")], [get(formApi, { ...baseForm, deactivated: { byName: "Lucía Fernández", atUtc: now }, retirement: { state: "Pending" } })]));
  pair("plataforma", "Plat-Asistente-Config-23", "M-Plat-Asistente-Config-23", "Configurada", {
    ...platformSettings, actions: [scroll("Máximos del asistente de WhatsApp", "heading")],
  });

  for (const board of ["M-WA-Asistente", "M-WA-Modo-Atencion", "M-WA-Chats-Casos", "M-WA-Conversacion-Asistente", "M-WA-Preguntas-Sin-Respuesta",
    "M-FRM-Faltan", "M-Campana-23", "M-FRM-Reglas-23", "M-Plat-Asistente-Config-23"]) cases.push(at320(cases.find((item) => item.board === board)));
  return { version: 1, stage: "23", issuer: "http://127.0.0.1:5192", cases, pending: [],
    evidence: "E23 · Captura de tableros aprobados con datos simulados. La operación de API, audio y canal se comprueba en el E2E de la etapa." };
}

export const galleryFile = fileURLToPath(new URL("./capturas/etapa-23.json", import.meta.url));
export const galleryText = () => `${JSON.stringify(buildGallery(), null, 2)}\n`;
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) writeFileSync(galleryFile, galleryText(), "utf8");
