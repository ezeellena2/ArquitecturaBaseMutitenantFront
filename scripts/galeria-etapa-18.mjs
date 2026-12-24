// E18: escenarios del arnés visual contra los tableros aprobados, con respuestas ficticias.
import { writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { at320, click, fill, galleryApp, galleryCase, press, scroll } from "../src/test/gallery.ts";
import { galleryPdf } from "../src/modules/assistant/test/galleryUploadFiles.ts";
import { visualOperator } from "../src/test/mocks/currentUsers.ts";
import { forms, visitDetail } from "./galeria-etapa-15.mjs";
import { boardStates as previousStates, meOwner, meReadOnly } from "./galeria-etapa-17.mjs";

const now = "2026-10-15T20:00:00Z";
const api = (method, path, body, status = 200, extra = {}) => ({ method, path, status, ...(body === undefined ? {} : { body }), ...extra });
const get = (path, body) => api("GET", path, body);
const problem = (method, path, status, code) => api(method, path, { status, code, title: "Problem", traceId: "galeria-e18" }, status);
const paged = (items, totalCount = items.length) => ({
  items, page: 1, pageSize: 10, totalCount, totalPages: Math.max(1, Math.ceil(totalCount / 10)), hasPrevious: false, hasNext: totalCount > 10,
});
const viewed = (name, overrides = {}) => ({ name, ...overrides });
const dialog = "[role=dialog]";
const tooltip = "[role=tooltip]";
const listbox = "[role=listbox]";
const menu = "[role=menu]";
const info = (label) => press("Más información sobre " + label);
const withRole = (name, role) => ({ type: "click", role, name, exact: false });
const shell = (me) => [
  get("/api/me", me),
  get("/api/organization/whatsapp/untaken", { customers: 0, internal: 0 }),
];
const formFilesOwner = {
  ...meOwner,
  moduleCapabilities: [{ key: "form-files", available: true }],
};
const visits = forms.visita;
const formsRoute = "/org/formularios";
const formRoute = formsRoute + "/" + visits.id;
const settingsRoute = formsRoute + "/configuracion";
const orgSettingsApi = "/api/organization/forms/settings";
const platformSettingsApi = "/api/platform/forms/settings";
const formsApi = "/api/organization/forms";
const formApi = formsApi + "/" + visits.id;
const recordsApi = formApi + "/records";
const initialSettings = { maxFileMiB: 10, platformMaxFileMiB: 25, version: 3 };
const settingLabel = "Tamaño máximo de un archivo";
const fileZone = "Fotos y documentos";
const settingsHeading = "Configuración de Formularios";
const settingsConflict = "Otra persona cambió la configuración de Formularios mientras la editabas.";
const photoLabel = "Fotos de la visita";
const documentLabel = "Remito firmado";
const formsEditorPhoto = "q-fotos";
const formsEditorDocument = "q-remito";

function formSettings(platform, phone) {
  const endpoint = platform ? platformSettingsApi : orgSettingsApi;
  const initial = platform ? { maxFileMiB: 25, version: 3 } : initialSettings;
  const changed = fill(settingLabel, platform ? "15" : "12");
  const save = click(platform ? "Revisar cambios" : "Guardar cambios");
  const confirm = platform ? [click("Guardar cambios")] : [];
  const base = (name, overrides) => viewed(name, {
    route: platform ? "/plataforma/formularios/configuracion" : settingsRoute,
    fixture: platform ? "visual-operator" : "visual-owner",
    me: platform ? visualOperator : formFilesOwner,
    responses: [get(endpoint, initial)],
    readyTexts: [settingsHeading, platform ? "Archivos de las respuestas" : "Límites"],
    ...overrides,
  });
  return [
    base("Sin cambios"),
    base(platform ? "La (i) del máximo" : "La (i) del tamaño", {
      actions: [info(settingLabel)], readySelector: tooltip, readyTexts: ["De 1 a 25 MB"],
    }),
    ...(!phone ? [base("Con cambios", { actions: [changed], readyTexts: [platform ? "Revisar cambios" : "Guardar cambios"] })] : []),
    base("Fuera de rango", { actions: [fill(settingLabel, "26"), save], readyTexts: ["Elegí un tamaño entre 1 y 25 MB."] }),
    ...(!platform && !phone ? [base("La plataforma bajó su máximo", {
      responses: [get(endpoint, { maxFileMiB: 18, platformMaxFileMiB: 15, version: 3 })],
      readyTexts: ["Hoy vale 15 MB"],
    })] : []),
    base("Otra persona cambió la configuración", {
      actions: [changed, save, ...confirm], responses: [get(endpoint, initial), problem("PUT", endpoint, 409, "General.ConcurrencyConflict")],
      readyTexts: [settingsConflict],
    }),
    ...(!platform ? [base("Solo lectura", { me: meReadOnly })] : []),
  ];
}

const question = (fieldId, type, label, extra = {}) => ({
  fieldId, type, label, help: null, required: false, maxLength: null, decimals: null, minSelections: null, maxSelections: null,
  catalogId: null, presentation: null, options: [], recipientFilters: null, ...extra,
});
const editorQuestions = [
  question("q-cliente", "ShortText", "Cliente", { required: true }),
  question("q-fecha", "Date", "Fecha de la visita", { required: true }),
  question("q-observaciones", "LongText", "Observaciones"),
  question(formsEditorPhoto, "Photo", photoLabel, { required: true, minFiles: 1, maxFiles: 3, photoSource: "CameraOrGallery" }),
  question(formsEditorDocument, "Document", documentLabel, { minFiles: 0, maxFiles: 2 }),
];
const definition = {
  ...visits.detail, questions: editorQuestions, titles: [], canManage: true, canPublish: true, hasConnectedNumber: true,
  maxFileMiB: initialSettings.maxFileMiB,
};
const editorApi = (extra = []) => [
  get(formApi, definition), get(orgSettingsApi, initialSettings),
  api("POST", recordsApi + "/facets", visits.facets(24)),
  get(formsApi + "/catalogs/filter-counts", { all: 0, active: 0 }), get(formsApi + "/catalogs", paged([])),
  ...extra,
];
const editQuestion = (label) => click("Editar " + label);
function editorStates(phone) {
  const editingPhotos = [editQuestion(photoLabel)];
  const base = (name, options) => viewed(name, {
    route: formRoute, responses: editorApi(), actions: editingPhotos, readyTexts: [photoLabel, "Cuántas fotos"], ...options,
  });
  return [
    base("Pregunta de foto"),
    base("De dónde sale la foto", {
      actions: [...editingPhotos, withRole("De dónde sale la foto", "button")],
      readySelector: phone ? dialog : listbox, readyTexts: ["Solo cámara"],
    }),
    base("La (i) de Cuántas fotos", {
      actions: [...editingPhotos, info("Cuántas fotos")], readySelector: tooltip, readyTexts: ["Cada foto, hasta 10 MB"],
    }),
    ...(!phone ? [
      base("Pregunta de documento", { actions: [editQuestion(documentLabel)], readyTexts: [documentLabel, "Cuántos documentos"] }),
      base("Sin almacenamiento", {
        me: { ...formFilesOwner, moduleCapabilities: [{ key: "form-files", available: false }] },
        actions: [editQuestion("Cliente"), withRole("Tipo de respuesta", "button"), { ...click("Foto", "option"), force: true }],
        readySelector: tooltip, readyTexts: ["Falta configurar dónde se guardan los archivos."],
      }),
    ] : []),
  ];
}

function publicationStates() {
  const states = [
    ["Más de 10 archivos", 400, "Forms.Draft.TooManyFiles"],
    ["Sin almacenamiento", 503, "Forms.Publication.FilesUnavailable"],
  ];
  return states.map(([name, status, code]) => viewed(name, {
    route: formRoute, responses: editorApi([problem("POST", formApi + "/publication-checks", status, code)]),
    actions: [click("Publicar en WhatsApp")], readySelector: dialog, readyTexts: [name],
  }));
}

function deactivationStates() {
  const previous = previousStates["FRM-Dar-De-Baja"]().find((entry) => entry.name === "Con envíos abiertos");
  return [viewed(previous.name, {
    route: previous.route, actions: previous.actions, readySelector: dialog, readyTexts: ["24, con sus fotos y documentos"],
    responses: previous.responses.map((response) => response.path === formApi + "/lifecycle"
      ? { ...response, body: { ...response.body, hasFiles: true } }
      : response),
  })];
}

const photoSample = { mimeType: "image/jpeg", base64: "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" };
const photoNames = ["frente-local.jpg", "gondola.jpg", "vidriera.jpg", "exhibidor.jpg", "deposito.jpg"];
const photoFiles = photoNames.map((name, index) => ({
  id: "foto-" + (index + 1), fieldId: formsEditorPhoto, name, kind: "Image",
  mediaType: "image/jpeg", size: index === 0 ? 1_400_000 : 980_000, hasThumbnail: true,
}));
const signedRecord = {
  id: "doc-remito", fieldId: formsEditorDocument, name: "remito-0810.pdf",
  kind: "Document", mediaType: "application/pdf", size: 1_200_000, hasThumbnail: false,
};
const record = visitDetail(126);
const recordApi = recordsApi + "/" + record.id;
const fileColumns = editorQuestions.filter((item) => item.type === "Photo" || item.type === "Document").map((item) => ({
  key: "field:" + item.fieldId, fieldId: item.fieldId, label: item.label, type: item.type, retired: false, sortable: false,
  decimals: null, catalogField: null,
}));
const recordColumns = { ...visits.columns, columns: [...visits.columns.columns, ...fileColumns] };
const filesValue = (files) => ({ kind: "files", files });
const fileValues = {
  [formsEditorPhoto]: filesValue(photoFiles.slice(0, 2)), [formsEditorDocument]: filesValue([signedRecord]),
};
const fileDetail = {
  ...record,
  questions: [...record.questions, ...fileColumns.map(({ fieldId, type, label }) => ({ fieldId, type, label, catalogFields: null }))],
  values: { ...record.values, ...fileValues },
};
const recordRows = visits.rows.slice(0, 10).map((row) => row.id === record.id ? { ...row, values: { ...row.values, ...fileValues } } : row);
const binaryFile = (path, file, payload) => api("GET", path, undefined, 200, {
  contentType: payload.mimeType, base64Body: payload.base64,
  headers: { "Content-Disposition": "inline; filename*=UTF-8''" + encodeURIComponent(file.name) },
});
const recordFileApi = (id, variant) => recordApi + "/files/" + id + "/" + variant;
const recordMediaFor = (count) => photoFiles.slice(0, count).flatMap((photo) => ["thumbnail", "content"].map((variant) =>
  binaryFile(recordFileApi(photo.id, variant), photo, photoSample)));
const previewDialog = "[role=dialog] img[src^='blob:']";
const tableRoute = formRoute + "/respuestas";
const detailsRoute = tableRoute + "?respuesta=" + record.id;
const fullRecordRoute = tableRoute + "/" + record.id + "/completa";
const sharedRecordRead = [
  get(formApi, definition), get(recordsApi + "/columns", recordColumns),
  get(recordApi, fileDetail),
  api("POST", recordApi + "/navigation", { previousId: null, nextId: null, position: 2, total: 24 }),
  ...recordMediaFor(2),
  binaryFile(recordFileApi(signedRecord.id, "content"), signedRecord, galleryPdf),
];
const recordSheet = [
  ...sharedRecordRead,
  api("POST", recordsApi + "/facets", visits.facets(24)),
  api("POST", recordsApi + "/search", paged(recordRows, visits.total)),
  api("POST", recordsApi + "/facet-options", paged(visits.serverOptions)),
];
const sortButton = click("Ordenar por: Recibida, más reciente primero");
const openExport = (phone) => phone ? [click("Acciones de Visita a cliente"), click("Exportar a Excel", "menuitem")] : [click("Exportar a Excel")];

function recordsStates(phone) {
  const base = (name, options) => viewed(name, { route: tableRoute, responses: recordSheet, ...options });
  return [
    base(phone ? "Respuestas" : "Planilla", { readyTexts: phone ? [record.displayNumber] : [record.displayNumber, "2 fotos", "1 documento"] }),
    base(phone ? "Ordenar por" : "Ordenar por abierto", { actions: [sortButton], readySelector: dialog, readyTexts: ["Columna"] }),
    ...(phone ? [base("Ordenar por: la columna", {
      actions: [sortButton, withRole("Columna", "button")],
      readySelector: listbox, readyTexts: ["Recibida"],
    })] : [base("Ver las fotos", {
      actions: [click("Ver las fotos")],
      readySelector: previewDialog, readyTexts: [photoNames[0]],
    })]),
    base("Filtros", { actions: [click(phone ? "Filtros de respuestas" : "Filtros")], readySelector: dialog, readyTexts: ["Todas las fechas"] }),
    base("Exportar", { actions: openExport(phone), readySelector: dialog, readyTexts: ["Exportar respuestas a Excel", "Archivo"] }),
    ...(phone ? [base("Exportar: su (i)", {
      actions: [...openExport(true), info("Archivo")], readySelector: tooltip, readyTexts: ["De las fotos y los documentos van la cantidad y los nombres"],
    })] : []),
  ];
}

function recordStates(view) {
  const quick = view === "quick";
  const phone = view === "phone";
  const base = (name, options) => viewed(name, {
    route: quick ? detailsRoute : fullRecordRoute,
    responses: quick ? recordSheet : sharedRecordRead,
    readySelector: quick ? dialog : "main",
    ...options,
  });
  const toFiles = scroll(fileZone, "heading");
  return [
    base("Respuesta", { actions: [toFiles], readyTexts: [record.displayNumber, fileZone, signedRecord.name] }),
    ...(quick ? [
      base("Actividad", { actions: [click("Actividad", "tab")], readyTexts: ["Al recibirla"] }),
      base("Ver una foto", {
        actions: [click("Ver «" + photoNames[0] + "»")], readySelector: previewDialog, readyTexts: [photoNames[0]],
      }),
    ] : []),
    ...(phone ? [base("La actividad", {
      actions: [scroll("Actividad", "heading", "start")], readyTexts: ["Al recibirla"],
    })] : []),
    ...(!phone && !quick ? [base("Descargar: menú", {
      actions: [press("Descargar")], readySelector: menu, readyTexts: [signedRecord.name],
    })] : []),
    base("Fotos y documentos plegada", {
      actions: [click("Plegar " + fileZone)], readyTexts: [fileZone],
    }),
  ];
}

const waApi = "/api/organization/whatsapp";
const customers = waApi + "/customers/conversations";
const internal = waApi + "/internal/conversations";
const team = { id: "team-ventas", name: "Ventas" };
const internalTeam = { id: "team-cargas", name: "Carga de pedidos" };
const at = "2026-10-15T19:30:00Z";
const earlier = "2026-10-15T19:28:00Z";
const openWindow = "2026-10-16T19:30:00Z";
const expiredWindow = "2026-10-15T16:30:00Z";
const chatChannel = { id: "number-delta", displayNumber: "+5493515550200", status: "Connected" };
const counts = { customers: 3, internal: 2, untaken: 0 };
const customerName = "Martina López";
const employeeName = "Tomás Acosta";
const customersPath = "/org/whatsapp/chats/c-martina";
const employeePath = "/org/whatsapp/chats/c-tomas?inbox=internal";
const customerApi = customers + "/c-martina";

const chatRow = (id, contactName, extra = {}) => ({
  id, inbox: "Customers", contactId: "contact-" + id, contactName, displayNumber: "+5491155556203", tags: ["Mayorista"],
  lastMessagePreview: "Mandó una foto", lastMessageAtUtc: at, unread: false, team, assignee: { id: "lucia", name: "Lucía Fernández" },
  linkedToAccount: false, windowOpenUntilUtc: openWindow, readOnly: false, accountId: null, version: 3, channel: chatChannel,
  assignedToMe: true, ...extra,
});
const employee = chatRow("c-tomas", employeeName, {
  inbox: "Internal", contactId: null, accountId: "tomas", displayNumber: "+5491155554521", tags: ["Delta S.A."],
  team: internalTeam, lastMessagePreview: "Respuesta · Visita a cliente",
});
const customer = chatRow("c-martina", customerName);
const anotherCustomer = [
  chatRow("c-federico", "Federico Díaz", { lastMessagePreview: "¿Siguen abiertos el sábado?", displayNumber: "+5491155552871" }),
  chatRow("c-carla", "Carla Ruiz", { lastMessagePreview: "Vos: Te esperamos.", displayNumber: "+5491155551146" }),
];
const message = (id, text, extra = {}) => ({
  id, kind: "Text", direction: "Inbound", author: null, text, mediaKind: null, status: "Received", failureReason: null, createdAtUtc: at, ...extra,
});
const fileMessage = (id, kind, file, extra = {}) => message(id, null, { kind: "Media", mediaKind: kind, file, ...extra });
const chatMocks = (row, messages, extra = []) => {
  const ownInbox = row.inbox === "Internal" ? internal : customers;
  const replies = row.inbox === "Internal" ? [row] : [row, ...anotherCustomer];
  return [
    ...extra,
    get(ownInbox, { conversations: paged(replies), counts }),
    get(ownInbox + "/" + row.id, { conversation: row, messages: paged([...messages].reverse()) }),
    get(ownInbox + "/" + row.id + "/forms", { available: true, culture: "es-AR", forms: paged([]) }),
    get(waApi + "/customers/inbox-teams", paged([team])),
    get(waApi + "/internal/inbox-teams", paged([internalTeam])),
  ];
};

const formValues = [
  { fieldId: "q-cliente", type: "ShortText", label: "Cliente", value: "Ferretería Rosales" },
  { fieldId: formsEditorPhoto, type: "Photo", label: photoLabel, value: null },
  { fieldId: formsEditorDocument, type: "Document", label: documentLabel, value: null },
];
const formAnswer = (state, extra = {}) => ({
  formName: "Visita a cliente", state, canReadValues: true, versionNumber: 4, ...extra,
});
const savedForm = (count) => formAnswer("Saved", {
  formId: visits.id, recordId: record.id, displayNumber: record.displayNumber, values: formValues,
  files: [...photoFiles.slice(0, count), signedRecord],
});
const formMocks = (form, extra = []) => chatMocks(employee, [
  message("rec-chat-before", "Ya terminé la visita en Ferretería Rosales.", { createdAtUtc: earlier }),
  message("rec-chat-answer", null, { kind: "Form", form }),
], extra);

function formChatStates() {
  const base = (name, form, options) => viewed(name, { route: employeePath, responses: formMocks(form), ...options });
  const receiving = formAnswer("Receiving", { fileCount: 3 });
  return [
    base("Bajando los archivos", receiving, { readyTexts: ["envió el formulario con 3 archivos"] }),
    base("Con fotos y un documento", savedForm(2), {
      responses: formMocks(savedForm(2), recordMediaFor(2)), readyTexts: [photoLabel, signedRecord.name],
    }),
    base("Muchas fotos", savedForm(5), {
      responses: formMocks(savedForm(5), recordMediaFor(5)), readyTexts: [photoLabel, "+1"],
    }),
    base("Reintentando", { ...receiving, retrying: true }, { readyTexts: ["Seguimos intentando bajar los archivos de WhatsApp."] }),
    base("No se pudo bajar un archivo", formAnswer("Rejected", {
      errorCode: "Forms.Record.FileDownloadFailed", errorFieldLabel: photoLabel,
    }), { readyTexts: ["No pudimos bajar «" + photoLabel + "» de WhatsApp.", "Mandar de nuevo"] }),
    base("Un archivo no es lo que dice", formAnswer("Rejected", {
      errorCode: "Forms.Record.FileRejected", errorFieldLabel: documentLabel,
    }), { readyTexts: ["El archivo de «" + documentLabel + "» no es un PDF, Excel, Word ni imagen válido.", "Mandar de nuevo"] }),
  ];
}

function viewerStates(phone) {
  const open = click("Ver la foto 1 de 2");
  const base = (name, options) => viewed(name, {
    route: employeePath, actions: [open], responses: formMocks(savedForm(2), recordMediaFor(2)),
    readySelector: previewDialog, readyTexts: [photoNames[0], "1 de 2"], ...options,
  });
  return [
    base("Foto 1 de 2"),
    ...(!phone ? [
      base("Foto 2 de 2", { actions: [open, click("Foto siguiente")], readyTexts: [photoNames[1], "2 de 2"] }),
      base("Cargando la foto", {
        hang: { path: recordFileApi(photoFiles[0].id, "content"), method: "GET" }, readySelector: dialog, readyTexts: ["1 de 2", photoNames[0]],
      }),
    ] : []),
    base("Sin permiso", {
      responses: formMocks(savedForm(2), [problem("GET", recordFileApi(photoFiles[0].id, "content"), 404, "Forms.Record.FileNotFound"), ...recordMediaFor(2)]),
      readySelector: "body:not(:has([role=dialog])) main", readyTexts: [photoLabel],
    }),
  ];
}

const storefront = { ...photoFiles[0], id: "frente-del-local", name: "frente-del-local.jpg", state: "Stored" };
const priceList = {
  id: "lista-precios", name: "lista-de-precios.pdf", kind: "Document", mediaType: "application/pdf", size: 1_200_000,
  state: "Stored", hasThumbnail: false,
};
const budget = { ...priceList, id: "presupuesto-octubre", name: "presupuesto-octubre.pdf", size: 2_400_000 };
const sound = { id: "audio-corto", name: null, kind: "Audio", mediaType: "audio/ogg", size: 240_000, state: "Stored", hasThumbnail: false };
const clip = { id: "video-local", name: null, kind: "Video", mediaType: "video/mp4", size: 2_300_000, state: "Stored", hasThumbnail: false };
const customerMessages = [
  message("chat-start", "Te mando lo que hablamos.", { createdAtUtc: earlier }),
  fileMessage("chat-image", "Image", storefront),
  fileMessage("chat-audio", "Audio", sound),
  fileMessage("chat-video", "Video", clip),
  fileMessage("chat-pdf", "Document", priceList),
];
const customerPhotoApi = customerApi + "/files/" + storefront.id;
const customerMedia = [
  binaryFile(customerPhotoApi + "/thumbnail", storefront, photoSample),
  binaryFile(customerPhotoApi + "/content", storefront, photoSample),
  binaryFile(customerApi + "/files/" + priceList.id + "/content", priceList, galleryPdf),
  binaryFile(customerApi + "/files/" + budget.id + "/content", budget, galleryPdf),
];
const fakeUpload = (file) => ({ type: "upload", label: "Adjuntar un archivo", exact: true, files: [file] });
const choosePdf = fakeUpload({ ...galleryPdf, name: budget.name, byteLength: budget.size });
const choosePhoto = (byteLength) => fakeUpload({ ...photoSample, name: storefront.name, byteLength });
const outbound = (status, extra = {}) => fileMessage("chat-outgoing", "Document", budget, {
  status, direction: "Outbound", author: "Lucía Fernández", ...extra,
});
function chatAttachmentStates(phone) {
  const base = (name, options) => viewed(name, {
    route: customersPath, responses: chatMocks(customer, customerMessages, customerMedia), ...options,
  });
  const withSent = (status, extra = {}) => chatMocks({ ...customer, lastMessagePreview: "Vos: Documento" },
    [...customerMessages, outbound(status, extra)], customerMedia);
  const dialogTitle = phone ? "Mandar un archivo" : "Mandar un archivo a Martina López";
  return [
    base("Lo que llega", { readyTexts: ["Audio", "Video", priceList.name] }),
    base("Antes de mandar", { actions: [choosePdf], readySelector: dialog, readyTexts: [dialogTitle, budget.name] }),
    ...(!phone ? [
      base("Una foto, con un texto", { actions: [choosePhoto(storefront.size), fill("Texto", "Así quedó el frente.")], readySelector: previewDialog, readyTexts: [storefront.name] }),
      base("Demasiado grande", { actions: [choosePhoto(5_800_000)], readySelector: previewDialog, readyTexts: ["Una foto puede pesar hasta 5 MB."] }),
    ] : []),
    base("Enviando", {
      actions: [choosePdf, click("Enviar", "button", { role: "dialog", name: dialogTitle })],
      hang: { path: customerApi + "/attachments", method: "POST" }, readySelector: dialog + " progress",
    }),
    ...(!phone ? [base("Enviado", { responses: withSent("Sent"), readyTexts: [budget.name, "Vos: Documento"] })] : []),
    base("Sin confirmar", { responses: withSent("Uncertain"), readyTexts: [budget.name, "Sin confirmar", "Marcar como revisado"] }),
    base("Sin confirmar: por qué", {
      responses: withSent("Uncertain"), actions: [info("Sin confirmar")], readySelector: tooltip,
      readyTexts: ["WhatsApp no confirmó el envío"],
    }),
    base("Revisado", {
      responses: withSent("Uncertain", { reviewedAtUtc: "2026-10-15T19:47:00Z", reviewedByName: "Lucía Fernández" }),
      readyTexts: [budget.name, "Lo revisó Lucía Fernández"],
    }),
    base("No se pudo", {
      responses: withSent("Failed", { failureReason: "El archivo supera el límite permitido por WhatsApp." }),
      readyTexts: ["No se pudo mandar", "El archivo supera el límite permitido por WhatsApp."],
    }),
    base("Fuera de las 24 horas", {
      responses: chatMocks({ ...customer, windowOpenUntilUtc: expiredWindow }, customerMessages, customerMedia),
      readyTexts: ["Pasaron 24 horas"],
    }),
    base("No pudimos bajar la foto", {
      responses: chatMocks(customer, [
        ...customerMessages,
        fileMessage("chat-photo-failure", "Image", { ...storefront, id: "foto-error", name: null, state: "Failed", hasThumbnail: false }),
      ], customerMedia),
      readyTexts: ["No pudimos bajar la foto"],
    }),
  ];
}

export const boardStates = {
  "FRM-Editor-18": ["editor", () => editorStates(false)],
  "M-FRM-Editor-18": ["editor", () => editorStates(true)],
  "FRM-Config-Org": ["configuracion", () => formSettings(false, false)],
  "M-FRM-Config-Org": ["configuracion", () => formSettings(false, true)],
  "FRM-Config-Plat": ["configuracion", () => formSettings(true, false)],
  "FRM-Publicar-18": ["publicacion", publicationStates],
  "FRM-Dar-De-Baja-18": ["dar-de-baja", deactivationStates],
  "FRM-Respuestas-18": ["planilla", () => recordsStates(false)],
  "M-FRM-Respuestas-18": ["planilla", () => recordsStates(true)],
  "FRM-Respuesta-18": ["respuesta", () => recordStates("quick")],
  "FRM-Respuesta-Completa-18": ["respuesta", () => recordStates("full")],
  "M-FRM-Respuesta-18": ["respuesta", () => recordStates("phone")],
  "WA-Chats-Respuesta-18": ["chat-respuesta", formChatStates],
  "M-WA-Conversacion-Respuesta-18": ["chat-respuesta", formChatStates],
  "WA-Chats-Visor": ["visor", () => viewerStates(false)],
  "M-WA-Chats-Visor": ["visor", () => viewerStates(true)],
  "WA-Chats-Adjuntos": ["chat-adjuntos", () => chatAttachmentStates(false)],
  "M-WA-Chats-Adjuntos": ["chat-adjuntos", () => chatAttachmentStates(true)],
};

export function buildGallery() {
  const cases = [];
  for (const [board, [group, makeStates]] of Object.entries(boardStates)) {
    const phone = board.startsWith("M-");
    for (const state of makeStates()) {
      const app = galleryApp(state.fixture ?? "visual-owner", state.route, [...shell(state.me ?? formFilesOwner), ...state.responses], {
        now, actions: state.actions, readySelector: state.readySelector, readyTexts: state.readyTexts,
      });
      if (state.hang) app.hang = state.hang;
      const entry = galleryCase(group, board, state.name, app);
      cases.push(entry);
      if (phone) cases.push(at320(entry));
    }
  }
  return {
    version: 1, stage: "18", issuer: "http://127.0.0.1:5192",
    evidence: "E18 · Fotos y documentos. Formularios y adjuntos en Chats contra los tableros aprobados. La sesión, la API y los archivos provienen de datos de prueba del arnés visual. El caso Sin permiso captura el cierre del visor cuando la API oculta la revocación como 404.",
    cases, pending: [],
  };
}

export const galleryFile = fileURLToPath(new URL("./capturas/etapa-18.json", import.meta.url));
export const galleryText = () => JSON.stringify(buildGallery(), null, 2) + "\n";
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) writeFileSync(galleryFile, galleryText(), "utf8");
