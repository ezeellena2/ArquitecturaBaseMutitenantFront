import { writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { api, at320, click, fill, galleryApp, galleryCase, scroll } from "../src/test/gallery.ts";
import { visualOperator } from "../src/test/mocks/currentUsers.ts";
import { platformPermissionsFixture } from "../src/test/mocks/platformPermissions.ts";
import { platformAccountDetailFixture } from "../src/test/mocks/platformAccountDetail.ts";
import { meOwner } from "./galeria-etapa-17.mjs";

const now = "2026-11-30T15:00:00Z";
const id = (number) => `00000000-0000-4000-8000-${String(2200 + number).padStart(12, "0")}`;
const platformForms = "/api/platform/forms";
const platformTemplates = `${platformForms}/templates`;
const platformCategories = `${platformForms}/template-categories`;
const organizationForms = "/api/organization/forms";
const organizationTemplates = `${organizationForms}/templates`;
const platformRoute = "/plataforma/formularios";
const formsRoute = "/org/formularios";
const orgLibrary = `${formsRoute}/biblioteca`;
const platformDetail = `${platformTemplates}/${id(1)}`;
const editor = `${platformRoute}/${id(1)}`;
const visit = "Visita a cliente";
const permission = "platform.formtemplates.manage";

const operator = { ...visualOperator, effectivePermissions: { ...visualOperator.effectivePermissions,
  platform: [...visualOperator.effectivePermissions.platform, permission] } };
const ownerPermissions = [...new Set([...meOwner.effectivePermissions.organization,
  "forms.read", "forms.manage", "forms.publish", "formcatalogs.read", "formcatalogs.manage",
  "formrules.manage", "formrecords.create", "formrecords.read"])];
const owner = { ...meOwner, features: ["forms", "whatsapp"], permissions: ownerPermissions,
  effectivePermissions: { ...meOwner.effectivePermissions, organization: ownerPermissions } };
const onlyForms = { ...owner, permissions: ownerPermissions.filter((value) => value !== "formcatalogs.manage"),
  effectivePermissions: { ...owner.effectivePermissions, organization: ownerPermissions.filter((value) => value !== "formcatalogs.manage") } };

const paged = (items) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
const get = (path, body, query) => api("GET", path, body, 200, query);
const post = (path, body) => api("POST", path, body);
const saved = (body) => ({ ...body, atUtc: now, by: "Martín Sosa" });
const category = (number, name, position, templateCount) => ({ id: id(number), name, position, templateCount, version: 1 });
const sales = category(2, "Ventas", 1, 2);
const logistics = category(3, "Logística", 2, 1);
const maintenance = category(4, "Mantenimiento", 3, 1);
const quality = category(5, "Calidad", 4, 0);
const categoryList = [sales, logistics, maintenance, quality];
const categories = get(platformCategories, paged(categoryList));
const clientCatalog = { catalogRef: id(7), name: "Clientes", source: "Contacts", valueType: "Text", fields: [], items: [] };
const manualCatalog = { catalogRef: id(8), name: "Motivos de visita", source: "Manual", valueType: "Text",
  fields: [{ id: id(9), key: "area", name: "Área", type: "Text", role: "Data", required: false, unique: false }],
  items: [{ code: "NUEVA", text: "Venta nueva" }, { code: "RECLAMO", text: "Reclamo", fields: { [id(9)]: "Ventas" } }, { code: "SEGUIMIENTO", text: "Seguimiento" }],
  presentation: { title: ["text"], description: ["detail"] },
};
const questions = [
  { fieldId: id(10), type: "Choice", label: "Cliente", required: true, catalogRef: clientCatalog.catalogRef },
  { fieldId: id(11), type: "Date", label: "Fecha de la visita", required: true },
  { fieldId: id(12), type: "Choice", label: "Motivo", required: true, catalogRef: manualCatalog.catalogRef },
  { fieldId: id(13), type: "LongText", label: "Observaciones", required: false },
  { fieldId: id(14), type: "Number", label: "Monto estimado", required: false, decimals: 2 },
  { fieldId: id(15), type: "YesNo", label: "¿Se concretó la venta?", required: false },
  { fieldId: id(16), type: "Photo", label: "Fotos de la visita", required: false, minFiles: 0, maxFiles: 3, photoSource: "CameraOrGallery" },
  { fieldId: id(17), type: "Document", label: "Remito firmado", required: false, minFiles: 0, maxFiles: 1 },
];
const rules = [
  { event: "Received", conditions: [], actions: [{ kind: "RequestApproval", roleHint: "Supervisor", rejectReasonRequired: true }] },
  { event: "Approved", conditions: [], actions: [{ kind: "BuildPdf" }, { kind: "NotifySubmitter", text: "Se aprobó la visita {number}.", attachPdf: true }] },
  { event: "Rejected", conditions: [], actions: [{ kind: "NotifySubmitter", text: "Motivo: {reason}." }] },
  { event: "Approved", conditions: [{ fieldId: id(12), operator: "in", values: ["RECLAMO"], catalogRef: id(8) }],
    actions: [{ kind: "SendEmail", emailRecipient: { kind: "Role" }, roleHint: "Ventas", text: `Reclamo de {${id(10)}}.` }] },
];
const pdfDesign = { name: "Comprobante de visita", style: "Modern", includeOrganizationHeader: true,
  sections: [{ title: "La visita", fieldIds: [id(10), id(11), id(12)] }], includePhotos: true, includeApprover: true, signatures: ["Supervisor"] };
const description = "Registrá lo que pasó en una visita a un cliente.";
const draft = { format: 1, name: visit, suggestedPrefix: "VIS", description, submitLabel: "Enviar", audience: "Employees",
  questions, titles: [], catalogs: [clientCatalog, manualCatalog], rules, pdfDesign };
const published = { number: 2, publishedAtUtc: "2026-11-20T14:00:00Z", publishedBy: "Martín Sosa" };
const template = { id: id(1), state: "Published", category: sales, draft,
  hasUnpublishedChanges: true, publishedVersion: published, usedByCount: 12, version: 7 };
const entries = [
  { id: id(18), name: "Comprobante de transferencia", category: sales, state: "Published", usedByCount: 4, lastPublishedAtUtc: "2026-11-08T17:00:00Z" },
  { id: id(19), name: "Control de vehículo", category: logistics, state: "Draft", usedByCount: 0 },
  { id: id(20), name: "Orden de trabajo", category: maintenance, state: "Retired", usedByCount: 3, lastPublishedAtUtc: "2026-10-18T17:00:00Z" },
  { id: id(1), name: visit, category: sales, state: "Published", usedByCount: 12, lastPublishedAtUtc: published.publishedAtUtc },
];
const listCounts = get(platformTemplates + "/filter-counts", { all: 4, draft: 1, published: 2, retired: 1 });
const versions = get(platformDetail + "/versions", { items: [{ ...published, reason: "Sumamos el comprobante" },
  { number: 1, publishedAtUtc: "2026-10-20T13:45:00Z", publishedBy: "Martín Sosa", reason: "Versión inicial" }], hasMore: false });
const changes = [{ kind: "changed", target: "question", ref: id(12), label: "Motivo" }, { kind: "added", target: "rule", ref: "4", label: "Avisar por correo" }];
const libraryItem = { id: id(1), name: visit, description, audience: "Employees", category: sales,
  questionCount: questions.length, catalogCount: draft.catalogs.length, usedIn: { id: id(21), name: "Visita a cliente", count: 2 } };
const formListItem = { id: id(21), name: visit, prefix: "VIS", audience: "Employees", status: "Published", activeVersionNumber: 2, updatedAtUtc: now,
  submission: "AppAndWhatsApp", responseCount: 8, canSubmit: true, canManage: true };
const libraryRoute = `${orgLibrary}/${id(1)}`;
const orgCopy = `${formsRoute}/${id(21)}`;
const orgDefinition = `${organizationForms}/${id(21)}`;
/** La ficha de la copia, de donde «Reglas» lee el estado de su banda. */
const copyDefinition = { id: id(21), name: visit, prefix: "VIS2", activeVersion: null, publication: null, deactivated: null };
const copyRules = { name: visit, revision: 0, rules: [], hasPublishedVersion: false,
  questions: questions.map(({ fieldId, label, type }) => ({ fieldId, label, type })),
  selectedOptions: { roles: [], members: [], templates: [], questionOptions: [] },
  suggestedRules: [rules[0]],
};
const blank = { ...template, state: "Draft", publishedVersion: undefined, usedByCount: 0 };
const retired = { ...template, state: "Retired", retired: saved({ reason: "La reemplazó otra plantilla" }) };

function app(route, fixtures, texts, actions = [], user = operator, readySelector = "main") {
  const business = user.access === "business";
  return galleryApp(business ? "visual-owner" : "visual-operator", route, [
    get("/api/me", user),
    ...(business ? [get("/api/organization/whatsapp/untaken", { customers: 0, internal: 0 })] : []),
    ...fixtures,
  ], { now, actions, readyTexts: texts, readySelector });
}

function platformList(fixtures = [], texts = [visit], actions = []) {
  return app(platformRoute, [...fixtures, get(platformTemplates, paged(entries)), listCounts, categories], texts, actions);
}
function platformEditor(route = editor, data = template, texts = [visit, "Guardar borrador"], actions = [], fixtures = []) {
  return app(route, [get(platformDetail, data), categories, versions, ...fixtures], texts, actions);
}
function publication(data, issues, texts) {
  const checking = post(platformDetail + "/publication-checks",
    { canPublish: issues.length === 0, nextVersionNumber: data.publishedVersion ? 3 : 1, draftSavedAtUtc: now, issues, changes });
  return platformEditor(editor, data, texts, [click(data.state === "Retired" ? "Volver a publicar" : "Publicar")], [checking]);
}
function orgList(actions = []) {
  return app(formsRoute, [get(organizationForms, paged([formListItem])), get(organizationForms + "/filter-counts", { all: 1, deactivated: 0 }),
    get(organizationForms + "/pending", paged([]))],
    [visit, "Desde una plantilla"], actions, owner);
}
function orgDetail(texts = [visit, "Reglas de ejemplo"], actions = [], user = owner, fixtures = []) {
  return app(libraryRoute, [
    get(`${organizationTemplates}/${id(1)}`, { ...draft, ...libraryItem, versionNumber: 2, hasPdfDesign: true }),
    get(`${organizationTemplates}/${id(1)}/use-proposal`, { name: visit, prefix: "VIS2" }), ...fixtures,
  ], texts, actions, user);
}
function rulesApp(texts, actions = []) {
  return app(`${orgCopy}/reglas`, [get(orgDefinition, copyDefinition), get(orgDefinition + "/rules", copyRules),
    get(orgDefinition + "/rules/options/roles", paged([{ id: id(22), name: "Supervisor" }]))], texts, actions, owner);
}
function permissionsApp() {
  const detail = platformAccountDetailFixture({ kind: "Operador" });
  return app(`/plataforma/cuentas/${detail.id}`, [get(`/api/platform/accounts/${detail.id}`,
    { ...detail, operatorPermissions: [...(detail.operatorPermissions ?? []), permission] }), get("/api/platform/permissions", platformPermissionsFixture([
      "platform.whatsapp.manage", "platform.whatsapp.attend", "platform.assistant.use", "platform.assistant.configure", "platform.assistant.read",
      "platform.integrations.read", "platform.integrations.manage"]))],
    ["Administrar la biblioteca de formularios"], [scroll("Más información sobre Formularios", "button")]);
}

export function buildGallery() {
  const cases = [];
  const add = (group, board, state, fixture, options) => cases.push(galleryCase(group, board, state, fixture, options));
  function pair(group, desktop, mobile, state, fixture) {
    add(group, desktop, state, fixture);
    add(group, mobile, state, fixture);
  }
  pair("plataforma", "Plat-FRM-Biblioteca", "M-Plat-FRM-Biblioteca", "Todas", platformList());
  const stateFilter = { ...click("Estado"), nth: 0 };
  const categoryFilter = { ...click("Categoría"), nth: 0 };
  add("plataforma", "Plat-FRM-Biblioteca", "Estado: menú", platformList([], ["Borradores"], [stateFilter]));
  add("plataforma", "Plat-FRM-Biblioteca", "Categoría: menú", platformList([], ["Calidad"], [categoryFilter]));
  add("plataforma", "Plat-FRM-Biblioteca", "Borradores", platformList(
    [get(platformTemplates, paged([entries[1]]), { state: "draft" })], ["Control de vehículo"], [stateFilter, click("Borradores", "option")]));
  pair("plataforma", "Plat-FRM-Biblioteca", "M-Plat-FRM-Biblioteca", "Vacía", platformList(
    [get(platformTemplates, paged([]))], ["Todavía no hay plantillas."]));
  add("plataforma", "Plat-FRM-Plantilla-Nueva", "Vacío", platformList([], ["Crear plantilla"], [click("Nueva plantilla")]));
  add("plataforma", "Plat-FRM-Plantilla-Nueva", "Faltan los datos",
    platformList([], ["Completá este dato."], [click("Nueva plantilla"), click("Crear plantilla")]));
  add("plantilla", "Plat-FRM-Plantilla", "Plantilla", platformEditor());
  add("plantilla", "Plat-FRM-Plantilla", "Catálogos", platformEditor(editor, template, ["Motivos de visita", "Opciones"],
    [click("Catálogos", "tab")]));
  add("plantilla", "Plat-FRM-Plantilla", "Acciones de un catálogo", platformEditor(editor, template, ["Quitar"],
    [click("Catálogos", "tab"), click("Acciones de Clientes")]));
  add("plantilla", "Plat-FRM-Plantilla", "Un catálogo a mano",
    platformEditor(`${editor}/catalogos/${id(8)}`, template, ["Motivos de visita", "Agregar opción"]));
  add("plantilla", "Plat-FRM-Plantilla", "Un catálogo de los contactos",
    platformEditor(`${editor}/catalogos/${id(7)}`, template, ["Clientes", "Lo elige cada organización"]));
  for (const [state, data, texts] of [["Publicación", template, ["Sumamos el comprobante"]],
    ["Publicación: borrador", blank, ["Todavía no se publicó."]],
    ["Publicación: retirada", retired, ["La reemplazó otra plantilla"]]]) {
    add("plantilla", "Plat-FRM-Plantilla", state, platformEditor(editor, data, texts, [click("Publicación", "tab")]));
  }
  add("reglas-pdf", "Plat-FRM-Plantilla-Reglas", "Editar una regla",
    platformEditor(editor, template, ["Rol sugerido", "Lo elige cada organización"], [click("Editar la regla 1"), scroll("Rol sugerido")]));
  add("reglas-pdf", "Plat-FRM-Pdf", "Estilo moderno",
    platformEditor(`${editor}/pdf`, template, ["Logo", "Nombre de la organización", "Comprobante de visita"], [click("Vista previa")]));
  add("publicar", "Plat-FRM-Publicar", "Sin problemas", publication(template, [], ["Publicar versión 3", "Qué se publica"]));
  add("publicar", "Plat-FRM-Publicar", "Con problemas", publication(template, [{ path: "questions[0]", fieldId: id(10), code: "Forms.Template.Invalid" }],
    ["Problemas", "Publicar versión 3"]));
  add("publicar", "Plat-FRM-Publicar", "Primera publicación", publication(blank, [], ["Publicar versión 1"]));
  add("publicar", "Plat-FRM-Publicar", "Volver a publicar", publication(retired, [], ["Publicar versión 3"]));
  add("publicar", "Plat-FRM-Retirar", "Con el motivo", platformEditor(editor, template, [`¿Retirar «${visit}»?`],
    [click("Más acciones"), click("Retirar", "menuitem"), fill("Motivo", "La reemplazó otra plantilla")]));
  add("categorias", "Plat-FRM-Categorias", "Una en uso", app(`${platformRoute}/categorias`, [categories], ["Ventas", "Nueva categoría"]));
  add("categorias", "Plat-FRM-Categorias", "Nueva categoría", app(`${platformRoute}/categorias`, [categories], ["Motivo"], [click("Nueva categoría")]));
  add("organizacion", "FRM-Formularios-22", "Nuevo formulario: menú", orgList([click("Nuevo formulario")]));
  add("organizacion", "M-FRM-Formularios-22", "Nuevo formulario: elegir", orgList([click("Nuevo formulario")]));
  const library = app(orgLibrary, [get(organizationTemplates, paged([libraryItem]))], [visit, "Ventas"], [], owner);
  pair("organizacion", "FRM-Biblioteca", "M-FRM-Biblioteca", "Con plantillas", library);
  pair("organizacion", "FRM-Plantilla", "M-FRM-Plantilla", "Con permiso", orgDetail(["Usar esta plantilla"]));
  pair("organizacion", "FRM-Plantilla", "M-FRM-Plantilla", "Sin permiso de catálogos", orgDetail(["Usar esta plantilla"], [], onlyForms));
  const proposal = orgDetail(["Crear el formulario", "Prefijo de numeración"], [click("Usar esta plantilla")]);
  add("organizacion", "FRM-Plantilla-Usar", "Prefijo tomado", proposal);
  add("organizacion", "M-FRM-Plantilla", "Usar: prefijo tomado", proposal);
  const suggestion = rulesApp(["Elegí un rol.", "Guardar reglas"], [click("Guardar reglas")]);
  pair("organizacion", "FRM-Editor-Reglas-Plantilla", "M-FRM-Reglas-Plantilla", "Guardar sin elegir", suggestion);
  add("cuenta", "Cuenta-Plat", "Operador", permissionsApp(), { stateKey: "cuenta", props: { estado: "Activa", cuenta: "Operador" } });
  add("cuenta", "M-Cuenta-Plat", "Operador", permissionsApp());
  for (const board of ["M-Plat-FRM-Biblioteca", "M-FRM-Biblioteca", "M-FRM-Plantilla", "M-FRM-Reglas-Plantilla", "M-Cuenta-Plat"]) {
    cases.push(at320(cases.find((entry) => entry.board === board)));
  }
  return { version: 1, stage: "22", issuer: "http://127.0.0.1:5192", cases, pending: [],
    evidence: "E22 · Comparación de la Biblioteca aprobada con datos simulados. El recorrido y el E2E de la etapa ejercitan la API real local." };
}

export const galleryFile = fileURLToPath(new URL("./capturas/etapa-22.json", import.meta.url));
export const galleryText = () => JSON.stringify(buildGallery(), null, 2) + "\n";
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) writeFileSync(galleryFile, galleryText(), "utf8");
