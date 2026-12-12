import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { api, at320, click, fill, galleryApp, galleryCase, scroll } from "../src/test/gallery.ts";
import { consumerWithoutOrganizations } from "../src/test/mocks/currentUsers.ts";
import { meOwner } from "./galeria-etapa-17.mjs";

const now = "2026-10-16T12:00:00Z";
const organization = "/api/organization";
const forms = `${organization}/forms`;
const whatsApp = `${organization}/whatsapp`;
const id = "00000000-0000-4000-8000-000000002101";
const roleId = "00000000-0000-4000-8000-000000002102";
const fieldId = "00000000-0000-4000-8000-000000002103";
const recordId = "00000000-0000-4000-8000-000000002104";
const taskId = "00000000-0000-4000-8000-000000002105";
const blockId = "00000000-0000-4000-8000-000000002106";
const freeTextId = "00000000-0000-4000-8000-000000002107";
const name = "Visita a cliente";
const number = "VIS-000130";
const form = `${forms}/${id}`;
const record = `${form}/records/${recordId}`;
const route = `/org/formularios/${id}`;
const sheet = `${route}/respuestas`;
const full = `${sheet}/${recordId}/completa`;
const owner = { ...meOwner, features: ["whatsapp", "forms"], effectivePermissions: { ...meOwner.effectivePermissions,
  organization: [...new Set([...meOwner.effectivePermissions.organization, "forms.read", "forms.manage", "forms.publish", "formrecords.read",
    "formrecords.create", "formrecords.correct", "formrules.manage", "formapprovals.decide", "whatsapp.customers", "whatsapp.manage"])] } };
const consumer = { ...consumerWithoutOrganizations, firstName: "Lucía", lastName: "Fernández", displayName: "Lucía Fernández", features: ["whatsapp"] };
const paged = (items) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
const get = (path, body) => api("GET", path, body);
const post = (path, body) => api("POST", path, body);
const clipped = (name) => ({ ...click(name), exact: false });

function app(path, responses, readyTexts, actions = [], user = owner, readySelector = "main") {
  const me = { ...user, permissions: user.effectivePermissions.organization };
  return galleryApp(user.access === "consumer" ? "consumer-empty" : "visual-owner", path, [
    get("/api/me", me), get(`${whatsApp}/untaken`, { customers: 0, internal: 0 }), ...responses,
  ], { now, actions, readyTexts, readySelector });
}

const rules = { name, revision: 3, hasPublishedVersion: true,
  questions: [{ fieldId, type: "ShortText", label: "Cliente" }, { fieldId: freeTextId, type: "YesNo", label: "¿Urgente?", rowsOf: blockId },
    { fieldId: blockId, type: "Rows", label: "Productos" }],
  selectedOptions: { roles: [{ id: roleId, name: "Supervisión" }], members: [], templates: [], questionOptions: [] },
  rules: [{ event: "Received", conditions: [], actions: [{ kind: "RequestApproval", roleId }] },
    { event: "Approved", conditions: [], actions: [{ kind: "NotifySubmitter", text: "Aprobaron {number}.", attachPdf: false }] }],
};
const rulesCalls = [get(`${form}/rules`, rules), get(`${form}/rules/options/roles`, paged([{ id: roleId, name: "Supervisión" }]))];
const rulesApp = app(`${route}/reglas`, rulesCalls, ["Guardar reglas", "Pedir aprobación"]);
const blockRules = { ...rules, name: "Pedido de materiales", rules: [{ event: "Received",
  conditions: [{ fieldId: freeTextId, operator: "in", values: ["true"] }], actions: [{ kind: "NotifyRole", roleId, text: "Nuevo pedido {number}." }] }] };
const blockApp = app(`${route}/reglas`, [get(`${form}/rules`, blockRules)], ["Guardar reglas", "¿Urgente?"]);
const design = { revision: 3, organization: { name: "Grupo Delta" }, design: { name: "Comprobante de visita", style: "Classic", includeOrganizationHeader: true,
  sections: [{ title: "La visita", fieldIds: [fieldId] }], includePhotos: true, includeApprover: true, signatures: [] } };
const pdfApp = app(`${route}/pdf`, [...rulesCalls, get(`${form}/pdf-design`, design)], ["Guardar diseño", "Comprobante de visita"],
  [clipped("Estilo"), click("Moderno", "option")]);

const respondent = { kind: "Member", name: "Tomás Acosta" };
const approval = { recordId, taskId, submittedAtUtc: now, displayNumber: number, reasonRequired: true, version: 4, formName: name,
  respondent, roleName: "Supervisión" };
const columns = { formName: name, prefix: "VIS", columns: [], versions: [3], searchLabels: [], activeVersionNumber: 3, approvals: true, unresolvedActionCount: 1 };
const detail = { id: recordId, displayNumber: number, submittedAtUtc: now, respondent, formName: name, versionNumber: 3, version: 4,
  channel: "web", state: "PendingApproval", canCorrect: true, canVoid: true, questions: [{ fieldId, type: "ShortText", label: "Cliente" }],
  titles: [], companies: [], values: { [fieldId]: { kind: "text", text: "Ferretería Rosales" } } };
const workflow = { ruleRevision: 3, approval: { taskId, state: "Open", canDecide: true, requestedAtUtc: now, reasonRequired: true, roleName: approval.roleName }, activity: [] };
const sheetCalls = [get(`${form}/records/columns`, columns), post(`${form}/records/search`, paged([detail])),
  post(`${form}/records/facets`, { total: 1, dimensions: [] }), get(record, detail), get(`${record}/workflow`, workflow),
  get(`${form}/approvals/${taskId}`, approval),
  post(`${record}/navigation`, { previousId: null, nextId: null, position: 1, total: 1 })];
const queueCalls = [get(`${forms}/pending`, paged([{ id, name, pending: 1 }])), get(`${form}/approvals`, paged([approval])),
  get(`${form}/approvals/${taskId}/continuation`, { items: [], position: 1, total: 1 }), ...sheetCalls];
const queueApp = app(`${sheet}?vista=por-aprobar`, queueCalls, [number, "Supervisión"]);
const approvalApp = (confirm) => app(`${sheet}?vista=por-aprobar&respuesta=${taskId}`, queueCalls,
  confirm ? [`¿Aprobar ${number}?`, "Cancelar"] : [number, "Aprobar"], confirm ? [click("Aprobar")] : []);
const correction = { name, versionId: id, versionNumber: 3, version: 4, submitLabel: "Enviar",
  maxFileBytes: 10_000_000, questions: detail.questions, titles: [], answers: detail.values, files: [], rows: [] };
const correctionApp = app(full, [...sheetCalls, get(`${record}/correction`, correction)],
  [`Corregir ${number}`, "Motivo de la corrección", "Guardar corrección"], [click("Corregir")]);
const voidApp = app(full, sheetCalls, [`¿Anular ${number}?`, "Motivo"], [click("Más acciones"), click("Anular", "menuitem")]);
const list = { id, name, prefix: "VIS", audience: "Employees", status: "Published", activeVersionNumber: 3, updatedAtUtc: now,
  questionCount: 1, hasRecords: true, openSends: 2, canLoad: true, whatsAppConnected: true, pendingApprovals: 3 };
const listingCalls = [get(forms, paged([list])), get(`${forms}/filter-counts`, { all: 1, deactivated: 0 }), ...queueCalls];
const listingApp = app("/org/formularios", listingCalls, [name, "Por aprobar"]);
const dashboard = { period: "Day", total: 24, buckets: [{ start: "2026-10-13", count: 8 }, { start: "2026-10-14", count: 7 },
  { start: "2026-10-15", count: 9 }], numbers: [], choices: [], respondents: [], states: [
  { state: "Received", count: 6 }, { state: "PendingApproval", count: 3 }, { state: "Approved", count: 12 },
  { state: "Rejected", count: 2 }, { state: "Voided", count: 1 },
] };
const dashboardApp = app(`${route}/tablero`, [...queueCalls, get(`${form}/dashboard-settings`, { hiddenCards: [], countBy: {} }),
  post(`${form}/records/dashboard`, dashboard)], [name, "Por estado"]);
const own = { ...owner, effectivePermissions: { ...owner.effectivePermissions, organization: ["formrecords.create"], companies: {} } };
const ownApp = app(sheet, [get(`${form}/own-records/columns`, columns), post(`${form}/own-records/search`, paged([{ ...detail, hasPdf: true, state: "Approved" }])),
  post(`${form}/own-records/facets`, { total: 1, dimensions: [] }), get(`${form}/own-records/${recordId}`, detail)], [number, "Aprobada"], [], own);
const retirement = app("/org/formularios", [...listingCalls, get(`${form}/lifecycle`, { openSends: 2, lastExpiresAtUtc: now,
  recordCount: 24, hasFiles: true, loadsInApp: true, hasWorkflow: true, pendingApprovals: 3 })],
  ["Se conserva", "Aprobaciones pendientes", "No se carga más"], [click(`Acciones de ${name}`), click("Dar de baja", "menuitem")], owner, '[role="dialog"]');

function sample(file, name) {
  const { examples } = JSON.parse(readFileSync(new URL(`../../ArquitecturaBaseMutitenant/docs/contracts/examples/${file}.json`, import.meta.url), "utf8"));
  const example = examples.find((item) => item.name === name);
  if (!example) throw new Error(`Falta el ejemplo «${name}».`);
  return example.body;
}

const editor = sample("forms", "Leer la definición con condiciones, cálculos y bloque");
const email = { fieldId, label: "Correo", type: "Email", required: true };
function editorApp(deactivated = false) {
  const model = { ...editor, id, name, prefix: "VIS", whatsAppConnected: true, appOnly: false,
    questions: [{ ...email, options: [] }], titles: [],
    ...(deactivated ? { deactivated: { atUtc: now, byName: "Lucía Fernández" } } : {}) };
  return app(route, [get(form, model), get(`${forms}/settings`, { maxFileMiB: 7, platformMaxFileMiB: 20, version: 1 }),
    get(`${forms}/catalogs`, paged([])), get(`${forms}/catalogs/filter-counts`, { all: 0, active: 0 }), ...sheetCalls,
    get(`${form}/lifecycle`, { openSends: 2, loadsInApp: true, recordCount: 24 })],
  [name, deactivated ? `De baja · versión ${model.activeVersion.number}` : "Correo"]);
}
const entry = { ...sample("forms", "Versión activa con bloque para cargar"), name, submitLabel: "Enviar", questions: [email], titles: [] };
function entryApp(invalid = false) {
  return app(`${route}/cargar`, [get(`${form}/entry`, entry)], ["Correo", invalid ? "Ingresá un correo válido." : "Enviar"],
    invalid ? [fill("Correo", "lucia@"), click("Enviar")] : []);
}

const storedChat = sample("whatsapp-form-logic", "Tarjeta de organización con bloque, ítem vacío y monto");
const conversation = { ...storedChat.conversation, contactName: "Tomás Acosta", windowOpenUntilUtc: "2026-10-17T12:00:00Z" };
const customers = `${whatsApp}/customers/conversations`;
const messagesApi = `${customers}/${conversation.id}`;
const notice = { id: taskId, kind: "Text", direction: "Outbound", author: null, text: "Recibimos VIS-000126. Te avisamos cuando la aprueben.",
  mediaKind: null, status: "Read", failureReason: null, createdAtUtc: now, formNotice: { kind: "Rule", formName: name } };
function chatApp(messages, readyTexts) {
  return app(`/org/whatsapp/chats/${conversation.id}`, [get(customers, { conversations: paged([conversation]), counts: { customers: 1, internal: 0, untaken: 0 } }),
    get(messagesApi, { conversation, messages: paged(messages) }), get(`${messagesApi}/forms`, { available: true, forms: paged([]) }),
    get(`${whatsApp}/customers/inbox-teams`, paged([])), get(`${whatsApp}/internal/inbox-teams`, paged([]))], readyTexts);
}
const ruleNoticeApp = chatApp([...storedChat.messages.items, notice], ["Acción del formulario", "Automático"]);
const stalledNoticeApp = chatApp([...storedChat.messages.items, { ...notice, text: "Tu respuesta quedó frenada. Ya le avisamos a quien la administra.",
  formNotice: { kind: "Stalled", formName: "Pedido de materiales" } }], ["Regla frenada", "Automático"]);
const updatedCard = storedChat.messages.items.find((message) => message.form?.state === "Saved");
const correctedCard = { ...updatedCard, form: { ...updatedCard.form, after: { kind: "Corrected", displayNumber: "VIS-000126" } } };

const publicNumber = "+5491155550100";
function accountApp(mode, actions = []) {
  const chat = { organizationId: id, organizationName: "Grupo Delta", organizationStatus: "Active", link: mode === "expired" ? "Linked" : mode,
    linkId: mode === "NoChat" ? null : taskId, displayNumber: publicNumber, noticesUntilUtc: mode === "Linked" ? "2026-10-16T12:40:00Z" : null };
  return app("/cuenta", [get("/api/me/whatsapp/chats", paged([chat, { ...chat, organizationId: roleId, organizationName: "Beta S.R.L.", organizationStatus: "Suspended" }])),
    get("/api/me/login-methods", { methods: [], canLinkGoogle: false, needsPersonalLoginMethod: false, accountDeletionGraceDays: 30, soleOwnerOrganizations: [] })],
  ["Chat de WhatsApp", mode === "expired" ? "Solo con plantilla" : mode === "Unlinked" ? "Sin vincular" : "Suspendida"], actions, consumer);
}

const template = { id: fieldId, name: "Comprobante", headerFormat: "Document", category: "Utility", status: "Approved", isSystem: false,
  languages: [{ culture: "es-AR", category: "Utility" }], body: "Aprobaron {{1}}. Te mandamos el comprobante.",
  variables: [{ label: "respuesta", example: number }], updatedAtUtc: now, version: 2 };
const templateApp = app("/org/whatsapp/plantillas", [get(`${whatsApp}/templates`, { templates: paged([template]), approved: 1 })],
  ["Así llega", "Documento (el PDF)", `${number}.pdf`], [click("Acciones de Comprobante"), click("Duplicar", "menuitem")]);

export function buildGallery() {
  const cases = [];
  const add = (group, board, state, fixture, stateKey) => cases.push(galleryCase(group, board, state, fixture, { stateKey }));
  function pair(group, desktop, mobile, state, fixture, phoneState = state) {
    add(group, desktop, state, fixture);
    add(group, mobile, phoneState, fixture);
  }
  pair("reglas", "FRM-Editor-Reglas", "M-FRM-Reglas", "Reglas", rulesApp);
  pair("reglas", "FRM-Editor-Reglas-Bloque", "M-FRM-Reglas-Bloque", "Las reglas", blockApp);
  add("pdf", "FRM-Pdf", "Estilo moderno", pdfApp);
  pair("lista", "FRM-Formularios-21", "M-FRM-Formularios-21", "Activos", listingApp);
  pair("aprobacion", "FRM-Por-Aprobar", "M-FRM-Por-Aprobar", "Para mí", queueApp);
  for (const confirmed of [false, true]) pair("aprobacion", "FRM-Respuesta-Aprobacion", "M-FRM-Respuesta-Aprobacion", confirmed ? "¿Aprobar?" : "Por aprobar", approvalApp(confirmed));
  pair("correccion", "FRM-Respuesta-Corregir", "M-FRM-Respuesta-Corregir", "Corregir", correctionApp);
  pair("correccion", "FRM-Respuesta-Anular", "M-FRM-Respuesta-Anular", "Anular", voidApp);
  cases.push(at320(cases.find((item) => item.board === "M-FRM-Respuesta-Corregir")));
  add("baja", "FRM-Dar-De-Baja-21", "Con envíos abiertos", retirement);
  add("baja", "FRM-Editor-Baja-21", "De baja", editorApp(true));
  add("correo", "FRM-Editor-21", "El tipo «Correo»", editorApp());
  pair("correo", "FRM-Cargar-Respuesta-21", "M-FRM-Cargar-Respuesta-21", "Nueva respuesta", entryApp());
  pair("correo", "FRM-Cargar-Respuesta-21", "M-FRM-Cargar-Respuesta-21", "Un correo mal escrito", entryApp(true));
  pair("tablero", "FRM-Tablero-21", "M-FRM-Tablero-21", "Por día", dashboardApp);
  pair("propias", "FRM-Respuestas-Propias-21", "M-FRM-Respuestas-Propias-21", "Lo suyo", ownApp);
  add("whatsapp", "WA-Chats-Respuesta-21", "Después se corrigió", chatApp([correctedCard], ["Después se corrigió"]));
  pair("whatsapp", "WA-Chats-Avisos", "M-WA-Conversacion-Avisos", "Al recibirla", ruleNoticeApp, "Al aprobarla");
  pair("whatsapp", "WA-Chats-Avisos", "M-WA-Conversacion-Avisos", "Su regla se frenó", stalledNoticeApp);
  for (const [state, mode] of [["Con el chat vinculado", "Linked"], ["Pasadas las 24 horas", "expired"], ["Sin vincular", "Unlinked"], ["Sin chat todavía", "NoChat"]]) {
    const fixture = accountApp(mode, [scroll("Chat de WhatsApp", "heading", "start")]);
    add("cuenta", "Cuenta-21", state, fixture, "chat");
    add("cuenta", "M-Cuenta-21", state, fixture);
  }
  pair("plantilla", "WA-Plantilla-Nueva-21", "M-WA-Plantilla-Nueva-21", "Comprobante, con el PDF", templateApp);
  return { version: 1, stage: "21", issuer: "http://127.0.0.1:5192", cases, pending: [],
    evidence: "E21 · Comparación de las pantallas aprobadas con datos simulados. El recorrido y el E2E de la etapa ejercitan la API real local." };
}

export const galleryFile = fileURLToPath(new URL("./capturas/etapa-21.json", import.meta.url));
export const galleryText = () => JSON.stringify(buildGallery(), null, 2) + "\n";
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) writeFileSync(galleryFile, galleryText(), "utf8");
