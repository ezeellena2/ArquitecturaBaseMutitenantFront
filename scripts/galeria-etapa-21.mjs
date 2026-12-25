import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { api, at320, click, fill, galleryApp, galleryCase, press, scroll } from "../src/test/gallery.ts";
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
/** La ficha, de donde «Reglas» lee el estado de su banda. */
const definition = { id, name, prefix: "VIS", activeVersion: { id: "v3", number: 3, publishedAtUtc: now }, publication: null, deactivated: null };
const rulesCalls = [get(form, definition), get(`${form}/rules`, rules), get(`${form}/rules/options/roles`, paged([{ id: roleId, name: "Supervisión" }]))];
const rulesApp = app(`${route}/reglas`, rulesCalls, ["Guardar reglas", "Pedir aprobación"]);
const blockRules = { ...rules, name: "Pedido de materiales", rules: [{ event: "Received",
  conditions: [{ fieldId: freeTextId, operator: "in", values: ["true"] }], actions: [{ kind: "NotifyRole", roleId, text: "Nuevo pedido {number}." }] }] };
/** Una opción del ⋮ de una regla de la lista. */
const ruleAction = (number, option) => [press(`Acciones de la regla ${number}`), click(option, "menuitem")];
const blockApp = app(`${route}/reglas`, [get(form, { ...definition, name: blockRules.name }), get(`${form}/rules`, blockRules)], ["Regla 1", "¿Urgente?"],
  ruleAction(1, "Ver detalle"), owner, '[role="dialog"]');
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
const approvalApp = (confirm) => app(`${sheet}?vista=por-aprobar&respuesta=${taskId}`, queueCalls,
  confirm ? [`¿Aprobar ${number}?`, "Cancelar"] : [number, "Aprobar"], confirm ? [click("Aprobar")] : []);
const correction = { name, versionId: id, versionNumber: 3, version: 4, submitLabel: "Enviar",
  maxFileBytes: 10_000_000, questions: detail.questions, titles: [], answers: detail.values, files: [], rows: [] };
const correctionApp = app(full, [...sheetCalls, get(`${record}/correction`, correction)],
  [`Corregir ${number}`, "Motivo de la corrección", "Guardar corrección"], [click("Corregir")]);
const voidApp = app(full, sheetCalls, [`¿Anular ${number}?`, "Motivo"], [click("Más acciones"), click("Anular", "menuitem")]);
const list = { id, name, prefix: "VIS", audience: "Employees", status: "Published", activeVersionNumber: 3, updatedAtUtc: now,
  questionCount: 1, hasRecords: true, openSends: 2, canLoad: true, whatsAppConnected: true, pending: 3 };
const listingCalls = [get(forms, paged([list])), get(`${forms}/filter-counts`, { all: 1, deactivated: 0 }), ...queueCalls];
const listingApp = app("/org/formularios", listingCalls, [name, "3 por aprobar"]);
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

// La planilla con las vistas de la aprobación (FRM-Respuestas-21), con los datos del tablero: «Visita a cliente», versión 4,
// 24 respuestas, tres por aprobar para Supervisor y dos con una acción por resolver.
const board = (n) => `00000000-0000-4000-8000-0000000021${String(n).padStart(2, "0")}`;
const [clientField, amountField, reasonField] = [10, 12, 13].map(board);
const [newSale, followUp, complaint, warranty] = [14, 15, 16, 17].map(board);
const supervisor = { id: board(18), name: "Supervisor" };
const ownerRole = { id: board(19), name: "Dueño" };
const noticeTemplate = { id: board(20), name: "Aviso de formulario", language: "es-AR", documentHeader: false, variables: [{ label: "respuesta" }] };
const receiptTemplate = { id: board(21), name: "Comprobante", language: "es-AR", documentHeader: true, variables: [{ label: "respuesta" }] };
const at = (day, time) => new Date(`2026-10-${day}T${time}:00-03:00`).toISOString();
const reasons = { "Venta nueva": newSale, Seguimiento: followUp, Reclamo: complaint };
const member = (n, name) => ({ kind: "Member", id: board(n), name });
const people = { paula: member(30, "Paula Méndez"), florencia: member(31, "Florencia Fernández de la Fuente"), martin: member(32, "Martín Paz"),
  marta: { kind: "Contact", id: board(33), name: "Marta Gil" }, tomas: member(34, "Tomás Acosta"), unknown: { kind: "Member", id: null, name: null } };
function row(n, state, day, time, who, channel, client, amount, reason, extra = {}) {
  return { id: board(40 + (n % 60)), displayNumber: `VIS-000${n}`, versionNumber: 4, submittedAtUtc: at(day, time), channel, respondent: people[who],
    companies: [], state, hasPdf: state === "Approved", hasUnresolvedActions: false, ...extra, values: {
      [clientField]: { kind: "text", text: client },
      [amountField]: amount === null ? null : { kind: "number", number: String(amount) },
      [reasonField]: { kind: "choices", choices: [{ id: reasons[reason], label: reason, fields: [] }] } } };
}
const allRows = [
  row(130, "PendingApproval", 15, "16:20", "paula", "whatsapp", "Corralón El Puente", null, "Seguimiento"),
  row(129, "Approved", 15, "11:47", "florencia", "whatsapp", "Obra Centro", 48000, "Venta nueva"),
  row(128, "Approved", 14, "17:02", "martin", "web", "Distribuidora Norte", 212000, "Venta nueva"),
  row(127, "PendingApproval", 14, "09:30", "marta", "whatsapp", "Ferretería Sur", 0, "Reclamo"),
  row(126, "Approved", 13, "15:30", "tomas", "whatsapp", "Ferretería Rosales", 125500, "Venta nueva"),
  row(125, "Rejected", 13, "14:10", "unknown", "whatsapp", "Obra Centro", null, "Seguimiento"),
  row(124, "Approved", 13, "12:20", "paula", "whatsapp", "Corralón El Puente", 96300, "Venta nueva"),
  row(123, "PendingApproval", 13, "11:04", "tomas", "whatsapp", "Ferretería Rosales", 0, "Seguimiento"),
  row(122, "Received", 12, "17:40", "martin", "whatsapp", "Distribuidora Norte", 54200, "Venta nueva", { hasUnresolvedActions: true }),
  row(121, "Received", 12, "10:02", "paula", "whatsapp", "Obra Centro", 15750, "Seguimiento"),
];
const unresolvedRows = [allRows[8], row(108, "Received", "02", "10:30", "tomas", "whatsapp", "Ferretería Sur", 12000, "Venta nueva",
  { hasUnresolvedActions: true })];
const voidedRows = [row(119, "Voided", 11, "16:12", "tomas", "whatsapp", "Ferretería Rosales", 125500, "Venta nueva")];
const column = (fieldId, label, type, more = {}) => ({ key: `field:${fieldId}`, fieldId, label, type, retired: false, sortable: true, ...more });
const boardColumns = { formName: name, prefix: "VIS", activeVersionNumber: 4, canLoad: true, versions: [4], searchLabels: [], approvals: true, unresolvedActionCount: 2,
  columns: [column(clientField, "Cliente", "ShortText"),
    column(amountField, "Monto estimado", "Number", { decimals: 2 }), column(reasonField, "Motivo", "Choice")] };
const pagedOf = (items, totalCount = items.length) => ({ ...paged(items), totalCount, totalPages: Math.ceil(totalCount / 10), hasNext: totalCount > 10 });
const boardFacets = (total) => ({ total, dimensions: [{ key: "channel", hasMore: false, options: [
  { value: "whatsapp", label: "WhatsApp", count: total - 1, retired: false }, { value: "web", label: "App", count: 1, retired: false }] }] });
const queued = [allRows[7], allRows[3], allRows[0]].map((item, index) => ({ recordId: item.id, taskId: board(70 + index),
  displayNumber: item.displayNumber, submittedAtUtc: item.submittedAtUtc, roleName: supervisor.name, respondent: { kind: item.respondent.kind, name: item.respondent.name } }));
function boardSheet(rows, total, actions = [], readyTexts = [rows[0].displayNumber], view = "todas", user = owner) {
  return app(`${sheet}?vista=${view}`, [get(`${form}/records/columns`, boardColumns), post(`${form}/records/search`, pagedOf(rows, total)),
    post(`${form}/records/facets`, boardFacets(24)), get(`${forms}/pending`, paged([{ id, name, pending: 3 }])),
    get(`${form}/approvals`, paged(queued))], readyTexts, actions, user);
}
const queueBoardApp = boardSheet(allRows, 24, [], ["VIS-000123", "Supervisor"], "por-aprobar");
const allBoardApp = boardSheet(allRows, 24, [], ["VIS-000130", "VIS-000121"]);
const unresolvedBoardApp = boardSheet(unresolvedRows, 2, [], ["VIS-000108", "Por resolver"], "por-resolver");
const voidedBoardApp = boardSheet(voidedRows, 1, [click("Filtros"), click("Estado de la respuesta", "tab"), clipped("Todos los estados"), click("Anulada", "option"), clipped("Filtros")], ["VIS-000119", "Anulada"]);
const exportVoidedApp = app(`${sheet}?vista=todas`, [get(`${form}/records/columns`, boardColumns), post(`${form}/records/search`, pagedOf(allRows, 24)),
  post(`${form}/records/facets`, boardFacets(24)), get(`${forms}/pending`, paged([{ id, name, pending: 3 }])), get(`${form}/approvals`, paged(queued))],
["Exportar respuestas a Excel", "Incluir las anuladas"], [click("Exportar a Excel"), click("Incluir las anuladas", "checkbox")], owner, '[role="dialog"]');

// La campana (Campana-21): por aprobar, un aviso que no salió y el aviso personal, sobre la lista de formularios.
const summary = (n, formName, prefix, status, extra = {}) => ({ id: board(n), name: formName, prefix, audience: "Both", status, questionCount: 6,
  updatedAtUtc: now, hasRecords: true, canLoad: true, appOnly: false, whatsAppConnected: true, ...extra });
const boardForms = [
  summary(1, name, "VIS", "Published", { id, activeVersionNumber: 4, recordCount: 24, pending: 3,
    lastRecord: { id: allRows[0].id, displayNumber: "VIS-000130", submittedAtUtc: at(15, "16:20") } }),
  summary(80, "Entrega de pedido", "ENT", "Published", { activeVersionNumber: 1, recordCount: 48, pending: 1,
    lastRecord: { id: board(81), displayNumber: "ENT-000048", submittedAtUtc: at(14, "10:05") } }),
  summary(82, "Control de vehículo", "VEH", "Published", { activeVersionNumber: 3, recordCount: 31,
    publication: { state: "Failed", versionNumber: 4 }, lastRecord: { id: board(83), displayNumber: "VEH-000031", submittedAtUtc: at(12, "18:05") } }),
  summary(84, "Pedido de materiales", "PED", "Published", { activeVersionNumber: 4, recordCount: 46, appOnly: true,
    lastRecord: { id: board(85), displayNumber: "PED-000046", submittedAtUtc: at(15, "12:32") } }),
  summary(86, "Reclamo", "REC", "Draft", { recordCount: 0, hasRecords: false }),
];
const bellItems = { unread: 3, items: [
  { id: "formApprovals:21", kind: "formApprovals", params: { count: "3", formName: name }, occurredAtUtc: at(15, "16:20"),
    link: `${sheet}?vista=por-aprobar`, read: false },
  { id: "ruleNoticeFailed:21", kind: "ruleNoticeFailed", params: { displayNumber: "VIS-000126" }, occurredAtUtc: at(13, "16:05"),
    link: `${sheet}/${allRows[4].id}/completa`, read: false },
  { id: "personalLoginMethod", kind: "personalLoginMethod", params: {}, occurredAtUtc: "2026-09-20T13:12:00Z", link: "/cuenta", read: false },
] };
const bellCalls = [get("/api/notifications", bellItems), get(forms, pagedOf(boardForms)), get(`${forms}/filter-counts`, { all: 5, deactivated: 0 }),
  get(`${forms}/pending`, paged([{ id, name, pending: 3 }, { id: board(80), name: "Entrega de pedido", pending: 1 }]))];
const bellApp = app("/org/formularios", bellCalls, ["3 respuestas por aprobar en Visita a cliente", "No se pudo mandar el aviso de VIS-000126"],
  [click("Avisos: 3")], owner, "body");
const phoneBellApp = app("/avisos", bellCalls, ["3 respuestas por aprobar en Visita a cliente", "No se pudo mandar el aviso de VIS-000126"]);

// Las reglas del tablero (FRM-Editor-Reglas): avisar al recibir, pedir aprobación con sus dos casillas, el PDF al aprobar, un
// aviso al Dueño desde 100.000 y otro al rechazar.
const boardQuestions = [{ fieldId: clientField, type: "ShortText", label: "Cliente" }, { fieldId: amountField, type: "Number", label: "Monto estimado" }, { fieldId: reasonField, type: "Choice", label: "Motivo",
    choices: [{ choiceId: newSale, label: "Venta nueva" }, { choiceId: followUp, label: "Seguimiento" }, { choiceId: complaint, label: "Reclamo" }] }];
const noticeAt = (templateId) => ({ templateId, variables: ["{number}"] });
const receivedRule = (notifyRole) => ({ event: "Received", conditions: [], actions: [
  { kind: "NotifySubmitter", text: "Recibimos {number}. Te avisamos cuando la aprueben.", template: noticeAt(noticeTemplate.id) },
  ...(notifyRole ? [{ kind: "NotifyRole", roleId: supervisor.id, text: "Llegó {number}: esperá tu aprobación.", template: noticeAt(noticeTemplate.id) }] : []),
  { kind: "RequestApproval", roleId: supervisor.id, submitterMayDecide: false, rejectReasonRequired: true }] });
const approvedRule = { event: "Approved", conditions: [], actions: [{ kind: "BuildPdf" },
  { kind: "NotifySubmitter", text: "Aprobaron {number}. Te mandamos el comprobante.", attachPdf: true, template: noticeAt(receiptTemplate.id) },
  { kind: "SendEmail", emailRecipient: { kind: "Address", address: "administracion@delta.ejemplo.com" }, text: "Se aprobó {number}.", attachPdf: true }] };
const bigSaleRule = (conditions) => ({ event: "Approved", conditions, actions: [{ kind: "NotifyRole", roleId: ownerRole.id,
  text: `Se aprobó {number}, de {${clientField}}, por {${amountField}}.`, template: noticeAt(noticeTemplate.id) }] });
const rejectedRule = { event: "Rejected", conditions: [], actions: [{ kind: "NotifySubmitter", text: "Rechazaron {number}: {reason}." }] };
const fromAmount = { fieldId: amountField, operator: "gte", values: ["100000"] };
function boardRules(rules, questionOptions = []) {
  return { name, revision: 7, hasPublishedVersion: true, questions: boardQuestions, rules, selectedOptions: { roles: [supervisor, ownerRole],
    members: [], templates: [noticeTemplate, receiptTemplate], questionOptions } };
}
function rulesBoardApp(rules, actions, readyTexts, extra = [], questionOptions = []) {
  return app(`${route}/reglas`, [get(form, definition), get(`${form}/rules`, boardRules(rules, questionOptions)), get(`${form}/rules/options/roles`, paged([supervisor, ownerRole])),
    get(`${form}/rules/options/templates`, paged([noticeTemplate, receiptTemplate])), ...extra], readyTexts, actions);
}
const approvalRulesApp = rulesBoardApp([receivedRule(true), approvedRule, bigSaleRule([fromAmount]), rejectedRule], ruleAction(1, "Editar"),
  ["Puede decidir quien cargó", "Exigir motivo al rechazar"]);
const phoneApprovalRulesApp = rulesBoardApp([receivedRule(false), approvedRule, bigSaleRule([fromAmount]), rejectedRule], ruleAction(1, "Editar"),
  ["Puede decidir quien cargó", "Exigir motivo al rechazar"]);
const retiredOptionApp = rulesBoardApp([receivedRule(false), approvedRule,
  bigSaleRule([fromAmount, { fieldId: reasonField, operator: "in", values: [warranty] }]), rejectedRule], ruleAction(3, "Editar"),
["«Garantía» ya no está disponible."], [], [{ fieldId: reasonField, id: warranty, label: "Garantía", available: false }]);
const unattachedEmail = { ...approvedRule, actions: approvedRule.actions.map((action) => action.kind === "SendEmail" ? { ...action, attachPdf: false } : action) };
const recordsRequired = api("PUT", `${form}/rules`, { code: "Forms.Rules.RecordsReadRequired",
  detail: "No se guardaron las reglas: un aviso que cita preguntas o adjunta el PDF pide también «Ver respuestas».", traceId: "galeria-21" }, 403);
// En el teléfono la regla se edita en su pantalla y «Reglas» vuelve a la lista sin perder lo editado.
const withoutRecords = (done = []) => rulesBoardApp([receivedRule(false), unattachedEmail, bigSaleRule([fromAmount]), rejectedRule],
  [...ruleAction(2, "Editar"), { ...click("Adjuntar el PDF", "checkbox"), nth: 1 }, ...done, click("Guardar reglas")], ["Ver respuestas"], [recordsRequired]);
const withoutRecordsApp = withoutRecords();
const phoneWithoutRecordsApp = withoutRecords([click("Reglas", "link")]);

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
  // El tablero se dibuja entero y la galería fotografía su primera pantalla: los dos se llevan a lo que muestra el estado.
  const focused = (board, state, fixture, boardText, appActions = []) => cases.push(galleryCase("reglas", board, state,
    { ...fixture, actions: [...fixture.actions, ...appActions] }, boardText ? { boardActions: [{ type: "scroll", selector: `text=${boardText}` }] } : {}));
  const toApproval = [scroll("Puede decidir quien cargó", "checkbox")];
  focused("FRM-Editor-Reglas", "Pedir aprobación", approvalRulesApp, "Puede decidir quien cargó", toApproval);
  focused("M-FRM-Reglas", "Pedir aprobación", phoneApprovalRulesApp, "Puede decidir quien cargó", toApproval);
  for (const board of ["FRM-Editor-Reglas", "M-FRM-Reglas"]) focused(board, "Una opción que ya no está", retiredOptionApp, "Esa opción ya no está: elegí otra.");
  focused("FRM-Editor-Reglas", "Sin «Ver respuestas»", withoutRecordsApp, undefined, [scroll()]);
  focused("M-FRM-Reglas", "Sin «Ver respuestas»", phoneWithoutRecordsApp);
  add("respuestas", "FRM-Respuestas-21", "Por aprobar", queueBoardApp);
  add("respuestas", "M-FRM-Respuestas-21", "Por aprobar", boardSheet(allRows, 24, [], ["VIS-000123", "Tomás Acosta"], "por-aprobar"));
  pair("respuestas", "FRM-Respuestas-21", "M-FRM-Respuestas-21", "Por resolver", unresolvedBoardApp);
  pair("respuestas", "FRM-Respuestas-21", "M-FRM-Respuestas-21", "Todas", allBoardApp);
  add("respuestas", "FRM-Respuestas-21", "Estado: Anulada", voidedBoardApp);
  cases.push(at320(cases.find((item) => item.board === "M-FRM-Respuestas-21" && item.state === "Todas")));
  add("correccion", "FRM-Respuesta-Anular", "Exportar con las anuladas", exportVoidedApp);
  add("campana", "Campana-21", "Con avisos", bellApp, "campana");
  add("campana", "M-Campana-21", "Con avisos", phoneBellApp);
  cases.push(at320(cases.find((item) => item.board === "M-Campana-21")));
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
