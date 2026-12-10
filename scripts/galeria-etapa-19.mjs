// E19: comprobaciones visuales de los tableros aprobados. Las formas de respuestas salen de los ejemplos de B10.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { api, at320, click, fill, galleryApp, galleryCase, press, scroll } from "../src/test/gallery.ts";
import { meOwner } from "./galeria-etapa-17.mjs";

const now = "2026-12-02T15:15:00Z";
const contract = (file) => JSON.parse(readFileSync(
  new URL("../../ArquitecturaBaseMutitenant/docs/contracts/examples/" + file + ".json", import.meta.url), "utf8",
)).examples;
const formExamples = contract("forms");
const chatExamples = contract("whatsapp-form-logic");
const sample = (name, examples = formExamples) => {
  const hit = examples.find((example) => example.name === name);
  if (!hit) throw new Error("Falta el ejemplo de contrato «" + name + "».");
  return structuredClone(hit.body);
};
const get = (path, body) => api("GET", path, body);
const post = (path, body, status = 200) => api("POST", path, body, status);
const paged = (items) => ({ items, totalCount: items.length, page: 1, pageSize: 10, totalPages: 1, hasPrevious: false, hasNext: false });
const route = "/org/formularios/";
const root = "/api/organization/forms";
const forms = sample("Leer la definición con condiciones, cálculos y bloque");
const id = forms.id;
const formPath = route + id;
const formApi = root + "/" + id;
const records = formApi + "/records";
const sheetPath = formPath + "/respuestas";
const detail = sample("Respuesta con monto, bloque e ítem sin valores");
const recordPath = records + "/" + detail.id;
const recordNumber = "PED-000045";
const quickPath = sheetPath + "?respuesta=" + detail.id;
const fullPath = sheetPath + "/" + detail.id + "/completa";
const check = sample("Comprobar condiciones y una pregunta que pasa al bloque");
const customers = "/api/organization/whatsapp/customers";
const wa = "/api/organization/whatsapp";
const noValue = "Sin respuesta";
const optional = { help: null, required: false, maxLength: null, decimals: null, minSelections: null, maxSelections: null,
  catalogId: null, presentation: null, options: [], recipientFilters: null };
const emptyFacets = { total: 1, dimensions: [] };
const dialog = "[role=dialog]";
const picker = (label) => ({ ...click(label), exact: false });
const choose = (label, option) => [picker(label), click(option, "option")];

const [gate, amount, block, quantity, product, subtotal, total] = forms.questions.map((question) => question.fieldId);
const remarks = "00000000-0000-4000-8000-000000000310";
const catalogId = "00000000-0000-4000-8000-000000000311";
const priceId = "00000000-0000-4000-8000-000000000312";
const productNames = ["Caño de 1/2 pulgada", "Codo", "Unión"];
const names = {
  [gate]: "¿Se concretó la venta?", [amount]: "Monto", [block]: "Productos", [quantity]: "Cantidad", [product]: "Producto",
  [subtotal]: "Importe", [total]: "Total", [remarks]: "Observaciones",
};
const name = (fieldId) => names[fieldId];
const money = (value) => ({ kind: "money", amount: value, currency: "ARS" });
const condition = { fieldId: gate, operator: "in", values: ["true"] };
const subtotalFormula = {
  tokens: [{ kind: "question", fieldId: quantity }, { kind: "op", op: "*" },
    { kind: "catalogField", fieldId: product, catalogFieldId: priceId }], currency: "ARS", decimals: 2,
};
const catalog = { id: catalogId, name: "Materiales del pedido", source: "Manual", valueType: "Text", isActive: true, version: 1,
  fields: [{ id: priceId, key: "precio", name: "Precio", type: "DecimalNumber", role: "Data", isActive: true }],
  presentation: { title: ["text"], description: [] } };
const questionChanges = {
  [gate]: { type: "YesNo", options: [] }, [amount]: { type: "Number", decimals: 2, visibleIf: [condition] },
  [block]: { rows: { minRows: 1, maxRows: 3 } }, [product]: { type: "Choice", catalogId },
  [quantity]: { decimals: 0 }, [subtotal]: { calculation: subtotalFormula },
};
const questions = [
  ...forms.questions.map((question) => ({ ...question, label: name(question.fieldId), ...questionChanges[question.fieldId] })),
  { ...optional, fieldId: remarks, type: "ShortText", label: name(remarks) },
];
const baseForm = { ...forms, hasRecords: true, audience: "Customers", submitLabel: "Enviar pedido", questions };
const withQuestion = (id, changes) => questions.map((question) => (question.fieldId === id ? { ...question, ...changes } : question));

const amounts = [20, 60, 30];
const itemCount = 3;
function recordItem(label, position) {
  const choiceId = "00000000-0000-4000-8000-000000000321".slice(0, -1) + (position + 1);
  return { position, values: {
    [quantity]: { kind: "number", number: String([2, 3, 1][position]) },
    [product]: { kind: "choices", choices: [
      { id: choiceId, label, code: null, detail: null, value: null, catalogName: catalog.name,
        fields: [{ key: "precio", label: "Precio", type: "DecimalNumber", value: String([10, 20, 30][position]) }] },
    ] },
    [subtotal]: money(amounts[position]),
  } };
}
const productFacets = { total: 2, dimensions: [
  { key: "field:" + product, hasMore: false,
    options: productNames.map((label, index) => ({ value: recordItem(label, index).values[product].choices[0].id, label, count: 1, retired: false })) },
] };
const recordValues = {
  [gate]: { kind: "bool", bool: false }, [amount]: { kind: "hidden" },
  [block]: { kind: "rows", count: itemCount, rows: productNames.map(recordItem) }, [total]: money(110),
};
const details = { ...detail, displayNumber: recordNumber, values: recordValues,
  submittedAtUtc: "2026-12-02T15:00:00Z", questions: detail.questions.map((question) => {
    const current = questions.find(({ fieldId }) => fieldId === question.fieldId);
    return { ...question, label: current.label, type: current.type, decimals: current.decimals,
      ...(current.calculation ? { calculation: current.calculation } : {}) };
  }) };
const columns = sample("Columnas con preguntas dentro del bloque");
function columnOf(column) {
  const current = questions.find(({ fieldId }) => fieldId === column.fieldId);
  return { ...column, ...(current ? { label: current.label, type: current.type, decimals: current.decimals } : {}),
    ...(column.questions ? { questions: column.questions.map(columnOf) } : {}) };
}
columns.columns = columns.columns.filter(({ retired }) => !retired).map(columnOf);
const firstRow = { ...sample("Planilla con dos condiciones en el mismo ítem y una pregunta oculta").items[0],
  displayNumber: recordNumber, submittedAtUtc: details.submittedAtUtc,
  values: { ...recordValues, [block]: { kind: "rows", count: itemCount } } };
const beforeId = "00000000-0000-4000-8000-000000000331";
const beforeRow = { ...firstRow, id: beforeId, displayNumber: "PED-000044", versionNumber: 1,
  values: { [gate]: { kind: "bool", bool: true } } };
const dashboard = sample("Tablero con monto por moneda");
dashboard.numbers = dashboard.numbers.map((number) => ({ ...number, sum: "110", average: "110", min: "110", max: "110",
  buckets: [{ start: "2026-12-02", total: "110" }, { start: "2026-12-03", total: "0" }] }));
const emptyDashboard = { ...dashboard, total: 0, buckets: [], numbers: [], choices: [], respondents: [], respondentsOthers: null };
const shell = [get("/api/me", meOwner), get(wa + "/untaken", { customers: 0, internal: 0 })];
function editorResponses(form = baseForm, extra = []) {
  return [
    get(formApi, form), get(root + "/settings", { maxFileMiB: 10, platformMaxFileMiB: 25, version: 1 }),
    get(root + "/catalogs", paged([catalog])), get(root + "/catalogs/filter-counts", { all: 1, active: 1 }),
    get(root + "/catalogs/" + catalogId, catalog), get(root + "/catalogs/" + catalogId + "/items",
      paged(productNames.map((text, index) => ({ id: recordItem(text, index).values[product].choices[0].id, text, isActive: true })))),
    post(records + "/facets", emptyFacets), ...extra,
  ];
}
function recordResponses(selected = details, rows = [firstRow, beforeRow], extra = []) {
  return [
    post(records + "/facets", productFacets), ...editorResponses(baseForm, extra),
    get(records + "/columns", columns),
    get(recordPath, selected),
    get(records + "/" + beforeId, { ...details, id: beforeId, displayNumber: beforeRow.displayNumber, versionNumber: 1, values: beforeRow.values,
      questions: details.questions.filter((question) => question.fieldId === gate) }),
    post(recordPath + "/navigation", { previousId: null, nextId: beforeId, position: 1, total: rows.length }),
    post(records + "/" + beforeId + "/navigation", { previousId: details.id, nextId: null, position: 2, total: rows.length }),
    post(records + "/search", paged(rows)), post(records + "/facet-options", paged([])),
  ];
}
const groupLabel = "Así lo ve quien lo recibe";
const formEdit = (fieldId) => click("Editar " + name(fieldId));
const caseData = (name, path, responses, options = {}) => ({ name, path, responses, ...options });
function editCondition(state, options = {}) {
  const fieldId = options.fieldId ?? amount;
  return caseData(state, formPath, editorResponses(options.form), {
    actions: [formEdit(fieldId), ...(options.actions ?? [])], readyTexts: options.readyTexts ?? ["Mostrar si", "Agregar condición"],
    ...options.readySelector ? { readySelector: options.readySelector } : {},
  });
}
function editRows(state, options = {}) {
  return caseData(state, formPath, editorResponses(options.form), {
    actions: options.actions ?? [], readyTexts: options.readyTexts ?? ["Preguntas de cada ítem", "Productos"], ...options,
  });
}
function editFormula(state, options = {}) {
  return caseData(state, formPath, editorResponses(options.form), {
    actions: [formEdit(options.fieldId ?? total), ...(options.actions ?? [])],
    readyTexts: options.readyTexts ?? ["Fórmula", "Es un monto"],
  });
}
const publication = (state, response, readyTexts) =>
  caseData(state, formPath, editorResponses(baseForm, [post(formApi + "/publication-checks", response)]),
    { actions: [click("Publicar en WhatsApp")], readySelector: dialog, readyTexts });
const openSort = click("Ordenar por: Recibida, más reciente primero");
const openFilters = (phone) => click(phone ? "Filtros de respuestas" : "Filtros");
const quantityFilter = (phone) => [openFilters(phone), click(name(quantity), "tab")];
function planilla(state, options = {}) {
  return caseData(state, sheetPath, recordResponses(), { readyTexts: [recordNumber, "3 ítems"], ...options });
}
function readRecord(state, phone, { selected = details, path = phone ? fullPath : quickPath, readyTexts = [recordNumber, "Productos"], actions = [] } = {}) {
  return caseData(state, path, recordResponses(selected), { readySelector: path === quickPath ? dialog : "main", readyTexts, actions });
}
const exportPath = records + "/export";
const exportCases = (state, actions = [], readyTexts = ["Exportar respuestas a Excel", "Filas"], fail = false) =>
  caseData(state, sheetPath, recordResponses(details, [firstRow], fail ? [
    post(exportPath, sample("Excel que superaría el tope de filas por ítem"), 409),
  ] : []), { actions: [click("Exportar a Excel"), ...actions], readyTexts, readySelector: dialog });
const withoutAnswers = { ...details, values: { ...details.values, [total]: null } };
function exportOption(label, option) {
  return choose(label, option);
}
function dashboardCase(state, options = {}) {
  const { board = dashboard, ...config } = options;
  return caseData(state, sheetPath + "/tablero",
    recordResponses(details, [firstRow], [get(formApi + "/dashboard-settings", { hiddenCards: [], countBy: {} }),
      post(records + "/dashboard", board)]),
    { readyTexts: ["Tablero", "Respuestas"], ...config });
}

const chat = sample("Tarjeta de organización con bloque, ítem vacío y monto", chatExamples);
const mainChat = { ...chat.conversation, lastForm: { formName: baseForm.name, state: "Saved" },
  contactName: "Martina López", windowOpenUntilUtc: "2026-12-03T14:00:00Z" };
const flowAnswer = { ...chat.messages.items[0], createdAtUtc: details.submittedAtUtc, form: {
  ...chat.messages.items[0].form, formName: baseForm.name, displayNumber: recordNumber, formId: id, recordId: details.id,
  values: [
    { fieldId: block, label: name(block), type: "Rows", value: productNames.map((item, i) => item + " · " + [2, 3, 1][i]) },
    { fieldId: total, label: name(total), type: "Calculation", value: "$ 110,00" },
  ],
} };
function chatCase(state, skipped) {
  const chatApi = customers + "/conversations/" + mainChat.id;
  const additional = skipped ? [{ fieldId: gate, label: name(gate), type: "YesNo", value: false }] : [];
  return caseData(state, "/org/whatsapp/chats/" + mainChat.id, [
    get(customers + "/conversations", { conversations: paged([mainChat]), counts: { customers: 1, internal: 0, untaken: 0 } }),
    get(chatApi, { conversation: mainChat, messages: paged([{ ...flowAnswer, form: { ...flowAnswer.form, values: [...additional, ...flowAnswer.form.values] } }]) }),
    get(chatApi + "/forms", { available: true, culture: "es-AR", forms: paged([]) }),
    get(customers + "/inbox-teams", paged([])), get(wa + "/internal/inbox-teams", paged([])),
  ], { readyTexts: [baseForm.name, productNames[0], "Total"] });
}
const unsupported = sample("Condición que no admite WhatsApp");
const minOver = sample("Mínimo fuera del límite de WhatsApp");
const maxOver = sample("Aviso de máximo de ítems de WhatsApp");
const noQuestions = sample("Bloque vacío");
const componentLimit = { ...unsupported, issues: [{
  ...unsupported.issues[0], fieldId: null, fieldLabel: null, code: "WhatsApp.Flow.TooManyComponents", limit: 50, length: 51, reason: null,
}] };
const broken = { ...baseForm, questions: withQuestion(amount, { visibleIf: [{ ...condition, fieldId: "de-la-version-anterior" }] }) };
const numberCondition = { ...baseForm, questions: withQuestion(remarks,
  { visibleIf: [{ fieldId: amount, operator: "gte", values: ["500"] }] }) };

export const boardStates = {
  "FRM-Editor-Condiciones": ["condiciones", [
    editCondition("Sí o no"),
    editCondition("Elegir la pregunta", { actions: [picker("Pregunta")], readyTexts: [name(gate)] }),
    editCondition("Elegir la condición", { actions: [picker("Condición")], readyTexts: ["está respondida"] }),
    editCondition("Número y fecha", { fieldId: remarks, form: numberCondition, readyTexts: ["WhatsApp no muestra una condición con números."] }),
    editCondition("Una referencia rota", { form: broken, readyTexts: ["La pregunta se quitó"] }),
    editCondition("Sin preguntas que sirvan", { fieldId: gate }),
  ]],
  "M-FRM-Editor-Condiciones": ["condiciones", [
    editCondition("Mostrar si"),
    editCondition("Elegir la pregunta", { actions: [picker("Pregunta")], readyTexts: [name(gate)] }),
    editCondition("Una condición con números", { fieldId: remarks, form: numberCondition, readyTexts: ["WhatsApp no muestra una condición con números."] }),
  ]],
  "FRM-Editor-Lineas": ["bloque", [
    editRows("El bloque"), editRows("Agregar bloque apagado", { readyTexts: ["Agregar bloque", "Preguntas de cada ítem"] }),
    editRows("Con mínimo 0", { form: { ...baseForm, questions: withQuestion(block, { rows: { minRows: 0, maxRows: 3 } }) },
      actions: [formEdit(block)], readyTexts: ["Mínimo", "Máximo"] }),
    editRows("Un catálogo del bloque", { actions: [formEdit(product)], readyTexts: ["Se carga varias veces", catalog.name] }),
    editRows("Se carga varias veces", { actions: [formEdit(quantity)], readyTexts: ["Se carga varias veces", name(quantity)] }),
    editRows("Quitar el bloque", { actions: [click("Quitar Productos")], readyTexts: ["¿Quitar el bloque?"] }),
  ]],
  "M-FRM-Editor-Lineas": ["bloque", [
    editRows("El bloque"), editRows("Agregar bloque apagado"), editRows("Editar el bloque", { actions: [formEdit(block)], readyTexts: ["Mínimo", "Máximo"] }),
    editRows("Así lo ve: el bloque al final", { form: { ...baseForm, questions: questions.filter(({ fieldId }) => fieldId !== remarks) },
      actions: [click(groupLabel), click("Continuar")], readyTexts: ["Productos · ítem 1"] }),
    editRows("Quitar el bloque", { actions: [click("Quitar Productos")], readyTexts: ["¿Quitar el bloque?"] }),
  ]],
  "FRM-Editor-Calculo": ["calculo", [
    editFormula("La fórmula"),
    editFormula("Agregar un dato", { form: { ...baseForm, questions: withQuestion(total, { calculation: { tokens: [], decimals: 0 } }) },
      actions: [picker("Agregar dato")], readyTexts: ["Un número", "Suma del bloque"] }),
    editFormula("La suma de una pregunta del bloque", { readyTexts: ["Suma de Productos · Importe"] }),
    editFormula("Elegir la moneda", { actions: [picker("Moneda")], readyTexts: ["Peso argentino"] }),
    editFormula("Un cálculo en el bloque", { fieldId: subtotal, readyTexts: ["Fórmula", "Producto · Precio"] }),
    editFormula("Fórmula incompleta", { form: { ...baseForm, questions: withQuestion(total,
      { calculation: { tokens: [{ kind: "number", value: "3" }, { kind: "op", op: "+" }], decimals: 0 } }) },
      readyTexts: ["Falta un dato después"] }),
    editFormula("Un dato que ya no está", { form: { ...baseForm, questions: withQuestion(total,
      { calculation: { tokens: [{ kind: "rowSum", fieldId: "borrado" }], decimals: 0 } }) }, readyTexts: ["Dato quitado"] }),
  ]],
  "M-FRM-Editor-Calculo": ["calculo", [
    editFormula("La fórmula"), editFormula("La suma de una pregunta del bloque", { readyTexts: ["Suma de Productos · Importe"] }),
    editFormula("Elegir la moneda", { actions: [picker("Moneda")], readyTexts: ["Peso argentino"] }),
    editFormula("Un cálculo en el bloque", { fieldId: subtotal, readyTexts: ["Fórmula", "Producto · Precio"] }),
  ]],
  "FRM-Publicar-19": ["publicacion", [
    publication("Una condición que WhatsApp no puede mostrar", unsupported, ["Problemas"]),
    publication("Dos que WhatsApp no puede mostrar", { ...unsupported, issues: [...unsupported.issues,
      { ...unsupported.issues[0], fieldId: amount, reason: "file" }] }, ["Problemas"]),
    publication("Pasan al bloque", check, ["Pasan al bloque"]),
    publication("Un bloque sin preguntas", noQuestions, ["Problemas"]),
    publication("Más de 50 componentes", componentLimit, ["Problemas"]),
    publication("Un máximo de más de 10", maxOver, ["Avisos"]),
    publication("Un mínimo de más de 10", minOver, ["Problemas"]),
  ]],
  "FRM-Respuestas-19": ["planilla", [
    planilla("Planilla", { readyTexts: [recordNumber, "3 ítems", "No se mostró"] }),
    planilla("Filtros", { actions: [click("Filtros")], readySelector: dialog, readyTexts: ["Todas las fechas"] }),
    planilla("Con filtros", { actions: [...quantityFilter(false), fill("Desde", "2"), press("Cantidad", "tab", "Escape")],
      readyTexts: ["Cantidad: desde 2 (en algún ítem de Productos)"] }),
    planilla("Ordenar por abierto", { actions: [openSort], readySelector: dialog, readyTexts: ["Columna"] }),
    planilla("Ordenado por Total", { actions: [openSort, ...choose("Columna", "Total"), click("Aplicar")], readyTexts: [recordNumber] }),
  ]],
  "M-FRM-Respuestas-19": ["planilla", [
    planilla("Respuestas"),
    planilla("Filtros", { actions: [click("Filtros de respuestas")], readySelector: dialog, readyTexts: ["Todas las fechas"] }),
    planilla("Filtros: una pregunta del bloque", { actions: quantityFilter(true), readySelector: dialog, readyTexts: ["Desde", "En algún ítem de Productos"] }),
    planilla("Ordenar por", { actions: [openSort], readySelector: dialog, readyTexts: ["Columna"] }),
    planilla("Ordenar por: columna", { actions: [openSort, picker("Columna")], readyTexts: ["Recibida"] }),
  ]],
  "FRM-Respuesta-19": ["detalle", [
    readRecord("Respuesta", false), readRecord("Un cálculo sin respuesta", false, { selected: withoutAnswers, readyTexts: [noValue] }),
    readRecord("De antes del bloque", false, { path: sheetPath + "?respuesta=" + beforeId, readyTexts: [beforeRow.displayNumber] }),
    readRecord("La fórmula del total", false, { actions: [press("Más información sobre Fórmula", "button", "Enter", itemCount)], readyTexts: ["Suma de Productos · Importe"] }),
    readRecord("Actividad", false, { actions: [click("Actividad", "tab")], readyTexts: ["Actividad"] }),
    readRecord("Pantalla completa", false, { path: fullPath }),
    readRecord("Pantalla completa: un cálculo sin respuesta", false, { path: fullPath, selected: withoutAnswers, readyTexts: [noValue] }),
  ]],
  "M-FRM-Respuesta-19": ["detalle", [
    readRecord("Respuesta", true), readRecord("Un cálculo sin respuesta", true, { selected: withoutAnswers, readyTexts: [noValue] }),
    readRecord("La fórmula del total", true, { actions: [press("Más información sobre Fórmula", "button", "Enter", itemCount)], readyTexts: ["Suma de Productos · Importe"] }),
    readRecord("Actividad", true, { actions: [scroll("Actividad", "heading", "start")], readyTexts: ["Actividad"] }),
  ]],
  "FRM-Respuestas-Exportar-19": ["exportacion", [
    exportCases("Exportar"), exportCases("Una por respuesta", exportOption("Filas", "Una por respuesta")),
    exportCases("Filas abierta", [picker("Filas")], ["Una por ítem de Productos", "Una por respuesta"]),
    exportCases("Columnas abierta", [picker("Columnas")], ["Todas las preguntas"]),
    exportCases("Más de 100.000 filas", [click("Exportar a Excel", "button", { role: "dialog", name: "Exportar respuestas a Excel" })],
      ["El Excel tendría más de 100.000 filas"], true),
  ]],
  "FRM-Tablero-19": ["tablero", [
    dashboardCase("Por día"), dashboardCase("Sin respuestas", { board: emptyDashboard, readyTexts: ["Todavía no hay respuestas"] }),
  ]],
  "M-FRM-Tablero-19": ["tablero", [
    dashboardCase("Por día"), dashboardCase("Sin respuestas", { board: emptyDashboard, readyTexts: ["Todavía no hay respuestas"] }),
  ]],
  "WA-Chats-Respuesta-19": ["chat", [chatCase("Con ítems y el total", false), chatCase("Una pregunta que no se mostró", true)]],
  "M-WA-Conversacion-Respuesta-19": ["chat", [chatCase("Con ítems y el total", false), chatCase("Una pregunta que no se mostró", true)]],
};

export function buildGallery() {
  const cases = [];
  for (const [board, [group, states]] of Object.entries(boardStates)) {
    for (const view of states) {
      const scenario = galleryCase(group, board, view.name,
        galleryApp("visual-owner", view.path, [...shell, ...view.responses], { now, actions: view.actions,
          readyTexts: view.readyTexts, readySelector: view.readySelector }));
      cases.push(scenario);
      if ((board === "M-FRM-Respuesta-19" && view.name === "Respuesta")
        || (board === "M-WA-Conversacion-Respuesta-19" && view.name === "Con ítems y el total")) cases.push(at320(scenario));
    }
  }
  return { version: 1, stage: "19", issuer: "http://127.0.0.1:5192",
    evidence: "E19 · Formulario, bloque y cálculos contra los tableros aprobados. Los datos ficticios usan la forma del contrato grabado en B10. La app real con base aislada y webhook se prueba aparte.",
    cases, pending: [],
  };
}

export const galleryFile = fileURLToPath(new URL("./capturas/etapa-19.json", import.meta.url));
export const galleryText = () => JSON.stringify(buildGallery(), null, 2) + "\n";
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) writeFileSync(galleryFile, galleryText(), "utf8");
