// E19: comprobaciones visuales de los tableros aprobados. Las formas de respuestas salen de los ejemplos de B10.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { api, at320, click, fill, galleryApp, galleryCase, press, scroll } from "../src/test/gallery.ts";
import { referenceDataFixture } from "../src/test/mocks/handlers.ts";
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
const listbox = "[role=listbox]";
const tooltip = "[role=tooltip]";
const picker = (label) => ({ ...click(label), exact: false });
const focusReason = (label) => press(label, "button", "Shift");
/** «Agregar bloque», del ⋮ «Más para agregar» de «Preguntas». */
const addBlock = [press("Más para agregar"), click("Agregar bloque", "menuitem")];
/** La misma opción apagada: Enter abre su motivo. */
const addBlockReason = [press("Más para agregar"), press("Agregar bloque", "menuitem")];
const scrollBoard = (selector) => [{ type: "scroll", selector }];
const defaultReference = referenceDataFixture();
const currencyReference = get("/api/reference-data", { ...defaultReference, currencies: [...defaultReference.currencies, {
  code: "USD", numericCode: "840", minorUnits: 2, symbol: "$", displaySymbol: "US$", name: "Dólar estadounidense",
  namePlural: "Dólares estadounidenses", isEnabled: true, sortOrder: 2,
}] });

const [gate, amount, block, quantity, product, subtotal, total] = forms.questions.map((question) => question.fieldId);
const remarks = "00000000-0000-4000-8000-000000000310";
const catalogId = "00000000-0000-4000-8000-000000000311";
const priceId = "00000000-0000-4000-8000-000000000312";
const client = "00000000-0000-4000-8000-000000000313";
const motive = "00000000-0000-4000-8000-000000000314";
const delivery = "00000000-0000-4000-8000-000000000315";
const deliveryTitle = "00000000-0000-4000-8000-000000000316";
const motiveOptions = ["Venta nueva", "Seguimiento", "Reclamo"].map((label, index) => ({
  choiceId: "00000000-0000-4000-8000-00000000031" + (index + 7), label,
}));
const productNames = ["Caño de 1/2 pulgada", "Codo", "Unión"];
const names = {
  [gate]: "¿Se concretó la venta?", [amount]: "Monto", [block]: "Productos", [quantity]: "Cantidad", [product]: "Producto",
  [subtotal]: "Importe", [total]: "Total", [remarks]: "Observaciones", [client]: "Cliente", [motive]: "Motivo", [delivery]: "Fecha de entrega",
};
const name = (fieldId) => names[fieldId];
const pickGate = click("Pregunta " + name(gate));
const money = (value) => ({ kind: "money", amount: value, currency: "ARS" });
const condition = { fieldId: gate, operator: "in", values: ["true"] };
const subtotalFormula = {
  tokens: [{ kind: "question", fieldId: quantity }, { kind: "op", op: "*" },
    { kind: "catalogField", fieldId: product, catalogFieldId: priceId }], currency: "ARS", decimals: 2,
};
const catalog = { id: catalogId, name: "Materiales del pedido", source: "Manual", valueType: "Text", isActive: true, version: 1,
  usable: true, canManage: true, itemCounts: { total: productNames.length, active: productNames.length },
  fields: [{ id: priceId, key: "precio", name: "Precio", type: "DecimalNumber", role: "Data", isActive: true,
    required: false, unique: false, valuesCount: productNames.length, inUse: true }],
  presentation: { title: ["text"], description: [] } };
const questionChanges = {
  [gate]: { type: "YesNo", options: [] }, [amount]: { type: "Number", decimals: 2, visibleIf: [condition] },
  [block]: { required: true, rows: { minRows: 1, maxRows: 3 } }, [product]: { type: "Choice", catalogId },
  [quantity]: { decimals: 0 }, [subtotal]: { calculation: subtotalFormula },
};
const questions = [
  ...forms.questions.map((question) => ({ ...question, label: name(question.fieldId), ...questionChanges[question.fieldId] })),
  { ...optional, fieldId: remarks, type: "LongText", label: name(remarks) },
];
const baseForm = { ...forms, hasRecords: true, audience: "Customers", submitLabel: "Enviar pedido", questions };
const withQuestion = (id, changes, source = questions) =>
  source.map((question) => (question.fieldId === id ? { ...question, ...changes } : question));
const basicQuestions = [
  { ...optional, fieldId: client, type: "ShortText", label: name(client), required: true },
  questions.find(({ fieldId }) => fieldId === gate),
  { ...optional, fieldId: motive, type: "Choice", label: name(motive), options: motiveOptions },
  questions.find(({ fieldId }) => fieldId === amount),
  { ...optional, fieldId: delivery, type: "Date", label: name(delivery) },
];
const conditionalForm = { ...baseForm, audience: "Employees", submitLabel: "Enviar",
  questions: [...basicQuestions, ...questions.filter(({ fieldId }) => fieldId !== gate && fieldId !== amount)] };
const conditionForm = (id, visibleIf) => ({ ...conditionalForm, questions: withQuestion(id, { visibleIf }, conditionalForm.questions) });
const sortableTotal = [click("Columna Recibida"), click("Total", "option")];
const sortedByTotal = { readySelector: '[data-slot="sort-by"]', readyTexts: [recordNumber, "Ordenar por: Total, de mayor a menor"] };

const amounts = [20, 60, 30];
const itemCount = 3;
function recordItem(label, position) {
  const choiceId = "00000000-0000-4000-8000-000000000321".slice(0, -1) + (position + 1);
  return { position, values: {
    [quantity]: { kind: "number", number: String([2, 3, 1][position]) },
    [product]: { kind: "choices", choices: [
      { id: choiceId, label, code: null, detail: null, value: null, catalogName: catalog.name,
        fields: [{ key: "precio", name: "Precio", type: "DecimalNumber", value: String([10, 20, 30][position]) }] },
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
  respondent: { ...detail.respondent, kind: "Member", name: "Tomás Acosta" },
  sentBy: { name: "Lucía Fernández", atUtc: "2026-12-02T14:04:00Z" },
  submittedAtUtc: "2026-12-02T15:00:00Z", questions: detail.questions.map((question) => {
    const current = questions.find(({ fieldId }) => fieldId === question.fieldId);
    return { ...question, label: current.label, type: current.type, decimals: current.decimals,
      ...(current.calculation ? { calculation: current.calculation } : {}),
      ...(current.fieldId === product ? { catalogFields: [{ id: priceId, key: "precio", name: "Precio", role: "Data" }] } : {}),
    };
  }) };
const columns = sample("Columnas con preguntas dentro del bloque");
function columnOf(column) {
  const current = questions.find(({ fieldId }) => fieldId === column.fieldId);
  return { ...column, ...(current ? { label: current.label, type: current.type, decimals: current.decimals } : {}),
    ...(column.questions ? { questions: column.questions.map(columnOf) } : {}) };
}
columns.columns = columns.columns.filter(({ retired }) => !retired).map(columnOf);
const firstRow = { ...sample("Planilla con dos condiciones en el mismo ítem y una pregunta oculta").items[0],
  displayNumber: recordNumber, submittedAtUtc: details.submittedAtUtc, respondent: details.respondent,
  values: { ...recordValues, [block]: { kind: "rows", count: itemCount } } };
const beforeId = "00000000-0000-4000-8000-000000000331";
const beforeRow = { ...firstRow, id: beforeId, displayNumber: "PED-000044", versionNumber: 1,
  values: { [gate]: { kind: "bool", bool: true } } };
const dashboard = sample("Tablero con monto por moneda");
dashboard.numbers = dashboard.numbers.map((number) => ({ ...number, sum: "110", average: "110", min: "110", max: "110",
  buckets: [{ start: "2026-12-02", total: "110" }, { start: "2026-12-03", total: "0" }] }));
dashboard.choices = dashboard.choices.map((choice) => ({ ...choice, label: name(gate), type: "YesNo", options: choice.options.map((row) => ({
  ...row, label: "false", sums: { [total]: "110" },
})) }));
const emptyDashboard = { ...dashboard, total: 0, buckets: [], numbers: [], choices: [], respondents: [], respondentsOthers: null };
// El menú consulta los conteos de Documentos (E25). Se toma la ruta del contrato y se responde sin pendientes.
const documentFacets = contract("forms-document-browse").find(({ name }) => name === "Conteos de la bandeja");
if (!documentFacets) throw new Error("Falta el ejemplo de contrato «Conteos de la bandeja».");
const shell = [get("/api/me", meOwner), get(wa + "/untaken", { customers: 0, internal: 0 }),
  api(documentFacets.method, documentFacets.path, { total: 0, states: [], forms: [], companies: [] }, documentFacets.status)];
function editorResponses(form = baseForm, extra = []) {
  return [
    get(formApi, form), get(root + "/settings", { maxFileMiB: 10, platformMaxFileMiB: 25, version: 1 }),
    get(root + "/catalogs", paged([catalog])), get(root + "/catalogs/filter-counts", { all: 1, active: 1 }),
    get(root + "/catalogs/" + catalogId, catalog), get(root + "/catalogs/" + catalogId + "/items",
      paged(productNames.map((text, index) => ({ id: recordItem(text, index).values[product].choices[0].id,
        position: index + 1, text, code: null, detail: null, value: null, isActive: true, textRepeated: false,
        fields: { [priceId]: String([10, 20, 30][index]) },
      })))),
    post(records + "/facets", emptyFacets), ...extra, post(formApi + "/publication-checks", check),
  ];
}
const workflow = { ...sample("Actividad con PDF en duda y aviso pendiente (organización)"), activity: [] };
function recordResponses(selected = details, rows = [firstRow, beforeRow], extra = []) {
  return [
    get(recordPath + "/workflow", workflow), get(records + "/" + beforeId + "/workflow", workflow),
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
  return caseData(state, formPath, editorResponses(options.form ?? conditionalForm), {
    ...options, actions: [formEdit(fieldId), ...(options.actions ?? [])], readyTexts: options.readyTexts ?? ["Mostrar si", "Agregar condición"],
  });
}
function editRows(state, options = {}) {
  const { form, responses, ...view } = options;
  return caseData(state, formPath, editorResponses(form, responses), {
    actions: view.actions ?? [], readyTexts: view.readyTexts ?? ["Preguntas de cada ítem", "Productos"], ...view,
  });
}
function editFormula(state, options = {}) {
  const { form, responses, fieldId = total, ...view } = options;
  return caseData(state, formPath, editorResponses(form, responses), {
    ...view, actions: [formEdit(fieldId), ...(view.actions ?? [])], readyTexts: view.readyTexts ?? ["Fórmula", "Es un monto"],
  });
}
const publication = (state, response, readyTexts, draft = conditionalForm) =>
  caseData(state, formPath, editorResponses({ ...draft, activeVersion: { ...draft.activeVersion, number: 3 },
    publication: { ...draft.publication, versionNumber: 3 } }, [post(formApi + "/publication-checks", { ...response, nextVersionNumber: 4 })]),
    { actions: [click("Publicar en WhatsApp")], readySelector: dialog, readyTexts });
const openSort = click("Ordenar por: Recibida, más reciente primero");
const openFilters = (phone) => click(phone ? "Filtros de respuestas" : "Filtros");
const openProductFilter = [openFilters(false), click(name(product), "tab"), click("Producto Todas")];
function planilla(state, options = {}) {
  return caseData(state, sheetPath, recordResponses(), { readyTexts: [recordNumber, "3 ítems"], ...options });
}
function readRecord(state, phone, { selected = details, path = phone ? fullPath : quickPath, readyTexts = [recordNumber, "Productos"], actions = [] } = {}) {
  return caseData(state, path, recordResponses(selected), { readySelector: path === quickPath ? dialog : "main", readyTexts, actions });
}
const exportPath = records + "/export";
const openExportRows = click("Filas Una por ítem de " + name(block));
const filteredExport = [...openProductFilter, click(productNames[0], "option"),
  click(name(quantity), "tab"), fill("Desde", "10"), press("Cantidad", "tab", "Escape")];
const exportChips = [
  `Producto: ${productNames[0]} (en algún ítem de Productos)`, "Cantidad: desde 10 (en algún ítem de Productos)",
];
const secondExportRow = { ...firstRow, id: beforeId, displayNumber: "PED-000041", values: { ...firstRow.values,
  [block]: { kind: "rows", count: 4 }, [total]: money(298750),
} };
const exportCases = (state, actions = [], readyTexts = ["Exportar respuestas a Excel", "Filas"], fail = false) =>
  caseData(state, sheetPath, recordResponses(details, [firstRow, secondExportRow], fail ? [
    post(records + "/search", { ...paged([firstRow]), totalCount: 9870, totalPages: 987, hasNext: true }),
    post(exportPath, sample("Excel que superaría el tope de filas por ítem"), 409),
  ] : []), { actions: [...(fail ? [] : filteredExport), click("Exportar a Excel"), ...actions],
    readyTexts: [...readyTexts, ...(fail ? ["Ninguno"] : exportChips)], readySelector: dialog });
const withoutAnswers = { ...details, values: { ...details.values, [total]: null } };
function dashboardCase(state, options = {}) {
  const { board = dashboard, ...config } = options;
  return caseData(state, formPath + "/tablero",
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
    { fieldId: block, label: name(block), type: "Rows", value: productNames.map((item, i) => `${item} · ${[2, 3, 1][i]} · $ ${amounts[i]},00`) },
    { fieldId: total, label: name(total), type: "Calculation", value: "$ 110,00" },
  ],
} };
function chatCase(state, skipped) {
  const chatApi = customers + "/conversations/" + mainChat.id;
  const respondentValues = [
    { fieldId: client, label: name(client), type: "ShortText", value: skipped ? "Obra Centro" : "Corralón El Puente" },
    { fieldId: gate, label: name(gate), type: "YesNo", value: skipped ? "false" : "true" },
    ...(!skipped ? [{ fieldId: amount, label: name(amount), type: "Number", value: "48.000,00" }] : []),
  ];
  const recordedValues = skipped ? flowAnswer.form.values.map((value) => value.fieldId === total ? { ...value, value: null } : value) : flowAnswer.form.values;
  return caseData(state, "/org/whatsapp/chats/" + mainChat.id, [
    get(customers + "/conversations", { conversations: paged([mainChat]), counts: { customers: 1, internal: 0, untaken: 0 } }),
    get(chatApi, { conversation: mainChat, messages: paged([{ ...flowAnswer, form: { ...flowAnswer.form,
      displayNumber: skipped ? "PED-000044" : recordNumber, values: [...respondentValues, ...recordedValues] } }]) }),
    get(chatApi + "/forms", { available: true, culture: "es-AR", forms: paged([]) }),
    get(customers + "/inbox-teams", paged([])), get(wa + "/internal/inbox-teams", paged([])),
  ], { actions: [click(skipped ? "Ver las 4 respuestas" : "Ver las 5 respuestas")],
    readyTexts: [baseForm.name, productNames[0], "Total", ...(skipped ? ["Obra Centro", "Sin respuesta"] : ["Corralón El Puente"])] });
}
function forPublicationField(issue, fieldId, suffix = "") {
  const index = conditionalForm.questions.findIndex((question) => question.fieldId === fieldId);
  return { ...issue, fieldId, path: `questions.${index}${suffix}` };
}
function blockCheck(sampleName, options = {}) {
  const result = sample(sampleName);
  return { ...result, issues: result.issues.map((issue) => forPublicationField({ ...issue, ...options.issue }, block, options.suffix)),
    warnings: result.warnings.map((warning) => ({ ...warning, fieldId: block, ...options.warning })) };
}
const unsupported = sample("Condición que no admite WhatsApp");
const minOver = blockCheck("Mínimo fuera del límite de WhatsApp", { issue: { minimum: 15 }, warning: { max: 20 }, suffix: ".rows" });
const maxOver = blockCheck("Aviso de máximo de ítems de WhatsApp", { warning: { max: 20 } });
const noQuestions = blockCheck("Bloque vacío");
const componentLimit = { ...unsupported, issues: [{
  ...forPublicationField(unsupported.issues[0], block), code: "WhatsApp.Flow.TooManyComponents", limit: 50, length: 52, reason: null,
}] };
const broken = conditionForm(amount, [{ ...condition, fieldId: "de-la-version-anterior" }]);
const numberCondition = { fieldId: amount, operator: "gte", values: ["100000"] };
const dateCondition = { fieldId: delivery, operator: "lte", values: ["2026-10-31"] };
const numberIssue = forPublicationField(unsupported.issues[0], remarks, ".visibleIf.0");
const dateIssue = { ...forPublicationField(unsupported.issues[0], remarks, ".visibleIf.1"), reason: "date" };
const chainIssue = { ...forPublicationField(unsupported.issues[0], delivery, ".visibleIf.0"), reason: "chain" };
const movedCheck = { ...check, changes: [
  { kind: "Added", fieldId: block, label: name(block) },
  { kind: "movedToBlock", fieldId: product, label: name(product) },
  { kind: "movedToBlock", fieldId: quantity, label: name(quantity) },
] };
const fromMotive = conditionForm(amount, [{ fieldId: motive, operator: "in", values: [motiveOptions[0].choiceId, motiveOptions[2].choiceId] }]);
const sharedTitle = { ...conditionForm(delivery, [{ ...condition, values: ["false"] }]),
  titles: [{ titleId: deliveryTitle, text: "Entrega", start: 3 }] };
const blockAtEnd = { ...baseForm, submitLabel: "Enviar", questions: [
  ...questions.filter(({ fieldId, rowsOf }) => fieldId !== block && fieldId !== total && !rowsOf),
  ...questions.filter(({ fieldId, rowsOf }) => fieldId === block || rowsOf === block),
  questions.find(({ fieldId }) => fieldId === total),
] };
const draftWithoutBlock = { ...baseForm, questions: blockAtEnd.questions.filter(({ fieldId, rowsOf }) => fieldId !== block && fieldId !== total && !rowsOf) };
const openDashboardMenu = { actions: [click("Acciones de " + name(gate))], readyTexts: ["Contar: total de Total"] };
const blankTotal = { ...baseForm, questions: withQuestion(total, { calculation: { tokens: [], decimals: 0 } }) };
const goToClosing = [click("Continuar"), click("No"), click("Continuar")];
const openTotalSum = [picker("Agregar dato"), click("La suma de una pregunta del bloque", "option"), click("La suma de una pregunta del bloque")];
const chooseCurrency = { actions: [click("Moneda Peso argentino (ARS)")], responses: [currencyReference], readySelector: listbox,
  readyTexts: ["Peso argentino", "Dólar estadounidense"] };

export const boardStates = {
  "FRM-Editor-Condiciones": ["condiciones", [
    editCondition("Sí o no", { actions: [click("Sí")], readyTexts: ["Mostrar si", "Agregar condición", "Monto (opcional)"] }),
    editCondition("Elegir la pregunta", { actions: [pickGate], readySelector: listbox, readyTexts: [name(client), name(gate), name(motive)] }),
    editCondition("Elegir la condición", { actions: [click("Condición es")], readySelector: listbox, readyTexts: ["está respondida"] }),
    editCondition("Elegir una", { form: fromMotive, readyTexts: ["Mostrar si", ...motiveOptions.filter((_, index) => index !== 1).map(({ label }) => label)] }),
    editCondition("Elegir los valores", { form: fromMotive, actions: [click("Valor Venta nueva, Reclamo")], readySelector: listbox,
      readyTexts: motiveOptions.map(({ label }) => label) }),
    editCondition("Número y fecha", { fieldId: remarks, form: conditionForm(remarks, [numberCondition, dateCondition]),
      readyTexts: ["WhatsApp no muestra una condición con números.", "WhatsApp no muestra una fecha anterior o posterior a otra."] }),
    caseData("Un título con condiciones distintas", formPath, editorResponses(sharedTitle), { readyTexts: ["Entrega", "Fecha de entrega"] }),
    editCondition("Respondida o no", { form: conditionForm(amount, [{ fieldId: client, operator: "answered", values: [] }]),
      readyTexts: [name(client), "está respondida"] }),
    editCondition("Una referencia rota", { form: broken, readyTexts: ["La pregunta se quitó"] }),
    editCondition("Sin preguntas que sirvan", { fieldId: client, actions: [focusReason("Agregar condición")], readySelector: tooltip,
      readyTexts: ["Mostrar si", "Agregar condición", "No hay preguntas anteriores que sirvan."] }),
    editCondition("Pasar al bloque", { actions: [click("Se carga varias veces", "checkbox")], readySelector: dialog,
      readyTexts: ["¿Pasar «Monto» al bloque?", "Se quitan sus condiciones."], boardActions: scrollBoard('[aria-label="¿Pasar «Monto» al bloque?"]') }),
  ]],
  "M-FRM-Editor-Condiciones": ["condiciones", [
    editCondition("Mostrar si"),
    editCondition("Elegir la pregunta", { actions: [pickGate], readySelector: listbox, readyTexts: [name(client), name(gate), name(motive)] }),
    editCondition("Una condición con números", { fieldId: remarks, form: conditionForm(remarks, [numberCondition]),
      readyTexts: ["WhatsApp no muestra una condición con números."] }),
  ]],
  "FRM-Editor-Lineas": ["bloque", [
    editRows("El bloque", { actions: [formEdit(block)], readyTexts: ["Preguntas de cada ítem", "Productos · ítem 1", "Mínimo"] }),
    editRows("Recién agregado", { form: draftWithoutBlock, actions: addBlock,
      readyTexts: ["Ítems", "Mínimo", "Máximo", "Preguntas de cada ítem"] }),
    editRows("Agregar bloque apagado", { actions: addBlockReason, readySelector: tooltip,
      readyTexts: ["Agregar bloque", "Preguntas de cada ítem", "Ya hay un bloque."] }),
    editRows("Con mínimo 0", { form: { ...baseForm, questions: withQuestion(block, { required: false, rows: { minRows: 0, maxRows: 3 } }) },
      // Con el bloque abierto el teléfono salta al ítem 1 (6e15611e); «Atrás» vuelve a la pantalla que dibuja el tablero.
      actions: [formEdit(block), click("Atrás")], readyTexts: ["Mínimo", "Máximo", "¿Agregás un ítem?"] }),
    editRows("El bloque al final", { form: blockAtEnd, actions: [formEdit(gate), ...goToClosing],
      readyTexts: ["Tocá «Enviar» para mandar el formulario."] }),
    editRows("Un catálogo del bloque", { actions: [formEdit(product)], readyTexts: ["Se carga varias veces", catalog.name] }),
    editRows("Tipos de respuesta en el bloque", { actions: [formEdit(quantity), click("Tipo de respuesta Número")],
      readySelector: listbox, readyTexts: ["Número", "Cálculo"] }),
    editRows("Se carga varias veces", { actions: [formEdit(quantity)], readyTexts: ["Se carga varias veces", name(quantity)] }),
    // La cuenta se pide desde componentCountMinimumItems (10) preguntas y títulos: la lista del tablero, con Cliente, Motivo y Fecha de entrega.
    editRows("Cerca del tope de componentes", { form: { ...baseForm,
      questions: withQuestion(block, { rows: { minRows: 1, maxRows: 10 } }, conditionalForm.questions) },
      responses: [post(formApi + "/publication-checks", { ...check, componentCount: 46 })],
      actions: [click("Publicar en WhatsApp"), { ...click("Cancelar"), waitFor: "Pasan al bloque" }],
      readyTexts: ["46 de 50 componentes"] }),
    editRows("Quitar el bloque", { actions: [formEdit(block), click("Quitar Productos")], readyTexts: ["¿Quitar el bloque?"],
      boardActions: scrollBoard('[aria-label="¿Quitar el bloque?"]') }),
  ]],
  "M-FRM-Editor-Lineas": ["bloque", [
    editRows("El bloque"), editRows("Agregar bloque apagado", { actions: addBlockReason, readySelector: tooltip,
      readyTexts: ["Agregar bloque", "Preguntas de cada ítem", "Ya hay un bloque."] }),
    editRows("Editar el bloque", { actions: [formEdit(block)], readySelector: "[data-slot=question-panel]",
      readyTexts: ["Mínimo", "Máximo", "Preguntas de cada ítem", name(product), name(quantity), name(subtotal)] }),
    editRows("Así lo ve: el bloque al final", { form: blockAtEnd,
      actions: [click(groupLabel), ...goToClosing], readySelector: dialog, readyTexts: ["Tocá «Enviar» para mandar el formulario."] }),
    editRows("Quitar el bloque", { actions: [formEdit(block), click("Quitar Productos")], readyTexts: ["¿Quitar el bloque?"] }),
  ]],
  "FRM-Editor-Calculo": ["calculo", [
    editFormula("La fórmula"),
    editFormula("Agregar un dato", { form: blankTotal,
      actions: [picker("Agregar dato")], readyTexts: ["Un número", "La suma de una pregunta del bloque"] }),
    editFormula("La suma de una pregunta del bloque", { readyTexts: ["Suma de Productos · Importe"] }),
    editFormula("Elegir la moneda", chooseCurrency),
    editFormula("Un cálculo en el bloque", { fieldId: subtotal, readyTexts: ["Fórmula", "Producto · Precio"] }),
    editFormula("Fórmula incompleta", { form: { ...baseForm, questions: withQuestion(total,
      { calculation: { tokens: [{ kind: "number", value: "3" }, { kind: "op", op: "+" }], decimals: 0 } }) },
      readyTexts: ["Falta un dato después"] }),
    editFormula("Un dato que ya no está", { form: { ...baseForm, questions: withQuestion(total,
      { calculation: { tokens: [{ kind: "rowSum", fieldId: "borrado" }], decimals: 0 } }) }, readyTexts: ["Dato quitado"] }),
  ]],
  "M-FRM-Editor-Calculo": ["calculo", [
    editFormula("La fórmula"), editFormula("La suma de una pregunta del bloque", { form: blankTotal, actions: openTotalSum,
      readySelector: listbox, readyTexts: ["Suma de Productos · Importe", "Suma de Productos · Cantidad"] }),
    editFormula("Elegir la moneda", chooseCurrency),
    editFormula("Un cálculo en el bloque", { fieldId: subtotal, readyTexts: ["Fórmula", "Producto · Precio"] }),
  ]],
  "FRM-Publicar-19": ["publicacion", [
    publication("Una condición que WhatsApp no puede mostrar", { ...unsupported, issues: [numberIssue, dateIssue] },
      ["Problemas", "Observaciones", "WhatsApp no muestra una fecha anterior o posterior a otra"], conditionForm(remarks, [numberCondition, dateCondition])),
    publication("Dos que WhatsApp no puede mostrar", { ...unsupported, issues: [numberIssue, chainIssue] },
      ["Problemas", "Observaciones", "Fecha de entrega", "WhatsApp muestra hasta tres condiciones en cadena"], conditionForm(remarks, [numberCondition])),
    publication("Pasan al bloque", movedCheck, ["Pasan al bloque", "Producto", "Cantidad"]),
    publication("Un bloque sin preguntas", noQuestions, ["Problemas", "Productos", "Agregá al menos una pregunta al bloque"]),
    publication("Más de 50 componentes", componentLimit, ["Problemas", "Productos", "50 elementos"]),
    publication("Un máximo de más de 10", maxOver, ["Avisos", "Productos", "máximo es 20"]),
    publication("Un mínimo de más de 10", minOver, ["Problemas", "Productos", "mínimo es 15"]),
  ]],
  "FRM-Respuestas-19": ["planilla", [
    planilla("Planilla", { readyTexts: [recordNumber, "3 ítems", "No se mostró"] }),
    planilla("Filtros", { actions: openProductFilter, readySelector: listbox, readyTexts: [productNames[0]] }),
    planilla("Con filtros", { actions: filteredExport, readyTexts: exportChips }),
    planilla("Ordenar por abierto", { actions: [openSort, click("Columna Recibida")], readySelector: listbox, readyTexts: ["Columna", "Total"] }),
    planilla("Ordenado por Total", { actions: [openSort, ...sortableTotal, press("Columna Total", "button", "Escape")], ...sortedByTotal }),
  ]],
  "M-FRM-Respuestas-19": ["planilla", [
    planilla("Respuestas", { readyTexts: [recordNumber] }),
    planilla("Filtros", { actions: [click("Filtros de respuestas")], readySelector: dialog, readyTexts: ["Todas las fechas"] }),
    planilla("Filtros: una pregunta del bloque", { actions: [openFilters(true), click("Producto Todas")],
      readySelector: listbox, readyTexts: [productNames[0]] }),
    planilla("Ordenar por", { actions: [openSort], readySelector: dialog, readyTexts: ["Columna"] }),
    planilla("Ordenar por: columna", { actions: [openSort, click("Columna Recibida")], readySelector: listbox, readyTexts: ["Recibida"] }),
    planilla("Ordenado por Total", { actions: [openSort, ...sortableTotal, click("Listo")], ...sortedByTotal }),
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
    exportCases("Exportar"), exportCases("Una por respuesta", [openExportRows, click("Una por respuesta", "option")], ["Una por respuesta"]),
    exportCases("Filas abierta", [openExportRows], ["Una por ítem de Productos", "Una por respuesta"]),
    exportCases("Columnas abierta", [click("Columnas Todas las preguntas")], ["Todas las preguntas"]),
    exportCases("Más de 100.000 filas", [click("Exportar a Excel", "button", { role: "dialog", name: "Exportar respuestas a Excel" })],
      ["El Excel tendría más de 100.000 filas"], true),
  ]],
  "FRM-Tablero-19": ["tablero", [
    dashboardCase("Por día"), dashboardCase("Una tarjeta: menú", openDashboardMenu),
    dashboardCase("Sin respuestas", { board: emptyDashboard, readyTexts: ["Todavía no hay respuestas"] }),
  ]],
  "M-FRM-Tablero-19": ["tablero", [
    dashboardCase("Por día"), dashboardCase("Una tarjeta: menú", openDashboardMenu),
    dashboardCase("Sin respuestas", { board: emptyDashboard, readyTexts: ["Todavía no hay respuestas"] }),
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
          readyTexts: view.readyTexts, readySelector: view.readySelector }), { boardActions: view.boardActions });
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
