import { writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { api, at320, click, fill, galleryApp, galleryCase, galleryPending, scroll } from "../src/test/gallery.ts";
import { galleryConversation, galleryState } from "../src/modules/assistant/test/etapa8bVisualFixtures.ts";
import { galleryImage, galleryPdf } from "../src/modules/assistant/test/galleryUploadFiles.ts";
import { remitoOriginal } from "./galeria-etapa-25-original.mjs";
import { visualOperator } from "../src/test/mocks/currentUsers.ts";
import { meOwner, surveyDetail } from "./galeria-etapa-17.mjs";
import { addTemplateAndRecordScenes, agentDocumentCaseApp, chatSharedContactApp, missingFormsApp, newFormMenuApp, sentDocumentChatApp } from "./galeria-etapa-25-lectura.mjs";

const now = "2026-11-03T15:00:00Z";
const earlier = "2026-11-03T13:00:00Z";
const org = "/api/organization";
const forms = org + "/forms";
const documents = forms + "/documents";
const catalogs = forms + "/catalogs";
const assistant = org + "/assistant";
const formRoute = "/org/formularios";
const documentRoute = formRoute + "/documentos";
const catalogRoute = formRoute + "/catalogos";
const id = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const get = (path, body, query) => api("GET", path, body, 200, query);
const post = (path, body, status) => api("POST", path, body, status);
const page = (items) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
const emptyTopics = { pending: { topics: 0, questions: 0 } };
const navigation = [get(org + "/whatsapp/untaken", { customers: 0, internal: 0 }),
  get(org + "/whatsapp/unanswered-topics/filter-counts", emptyTopics), get(forms + "/missing/filter-counts", emptyTopics),
  post(documents + "/facets", { total: 0, states: [], forms: [], companies: [] })];

function withNavigation(entry) {
  const url = new URL(entry.app.path, "http://127.0.0.1");
  const route = url.searchParams.get("route") ?? url.pathname;
  if (!/^\/org(?:\/|$)/.test(route)) return entry;
  const responses = entry.app.responses;
  return { ...entry, app: { ...entry.app, responses: [...responses,
    ...navigation.filter((fallback) => !responses.some((response) => response.path === fallback.path && response.method === fallback.method))] } };
}

function meWithout(permissions) {
  const blocked = new Set(permissions);
  return { ...meOwner, features: [...new Set([...meOwner.features, "forms", "assistant"])],
    permissions: [...new Set([...meOwner.permissions, "assistant.use"])].filter((key) => !blocked.has(key)),
    effectivePermissions: { ...meOwner.effectivePermissions,
      organization: [...new Set([...meOwner.effectivePermissions.organization, "assistant.use"])].filter((key) => !blocked.has(key)) } };
}

function app(route, mocks, readyTexts, actions = [], { permissions = [], platform = false } = {}) {
  return galleryApp(platform ? "visual-operator" : "visual-owner", route,
    [get("/api/me", platform ? visualOperator : meWithout(permissions)), ...mocks],
    { now, readyTexts, actions });
}

const formId = id(251);
const documentId = id(252);
const formVersionId = id(253);
const formName = "Remito de entrega";
const formQuestions = [
  { fieldId: id(254), label: "Número de remito", type: "ShortText", required: true, options: [] },
  { fieldId: id(255), label: "Fecha de entrega", type: "Date", required: true, options: [] },
  { fieldId: id(256), label: "Proveedor", type: "ShortText", required: true, options: [] },
];
const doc = (i, fileName, state = "Proposed", extra = {}) => ({
  id: i, fileName, state, mediaType: fileName.endsWith(".pdf") ? galleryPdf.mimeType : galleryImage.mimeType,
  canReview: true, version: 5, receivedAtUtc: earlier, sender: { kind: "Contact", name: "Lucía Fernández" }, ...extra,
});
const proposed = doc(documentId, "remito-0412.jpg", "Proposed", { definitionId: formId, formName, mediaType: remitoOriginal.mimeType });
const unknown = doc(id(257), "captura.jpg", "Unclassified");
const expired = doc(id(258), "remito-0398.jpg", "Discarded", { discardReason: "Expired", reasonLimit: 90, definitionId: formId, formName });
const inbox = [
  doc(id(259), "comprobante-nacion.pdf", "Proposed", { formName: "Cobro a cliente" }), proposed, unknown, expired,
  doc(id(260), "ticket.jpg", "Unclassified"),
  doc(id(261), "remito-0377.jpg", "Confirmed", { definitionId: formId, formName }),
  doc(id(262), "transferencia.jpg", "AutoLoaded", { formName: "Cobro a cliente" }),
];
const candidate = { id: formId, name: formName, definitionId: formId };
const proposedFields = [
  { ...formQuestions[0], state: "Read", proposed: { text: "0001-00000412" }, problems: [] },
  { ...formQuestions[1], state: "Read", proposed: { date: "2026-11-03" }, problems: [] },
  { ...formQuestions[2], state: "Read", proposed: { text: "Corralón El Puente S.R.L." }, problems: [] },
];
const entry = { versionId: formVersionId, versionNumber: 2, name: formName, submitLabel: "Enviar",
  maxFileBytes: 2_000_000, questions: formQuestions, titles: [] };
const docResponse = (document, matched = false) => ({
  document, isReading: false, requiresEntry: false, candidateForms: [candidate],
  fields: matched ? proposedFields : [], ...(matched && { definitionId: formId, entry }),
});

function documentApp({ items = inbox, detail, actions = [], ready, waitForOriginal = false, blocked = false, extra = [], query = "" } = {}) {
  const item = blocked && detail ? { ...detail, canReview: false } : detail;
  const suffix = item ? "?documento=" + item.id : query;
  const original = item?.id === proposed.id ? remitoOriginal : item?.mediaType === galleryPdf.mimeType ? galleryPdf : galleryImage;
  const fixture = app(documentRoute + suffix, [
    post(documents + "/search", page(items)),
    post(documents + "/facets", { total: items.length, states: [], forms: [], companies: [] }),
    ...(item ? [get(documents + "/" + item.id, docResponse(item, item.state === "Proposed")), {
      ...get(documents + "/" + item.id + "/content"), contentType: original.mimeType, base64Body: original.base64,
    }] : []),
    ...extra,
  ], ready ?? (item ? [item.fileName] : items.length ? [items[0].fileName] : ["No hay documentos para mostrar."]), actions,
  { permissions: blocked ? ["forms.manage"] : [] });
  return waitForOriginal ? { ...fixture, readySelector: 'img[alt="remito-0412.jpg"]:not([hidden])' } : fixture;
}

const authoring = {
  name: formName, prefix: "REM", audience: "Employees", submitLabel: "Enviar", questions: formQuestions, titles: [],
  samples: proposedFields,
};
function buildFormApp({ status = 200, similarTemplate } = {}) {
  const endpoint = documents + "/" + unknown.id;
  const proposal = { proposalId: id(263), content: authoring, ...(similarTemplate && { similarTemplate }) };
  return app(documentRoute + "/" + unknown.id + "/armar", [
    get(endpoint, docResponse(unknown)),
    post(endpoint + "/form-proposal",
      status === 200 ? proposal : { code: "General.Unavailable", status },
      status),
  ], status === 200 ? (similarTemplate ? ["Se parece a una plantilla", similarTemplate.name] : [formName, "Número de remito"])
    : ["Reintentar"], [click("Armar formulario con la IA")]);
}

const reading = {
  recognition: "Remito de entrega de materiales, con número, fecha de entrega y proveedor.",
  fields: formQuestions.map(({ fieldId }, index) => ({ fieldId, data: ["operationNumber", "date", "originHolder"][index],
    validations: [], lockedValidations: [] })),
  duplicateFieldIds: [formQuestions[0].fieldId], attachmentFieldId: null, writtenByAi: false,
};
function readingApp(overrides = {}, actions = [], ready = ["Lectura de documentos", "Cómo reconocerlo"], permissions = []) {
  const form = { ...surveyDetail(), id: formId, name: formName, prefix: "REM",
    canManage: !permissions.length, canPublish: true, questions: formQuestions, titles: [], reading: { ...reading, ...overrides },
    deactivated: null, retirement: null, status: "Published", autoLoad: false };
  const endpoint = forms + "/" + formId;
  return app(formRoute + "/" + formId, [
    get(endpoint, form), get(endpoint + "/lifecycle", { openSends: 0, recordCount: 3 }), get(forms + "/settings", organizationSettings),
    get(catalogs, page([])), get(catalogs + "/filter-counts", { all: 0, active: 0 }),
    post(endpoint + "/records/facets", { total: 3, dimensions: [] }),
    get(endpoint + "/reading/stats", { confirmedRun: 9, precision: formQuestions.map(({ fieldId, label }) => ({
      fieldId, label, read: 9, confirmed: 8, corrected: 1,
    })) }),
    get(endpoint + "/reading/examples", page([{ documentId, fieldId: formQuestions[2].fieldId,
      proposed: { kind: "text", text: "Corralón El Puente" }, confirmed: { kind: "text", text: "Corralón El Puente S.R.L." },
      correctedBy: "Lucía Fernández", correctedAtUtc: earlier }])),
  ], ready, [click("Lectura"), scroll("Cómo reconocerlo"), ...actions], { permissions });
}

const catalogId = id(264);
const catalogName = "Proveedores de obra";
const catalogDescription = "Proveedores de materiales para las obras, con su CUIT.";
const catalogRows = ["Corralón El Puente S.R.L.", "Sanitarios del Sur S.A.", "Electricidad Norte"];
const proposedCatalog = { id: catalogId, name: catalogName, description: catalogDescription, source: "Manual", valueType: "Text",
  canManage: true, isActive: false, usable: false, optionsCount: 3, usedByCount: 0, isProposal: true,
  itemCounts: { total: 3, active: 3 }, modifiedAtUtc: earlier, version: 7, fields: [], filters: null,
  presentation: { title: ["text"], description: ["detail"] }, presentationIssues: { count: 0, examples: [] },
  proposal: { channel: "home", requestedAtUtc: earlier, requestedBy: "Lucía Fernández" } };
const catalogOptions = catalogRows.map((text, index) => ({ id: id(265 + index), text, code: "", detail: null, value: null,
  position: index + 1, isActive: true, textRepeated: false, fields: {} }));

function catalogListApp(query = "", items = [proposedCatalog]) {
  return app(catalogRoute + query, [get(catalogs, page(items)), get(catalogs + "/filter-counts", { all: items.length, active: 0 })],
    items.length ? [catalogName, "Por aprobar"] : ["Catálogos"]);
}

function catalogDetailApp(overrides = {}, actions = [], ready = ["Por aprobar", "El catálogo"], permissions = [], extra = []) {
  const endpoint = catalogs + "/" + catalogId;
  return app(catalogRoute + "/" + catalogId, [...extra,
    get(endpoint, { ...proposedCatalog, ...overrides }),
    get(endpoint + "/items", page(catalogOptions)),
    get(endpoint + "/used-by", page([])),
  ], ready, actions, { permissions });
}

const assistantForm = { kind: "form", content: { name: formName, prefix: "REM", submitLabel: "Enviar", questions: formQuestions } };
const assistantCatalog = { kind: "catalog", content: { name: catalogName, description: catalogDescription, hasImportSource: true,
  fields: [{ key: "rubro", name: "Rubro" }, { key: "zona", name: "Zona" }], rows: catalogRows.map((text) => ({ text })) } };
const assistantImport = { ...assistantCatalog, kind: "catalogImport", catalogId };
const assistantEmpty = {
  ...galleryConversation, conversation: { ...galleryConversation.conversation, title: "Formularios de la obra", createdAtUtc: earlier, lastActivityAtUtc: earlier },
  messages: { items: [], hasMore: false },
};
function assistantApp({ proposal, ask, reply, ready, preview, mobile = false, attachment, permissions, recording = false } = {}) {
  const historyPath = assistant + "/conversations";
  const title = assistantEmpty.conversation.title;
  const conversation = { ...assistantEmpty, messages: { items: proposal ? [
    { ...galleryConversation.messages.items[0], text: ask, createdAtUtc: earlier, ...(attachment && { attachments: [attachment] }) },
    { ...galleryConversation.messages.items[1], text: reply, createdAtUtc: earlier,
      proposal: { id: id(269), turnId: id(270), state: "new", ...proposal } },
  ] : [], hasMore: false } };
  const state = galleryState("business");
  if (recording) state.audioRecording = { mediaTypes: ["audio/webm"], maxBytes: 1_000_000 };
  const scene = app("/org/asistente", [
    get(assistant, state),
    get(historyPath, { items: proposal ? [conversation.conversation] : [], hasMore: false }, { saved: "false" }),
    get(historyPath, { items: [], hasMore: false }, { saved: "true" }),
    get(historyPath + "/gallery-chat", conversation),
  ], ready ?? (proposal ? [reply] : ["Asistente"]), proposal ? [
    ...(mobile ? [click("Conversaciones")] : []), click(title),
    ...(preview ? [click("Ver cómo queda")] : []),
  ] : [], { permissions });
  if (preview) return { ...scene, readySelector: '[role="dialog"]', readyTexts: [`Cómo queda · ${formName}`, "Enviar"] };
  if (!recording) return scene;
  return { ...scene, recordingElapsedMs: 12_000, readySelector: '[role="timer"]',
    readyTexts: ["Grabando · 0:12", "Descartar", "Detener"], actions: [...scene.actions, click("Grabar audio")] };
}
const spreadsheet = { id: id(271), fileName: "proveedores-de-obra.xlsx",
  mediaType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", byteLength: 3782, version: 1 };

const notice = { occurredAtUtc: earlier, link: documentRoute, read: false };
function bellApp(phone = false) {
  const notifications = get("/api/notifications", { unread: 2, items: [
    { ...notice, id: id(272), kind: "documentsToReview", params: { count: "6" } },
    { ...notice, id: id(273), kind: "documentsSuggestion", params: { count: "3" } },
  ] });
  const ready = ["6 documentos por revisar", "Llegaron 3 documentos parecidos"];
  if (phone) return app("/avisos", [notifications, ...navigation], ready);
  return app(documentRoute, [notifications,
    post(documents + "/facets", { total: 0, states: [], forms: [], companies: [] }),
    post(documents + "/search", page([])),
  ], ready, [click("Avisos: 2")]);
}

const platformSettings = { maxFileMiB: 25, version: 8, loadsPerSpreadsheet: 10, pdfPages: 10, rereadsPerPersonPerDay: 100,
  similarDocumentsToSuggest: 20, proposedExpiryDays: 3650, discardedRetentionDays: 3650 };
const organizationSettings = { maxFileMiB: 10, platformMaxFileMiB: 25, version: 8, loadsPerSpreadsheet: 3, platformLoadsPerSpreadsheet: 10,
  pdfPages: 10, platformPdfPages: 10, rereadsPerPersonPerDay: 5, platformRereadsPerPersonPerDay: 100, similarDocumentsToSuggest: 3,
  platformSimilarDocumentsToSuggest: 20, proposedExpiryDays: 90, platformProposedExpiryDays: 3650,
  discardedRetentionDays: 90, platformDiscardedRetentionDays: 3650 };
function settingsApp({ platform = false, actions = [], overrides = {}, permissions = [], extra = [], ready = [] } = {}) {
  const scope = platform ? "/api/platform" : org;
  return app((platform ? "/plataforma/formularios" : formRoute) + "/configuracion",
    [get(scope + "/forms/settings", { ...(platform ? platformSettings : organizationSettings), ...overrides }), ...extra],
    [platform ? "Lectura" : "Límites", "Formularios por planilla", ...ready],
    [...(platform ? [click("Lectura", "tab")] : []), scroll("Formularios por planilla", "textbox", "start"), ...actions], { platform, permissions });
}

export function buildGallery() {
  const cases = [];
  const pending = [];
  const add = (group, board, state, scene, options) => cases.push(galleryCase(group, board, state, scene, options));
  function pair(group, board, state, desktop, mobile = desktop, { mobileState = state, narrow = false, stateKey } = {}) {
    add(group, board, state, desktop, { stateKey });
    const phone = galleryCase(group, "M-" + board, mobileState, mobile);
    cases.push(phone);
    if (narrow) cases.push(at320(phone));
  }
  const documentGroup = "documentos";
  pair(documentGroup, "FRM-Documentos", "Documentos", documentApp(), undefined, { narrow: true });
  pair(documentGroup, "FRM-Documentos", "Un propuesto", documentApp({ detail: proposed, waitForOriginal: true }), undefined, { narrow: true });
  pair(documentGroup, "FRM-Documentos", "Un sin clasificar", documentApp({ detail: unknown }));
  pair(documentGroup, "FRM-Documentos", "Venció", documentApp({ detail: expired, ready: ["Venció", expired.fileName] }));
  pair(documentGroup, "FRM-Documentos", "Solo ver", documentApp({ detail: proposed, blocked: true }));
  pair(documentGroup, "FRM-Documentos", "Descartar", documentApp({ detail: unknown, actions: [click("Descartar")], ready: ["¿Descartar " + unknown.fileName + "?"] }));
  add(documentGroup, "FRM-Documentos", "Sin documentos", documentApp({ items: [] }));
  add(documentGroup, "FRM-Documentos", "Pasar al formulario", documentApp({ detail: proposed,
    actions: [click("Pasar al formulario")], ready: ["¿Pasarlo al formulario?"] }));
  const duplicate = documentApp({
    detail: proposed,
    extra: [post(documents + "/" + proposed.id + "/record", { code: "Forms.Document.Duplicate",
      record: { id: id(274), definitionId: formId, displayNumber: "REM-00412", submittedAtUtc: earlier } }, 409)],
    actions: [click("Pasar al formulario"), click("Pasar al formulario", "button", { role: "dialog", name: "¿Pasarlo al formulario?" })],
    ready: ["¿Pasarlo igual?", "REM-00412"],
  });
  pair(documentGroup, "FRM-Documentos", "Pasar un repetido", duplicate);

  for (const [index, state, fileName, unreadReason, label] of [
    [281, "Protegido", "comprobante-protegido.pdf", "Protected", "Protegido: tiene contraseña."],
    [282, "Sin leer por el tope del día", "comprobante.jpg", "DailyLimit", "Se llegó al tope de lecturas del día."],
    [283, "Relectura para mañana", "captura.jpg", "RereadLimit", "Se lee de nuevo mañana: se llegó al tope de relecturas del día."],
  ]) {
    const detail = doc(id(index), fileName, "Unclassified", { unreadReason });
    pair(documentGroup, "FRM-Documentos", state, documentApp({ items: [detail, ...inbox], detail, ready: [label] }));
  }
  const autoLoaded = doc(id(284), "transferencia.jpg", "AutoLoaded", { formName: "Cobro a cliente", record: {
    id: id(285), definitionId: formId, displayNumber: "COB-000125", submittedAtUtc: earlier,
  } });
  add(documentGroup, "FRM-Documentos", "Cargada automáticamente",
    documentApp({ items: [autoLoaded, ...inbox], detail: autoLoaded, ready: ["Abrir COB-000125"] }));

  pair("lectura", "FRM-Editor-Lectura", "Lectura de documentos", readingApp(), undefined, { narrow: true });
  pair("lectura", "FRM-Editor-Lectura", "Lo escribió la IA", readingApp({ writtenByAi: true }));
  add("lectura", "FRM-Editor-Lectura", "Ver los ejemplos", readingApp({}, [click("Ver los ejemplos")], ["Corralón El Puente S.R.L."]));
  pair("armar", "FRM-Armar-Con-IA", "La propuesta", buildFormApp(), undefined, { narrow: true });
  add("armar", "FRM-Armar-Con-IA", "Se parece a una plantilla", buildFormApp({
    similarTemplate: { id: id(275), name: formName, versionNumber: 2 },
  }));
  add("armar", "FRM-Armar-Con-IA", "No se pudo armar", buildFormApp({ status: 503 }));
  add("armar", "FRM-Armar-Con-IA", "Armando", { ...buildFormApp(),
    hang: { method: "POST", path: documents + "/" + unknown.id + "/form-proposal" },
    readySelector: "[data-slot=form-skeleton]", readyTexts: [],
  });

  add("asistente", "Asistente-Org-25", "Inicio vacío", assistantApp());
  const ask = "Armá un formulario para registrar remitos de entrega.";
  const reply = "Te propongo este formulario para registrar los remitos de entrega.";
  const assistantPair = (state, values, narrow = false) => pair("asistente", "Asistente-Org-25", state, assistantApp(values),
    assistantApp({ ...values, mobile: true }), { narrow });
  assistantPair("Pedido con un texto", { proposal: assistantForm, ask, reply }, true);
  const example = {
    proposal: { ...assistantForm, content: { ...assistantForm.content, reading: { ...reading, writtenByAi: true },
      samples: [
        { fieldId: formQuestions[0].fieldId, proposed: { kind: "text", text: "0001-00000412" } },
        { fieldId: formQuestions[1].fieldId, proposed: { kind: "date", date: "2026-11-03" } },
        { fieldId: formQuestions[2].fieldId, proposed: { kind: "text", text: "Corralón El Puente S.R.L." } },
      ] } },
    ask: "Armame un formulario a partir de este remito.",
    reply: "Te propongo un formulario para los remitos de entrega.",
    attachment: { id: id(272), fileName: "remito-0412.jpg", mediaType: "image/jpeg", byteLength: 3792, version: 1 },
    ready: ["Lee documentos", "Leído en el ejemplo", "0001-00000412", "Corralón El Puente S.R.L."],
  };
  pair("asistente", "Asistente-Org-25", "Pedido con la foto de un remito", assistantApp(example),
    assistantApp({ ...example, mobile: true }), { mobileState: "Armar desde un documento", narrow: true });
  assistantPair("Ver cómo queda", { proposal: assistantForm, ask, reply, preview: true, ready: [formName, "Número de remito"] }, true);
  assistantPair("Borrador creado", { proposal: { ...assistantForm, state: "applied", createdId: formId }, ask, reply });
  assistantPair("Grabando", { proposal: assistantForm, ask, reply, recording: true }, true);
  assistantPair("Ya no disponible: sin el permiso", { proposal: { ...assistantForm, state: "unavailable", unavailableReason: "permission" }, ask, reply, permissions: ["forms.manage"] });
  const excel = { attachment: spreadsheet, ask: "Armá un catálogo de proveedores con esta planilla.", reply: "Te propongo el catálogo Proveedores de obra." };
  assistantPair("Pedido con un Excel", { ...excel, proposal: assistantCatalog }, true);
  assistantPair("Importar en un catálogo que existe", { ...excel, proposal: assistantImport });
  assistantPair("Ya no disponible: el catálogo ya no está", { ...excel, proposal: { ...assistantImport, state: "unavailable", unavailableReason: "target" } });
  add("asistente", "Asistente-Org-25", "Catálogo creado", assistantApp({ ...excel, proposal: { ...assistantCatalog, state: "applied", createdId: catalogId } }));

  add("catalogos", "FRM-Catalogos-25", "Todos", catalogListApp());
  add("catalogos", "FRM-Catalogos-25", "Estado: Por aprobar", catalogListApp("?status=Proposed"));
  add("catalogos", "FRM-Catalogos-25", "Vacío", catalogListApp("", []));
  add("catalogos", "FRM-Catalogo-Propuesta-25", "Guardado", catalogDetailApp());
  add("catalogos", "FRM-Catalogo-Propuesta-25", "Pedido por WhatsApp",
    catalogDetailApp({ proposal: { ...proposedCatalog.proposal, channel: "whatsApp" } }, [], ["Por aprobar", "por WhatsApp"]));
  add("catalogos", "FRM-Catalogo-Propuesta-25", "Descartar la propuesta",
    catalogDetailApp({}, [click("Descartar propuesta")], ["¿Descartar la propuesta «" + catalogName + "»?"]));
  const catalogApi = catalogs + "/" + catalogId;
  const approval = catalogApi + "/approval";
  const approved = { ...proposedCatalog, version: 8, isActive: true, usable: true, isProposal: false, proposal: null };
  add("catalogos", "FRM-Catalogo-Propuesta-25", "Aprobando", {
    ...catalogDetailApp({}, [click("Aprobar y activar")], []),
    hang: { method: "POST", path: approval }, readySelector: "main button[aria-busy=true]",
  });
  add("catalogos", "FRM-Catalogo-Propuesta-25", "Con un Excel: importar", {
    ...catalogDetailApp({}, [click("Opciones", "tab"), click("Importar")], ["Importar opciones a «" + catalogName + "»"]),
    readySelector: "[role=dialog]",
  });
  add("catalogos", "FRM-Catalogo-Propuesta-25", "Aprobado", catalogDetailApp({}, [click("Aprobar y activar")],
    ["Aprobamos " + catalogName + ". Ya se puede usar en los formularios."], [],
    [{ ...get(catalogApi, approved), afterResponse: { method: "POST", path: approval } }, post(approval, { version: 8 })]));
  add("catalogos", "FRM-Catalogo-Propuesta-25", "Sin permiso para aprobar",
    catalogDetailApp({ canManage: false }, [], ["Por aprobar", "El catálogo"], ["formcatalogs.manage"]));

  pair("campana", "Campana-25", "Con avisos", bellApp(), bellApp(true), { stateKey: "campana", narrow: true });
  pair("configuracion", "FRM-Config-Org", "E25: Documentos recibidos", settingsApp(), undefined, { narrow: true });
  pair("configuracion", "FRM-Config-Org", "E25: por encima del máximo", settingsApp({
    overrides: { platformLoadsPerSpreadsheet: 5 }, actions: [fill("Formularios por planilla", "8"), click("Guardar cambios")],
    ready: ["Elegí un valor entre 1 y 5."],
  }));
  add("configuracion", "FRM-Config-Org", "E25: la plataforma bajó su máximo", settingsApp({
    overrides: { loadsPerSpreadsheet: 8, platformLoadsPerSpreadsheet: 5 }, ready: ["Hoy vale 5, el máximo que puso Plataforma."],
  }));
  add("configuracion", "FRM-Config-Plat", "E25: Documentos recibidos", settingsApp({ platform: true }));

  addTemplateAndRecordScenes(add, pair);
  add("armar", "FRM-Formularios-25", "Nuevo formulario: menú", newFormMenuApp());
  add("armar", "FRM-Faltan-25", "Pendientes", missingFormsApp());

  add("asistente", "WA-Asistente-Casos-25", "Un caso con un documento", agentDocumentCaseApp());
  add("asistente", "WA-Asistente-Casos-25", "Tipo de entrada: menú", agentDocumentCaseApp(true));
  pair("documentos", "WA-Chats-Documento", "Seguro", sentDocumentChatApp(), undefined, { narrow: true });
  add("documentos", "WA-Chats-Documento", "La ubicación y un contacto", chatSharedContactApp());

  for (const [board, state, reason] of [
    ["M-WA-Flow-Prellenado", "El comprobante, adjunto", "Pantalla nativa de Meta, reservada al recorrido de WhatsApp."],
    ["M-WA-Armar-Con-IA", "Un catálogo", "Pantalla de chat nativa, reservada al recorrido de WhatsApp."],
  ]) pending.push(galleryPending("pendientes", board, state, reason));

  return { version: 1, stage: "25", issuer: "http://127.0.0.1:5193", cases: cases.map(withNavigation), pending,
    evidence: "E25 · Fixtures para cotejar las vistas del corte con el lienzo, sin acreditar backend, WhatsApp nativo ni estados pendientes." };
}

export const galleryFile = fileURLToPath(new URL("./capturas/etapa-25.json", import.meta.url));
export const galleryText = () => JSON.stringify(buildGallery(), null, 2) + "\n";
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) writeFileSync(galleryFile, galleryText(), "utf8");
