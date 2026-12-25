import { api, click, fill, galleryApp, scroll } from "../src/test/gallery.ts";
import { buildGallery as stage18 } from "./galeria-etapa-18.mjs";
import { buildGallery as stage22 } from "./galeria-etapa-22.mjs";
import { buildGallery as stage23 } from "./galeria-etapa-23.mjs";

function scene(cases, board, state) {
  const entry = cases.find((item) => item.board === board && item.state === state && item.viewport.width !== 320);
  if (!entry) throw new Error(`No se encontró ${board} · ${state} en la galería anterior.`);
  return entry.app;
}

const cases18 = stage18().cases;
const cases22 = stage22().cases;
const cases23 = stage23().cases;
const id = (number) => `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
const templateName = "Comprobante de transferencia";
const recognition = "Comprobante de una transferencia o de un pago con billetera: banco o billetera, cuentas de origen y de destino, titulares con CUIT, monto, fecha, hora y número de operación.";
const currencies = { catalogRef: id(2530), name: "Monedas", source: "Manual", valueType: "Text", fields: [],
  items: [{ code: "ARS", text: "Peso argentino" }, { code: "USD", text: "Dólar estadounidense" }] };
const readingFields = [
  { key: "originBank", label: "Banco o billetera de origen", validations: ["BankFromAccount"] },
  { key: "originAccount", label: "Cuenta de origen", validations: ["CbuCvu"] },
  { key: "originHolder", label: "Titular de origen" },
  { key: "originTaxId", label: "CUIT o CUIL de origen", validations: ["TaxId"] },
  { key: "destinationBank", label: "Banco o billetera de destino", validations: ["BankFromAccount"] },
  { key: "destinationAccount", label: "Cuenta de destino", validations: ["CbuCvu"] },
  { key: "destinationHolder", label: "Titular de destino" },
  { key: "destinationTaxId", label: "CUIT o CUIL de destino", validations: ["TaxId"] },
  { key: "amount", label: "Monto", type: "Number", required: true, validations: ["Amount"], decimals: 2, duplicate: true },
  { key: "currency", label: "Moneda", type: "Choice", catalogRef: currencies.catalogRef },
  { key: "date", label: "Fecha", type: "Date", required: true, validations: ["Date"], duplicate: true },
  { key: "time", label: "Hora" },
  { key: "operationNumber", label: "Número de operación", required: true, duplicate: true },
  { key: "concept", label: "Concepto", type: "LongText" },
];

function withReading(base) {
  const fields = readingFields.map((field, index) => ({ ...field, fieldId: id(2540 + index) }));
  const original = { fieldId: id(2554), label: "Comprobante", type: "Document", required: true, minFiles: 1, maxFiles: 1 };
  const questions = [...fields.map(({ fieldId, label, type = "ShortText", required = false, catalogRef, decimals }) => ({
    fieldId, label, type, required, options: [], ...(catalogRef ? { catalogRef } : {}), ...(decimals ? { decimals } : {}),
  })), original];
  return { ...base, name: templateName, description: "Registrá un cobro con el comprobante que te mandaron.",
    suggestedPrefix: "COB", questions, questionCount: questions.length, rules: [], pdfDesign: null, hasPdfDesign: false,
    catalogs: [currencies], catalogCount: 1,
    reading: {
      recognition, duplicateFieldIds: fields.filter(({ duplicate }) => duplicate).map(({ fieldId }) => fieldId),
      attachmentFieldId: original.fieldId, writtenByAi: false,
      fields: fields.map(({ fieldId, key, validations = [] }) => ({ fieldId, data: key,
        validations, lockedValidations: validations })),
    },
  };
}

export function templateApp({ platform = false, withoutCatalogs = false, actions = [], readyTexts = [] } = {}) {
  const app = platform ? scene(cases22, "Plat-FRM-Plantilla", "Plantilla")
    : scene(cases22, "FRM-Plantilla", withoutCatalogs ? "Sin permiso de catálogos" : "Con permiso");
  const responses = app.responses.map((response) => {
    if (platform && response.body?.draft) return { ...response, body: { ...response.body, draft: withReading(response.body.draft) } };
    if (!platform && response.body?.questions) return { ...response, body: withReading(response.body) };
    if (!platform && response.path.endsWith("/use-proposal")) return { ...response, body: { name: templateName, prefix: "COB" } };
    return response;
  });
  return { ...app, responses,
    readyTexts: [templateName, "Lectura de documentos", ...readyTexts],
    actions: [...(platform ? [] : [click("Preguntas", "tab")]), scroll("Lectura de documentos", "heading", "start"), ...actions],
  };
}

const recordName = "Cobro a cliente";
const displayNumber = "COB-000125";
const documentId = "00000000-0000-4000-8000-000000000257";
const reviewedBy = "Tomás Acosta";

export function linkedRecordApp(origin, view, activity = false) {
  const board = view === "mobile" ? "M-FRM-Respuesta-18" : view === "full" ? "FRM-Respuesta-Completa-18" : "FRM-Respuesta-18";
  const app = scene(cases18, board, "Respuesta");
  const source = app.responses.find(({ method, path, body }) =>
    method === "GET" && /\/records\/[\w-]+$/.test(path) && body?.displayNumber);
  if (!source) throw new Error("Falta la respuesta base de la E18.");
  const actor = origin === "team" ? reviewedBy : undefined;
  const fileName = origin === "team" ? "comprobante.jpg" : "captura.jpg";
  const atUtc = source.body.submittedAtUtc;
  const detail = { ...source.body, formName: recordName, displayNumber, channel: origin === "team" ? "web" : "whatsapp",
    respondent: { ...source.body.respondent, name: "Lucía Fernández" },
    enteredBy: actor ? { name: actor, atUtc } : null,
    sourceDocument: { id: documentId, fileName, reviewedBy: actor ?? null,
      ...(origin === "automatic" && { autoLoadedAtUtc: "2026-10-15T19:41:00Z" }) },
  };
  const responses = app.responses.map((response) => {
    if (response === source) return { ...response, body: detail };
    if (response.path.match(/\/records\/(columns|facets)$/) || response.path === source.path.split("/records/")[0])
      return { ...response, body: { ...response.body, name: recordName, prefix: "COB" } };
    if (response.path.endsWith("/records/search")) return { ...response, body: { ...response.body,
      items: response.body.items.map((row) => row.id === detail.id ? { ...row, displayNumber } : row) } };
    return response;
  });
  const activityLabel = actor ? "La pasó desde un documento" : origin === "sender" ? "La respondió" : "Se cargó automáticamente";
  const actions = activity
    ? [view === "quick" ? click("Actividad", "tab") : scroll("Actividad", "heading", "start")]
    : [scroll("Cómo empezó", "heading")];
  return { ...app, responses, actions, readyTexts: activity ? ["Al recibirla", activityLabel] : ["Cómo empezó", fileName] };
}

export function newFormMenuApp() {
  const app = scene(cases22, "FRM-Formularios-22", "Nuevo formulario: menú");
  const responses = app.responses.map((response) => {
    if (response.path !== "/api/me") return response;
    const user = response.body;
    return { ...response, body: { ...user, features: [...new Set([...user.features, "assistant"])],
      permissions: [...new Set([...user.permissions, "assistant.use"])],
      effectivePermissions: { ...user.effectivePermissions,
        organization: [...new Set([...user.effectivePermissions.organization, "assistant.use"])] },
    } };
  });
  return { ...app, responses, readyTexts: ["Desde una plantilla", "Armar con la IA"] };
}

export const missingFormsApp = () => scene(cases23, "FRM-Faltan", "Pendientes");

export function agentDocumentCaseApp(openTypes = false) {
  const app = scene(cases23, "WA-Asistente", "Casos");
  const name = "Recibir currículum";
  const agentId = id(2590);
  const sourceAgent = "/api/organization/whatsapp/assistant/agent";
  const detail = `${sourceAgent}s/${agentId}`;
  const responses = app.responses.map((response) => {
    if (response.path === sourceAgent + "/test") return { ...response, path: detail + "/test" };
    if (response.path !== sourceAgent) return response;
    return { ...response, path: detail, body: {
      ...response.body, id: agentId, name: "Delta", isPrimary: true, isActive: true,
      cases: response.body.cases.map((item, index) => index === 0 ? {
        ...item, name, when: "Manda su currículum", input: "Document",
        action: { kind: "ExactReply", text: "Gracias. Las búsquedas abiertas se publican en nuestra página." },
      } : item),
    } };
  });
  return galleryApp(app.userFixture, `/org/whatsapp/asistentes/${agentId}?tab=casos`, responses, {
    now: app.now,
    actions: [click(`Acciones de ${name}`), click("Editar caso", "menuitem"),
      ...(openTypes ? [click("Tipo de entrada Documento", "button", { role: "dialog", name: "Editar caso" })] : [])],
    readySelector: openTypes ? "[role=listbox]" : "[role=dialog]",
    readyTexts: openTypes ? ["Documento", "Audio"] : ["Editar caso", "Tipo de entrada"],
  });
}

export function sentDocumentChatApp() {
  const app = scene(cases23, "WA-Chats-Asistente", "Modo Asistente");
  const source = app.responses.find((response) => response.body?.messages);
  const photo = scene(cases18, "FRM-Respuesta-18", "Respuesta").responses.find((response) => response.contentType === "image/jpeg");
  if (!source || !photo?.base64Body) throw new Error("Faltan el hilo o el archivo de ejemplo.");

  const { conversation, messages } = source.body;
  const [outgoing, incoming] = messages.items;
  const fileId = id(2591);
  const actionId = id(2592);
  const submitted = { ...incoming, kind: "Media", mediaKind: "Image", text: "Te paso la transferencia de Ferretería Rosales",
    assistantActionId: actionId, documentAction: "Proposed",
    file: { id: fileId, name: "comprobante.jpg", state: "Stored", kind: "Image", mediaType: "image/jpeg", size: 412_000, hasThumbnail: true } };
  const offered = { ...outgoing, kind: "Form", assistantName: "Delta", assistantActionId: null,
    text: "Te preparé el formulario «Cobro a cliente» para que lo completes.",
    form: { sessionId: id(2593), formName: "Cobro a cliente", state: "Waiting", canReadValues: false,
      documentPrefill: { originalAttached: true, fieldCount: 2, fieldLabels: ["Monto", "Número de operación"] } } };
  const nameChat = (row) => ({ ...row, contactName: "Ferretería Rosales", lastMessagePreview: offered.text, assistantName: "Delta" });
  const responses = app.responses.flatMap((response) => {
    if (response === source) return [{ ...source, body: { ...source.body, conversation: nameChat(conversation),
      messages: { ...messages, items: [offered, submitted] } } }];
    if (response.path.includes("/actions/")) return [];
    if (!response.body?.conversations?.items) return [response];
    return [{ ...response, body: { ...response.body, conversations: { ...response.body.conversations,
      items: response.body.conversations.items.map((row) => row.id === conversation.id ? nameChat(row) : row) } } }];
  });
  for (const variant of ["thumbnail", "content"]) {
    responses.push({ ...api("GET", `${source.path}/files/${fileId}/${variant}`),
      contentType: photo.contentType, base64Body: photo.base64Body,
      headers: { "Content-Disposition": "inline; filename=comprobante.jpg" } });
  }
  responses.push(api("GET", `${source.path}/actions/${actionId}`, {
    kind: "OfferForm", used: [], assistantName: "Delta", createdAtUtc: offered.createdAtUtc,
    documentReason: { recognized: "Comprobante de transferencia", read: "Monto y número de operación" },
  }));
  return { ...app, responses, readyTexts: ["Cobro a cliente", "Con el documento", "Abrir formulario", "Por qué lo propuso"] };
}

export function chatSharedContactApp() {
  const app = scene(cases23, "WA-Chats-Asistente", "Modo Asistente");
  const responses = app.responses.map((response) => {
    if (!response.body?.messages) return response;
    const { conversation, messages } = response.body;
    const [outgoing, incoming] = messages.items;
    const at = (time) => `2026-10-17T${time}Z`;
    const delivery = "Te preparé el formulario «Entrega de pedido» para que lo completes.";
    const form = (position, time, note) => ({
      ...outgoing, id: id(2593 + position), createdAtUtc: at(time), kind: "Form", status: "Read",
      assistantName: "Delta", assistantActionId: null, text: note ? `${note} ${delivery}` : delivery,
      form: { sessionId: `00000000-0000-4000-8000-00000000029${position}`, formName: "Entrega de pedido",
        state: "Waiting", canReadValues: false },
    });
    const contact = {
      ...incoming, id: id(2597), createdAtUtc: at("11:06:00"), kind: "Media", mediaKind: "Other", text: null,
      sharedContact: { name: "Carlos Ibáñez", phone: "+5491155557788" },
    };
    const location = {
      ...incoming, id: id(2598), createdAtUtc: at("11:05:00"), kind: "Location", text: null,
      location: { latitude: -34.619, longitude: -58.412 },
    };
    const items = [
      form(3, "11:06:01", "Completé Recibió, Teléfono de quien recibe con lo que mandaste."),
      contact,
      form(2, "11:05:01", "Completé Dirección de entrega con lo que mandaste."),
      location,
      form(1, "11:02:00"),
    ];
    return { ...response, body: {
      ...response.body,
      conversation: { ...conversation, contactName: "Ferretería Rosales" },
      messages: { ...messages, items, totalCount: items.length },
    } };
  });
  return { ...app, responses, readyTexts: ["Carlos Ibáñez", "Ubicación", "Abrir formulario"] };
}

export function addTemplateAndRecordScenes(add, pair) {
  add("lectura", "Plat-FRM-Plantilla-Lectura", "Plantilla", templateApp({ platform: true }));
  add("lectura", "Plat-FRM-Plantilla-Lectura", "Con cambios", templateApp({ platform: true,
    actions: [fill("Cómo reconocerlo", `${recognition} Debe incluir la fecha.`)] }));
  add("lectura", "FRM-Plantilla-25", "Con permiso", templateApp());
  add("lectura", "FRM-Plantilla-25", "Sin permiso para usarla", templateApp({ withoutCatalogs: true }));
  add("lectura", "M-FRM-Plantilla-25", "Con permiso", templateApp());
  pair("documentos", "FRM-Respuesta-25", "La pasó alguien del equipo", linkedRecordApp("team", "quick"),
    linkedRecordApp("team", "mobile"), { narrow: true });
  pair("documentos", "FRM-Respuesta-25", "Cargada automáticamente", linkedRecordApp("automatic", "quick"),
    linkedRecordApp("automatic", "mobile"));
  pair("documentos", "FRM-Respuesta-25", "La pasó alguien del equipo: actividad", linkedRecordApp("team", "quick", true),
    linkedRecordApp("team", "mobile", true), { mobileState: "Actividad" });
  add("documentos", "FRM-Respuesta-25", "La confirmó quien la mandó", linkedRecordApp("sender", "quick"));
  add("documentos", "FRM-Respuesta-25", "La confirmó quien la mandó: actividad", linkedRecordApp("sender", "quick", true));
  add("documentos", "FRM-Respuesta-25", "Cargada automáticamente: actividad", linkedRecordApp("automatic", "quick", true));
  add("documentos", "FRM-Respuesta-25", "Pantalla completa", linkedRecordApp("team", "full"));
}
