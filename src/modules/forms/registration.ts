import { BookOpen, FileQuestion, FileText, IdCard, ListChecks } from "lucide-react";
import { lazy } from "react";
import type { MeResponse } from "@/shared/api/types";
import type { AssistantActionAdapter } from "@/shared/assistant-actions";
import type { ModuleGuard, ModuleNavigationPanel, ModuleNotificationKind, ModuleRegistration, ModuleUserDetailTab } from "@/shared/modules/types";
import { canStartAuthoring } from "./assistant/startAuthoring";
import { CatalogsIcon, FormsIcon } from "./components/icons";
import { DocumentBadge } from "./documents/components/DocumentBadge";
import { MissingFormsBadge } from "./components/MissingFormsBadge";
import { discardDocumentAction, recordDocumentAction, reopenDocumentAction } from "./documents/lib/documentProposal";
import { proposedVoidTarget, recordVoidAction } from "./lib/recordVoidProposal";
import { platformTemplatePermission, platformTemplateRoutes } from "./platformTemplateRegistration";

/** La llave del módulo por organización (`[FeatureGate("forms")]`): apagada, las rutas son un 404. */
export const formsFeature = "forms";

/**
 * Los permisos de organización del módulo: «Diseñar formularios» y «Publicar formularios» incluyen «Ver formularios»,
 * «Exportar respuestas» y «Corregir y anular respuestas» incluyen «Ver respuestas», y «Administrar catálogos» incluye «Ver catálogos».
 * «Datos de las personas» (`formpersondata.manage`) no incluye nada: su área no tiene un «Ver» (257 y 260).
 */
export const formsPermissions = [
  "forms.read",
  "forms.manage",
  "forms.publish",
  "formrecords.create",
  "formrecords.read",
  "formrecords.export",
  "formrecords.correct",
  "formcatalogs.read",
  "formcatalogs.manage",
  "formpersondata.manage",
  "formrules.manage",
  "formapprovals.decide",
  "formsuggestions.manage",
] as const;
export type FormsPermission = (typeof formsPermissions)[number];

export function canReadForms(me: Pick<MeResponse, "effectivePermissions">): boolean {
  return me.effectivePermissions.organization.includes("forms.read");
}

/** Los permisos de exportar o corregir respuestas incluyen el de verlas (decisión 260). */
export function canReadFormRecords(me: Pick<MeResponse, "effectivePermissions">): boolean {
  const granted = me.effectivePermissions.organization;
  return granted.includes("formrecords.read") || granted.includes("formrecords.export") || granted.includes("formrecords.correct");
}

export function canCreateFormRecords(me: Pick<MeResponse, "effectivePermissions">): boolean {
  return me.effectivePermissions.organization.includes("formrecords.create");
}

export function canManageFormRules(me: Pick<MeResponse, "effectivePermissions">): boolean {
  return me.effectivePermissions.organization.includes("formrules.manage");
}

export function canManageFormSuggestions(me: Pick<MeResponse, "effectivePermissions">): boolean {
  return me.effectivePermissions.organization.includes("formsuggestions.manage");
}

export function canDecideFormApprovals(me: Pick<MeResponse, "effectivePermissions">): boolean {
  return me.effectivePermissions.organization.includes("formapprovals.decide");
}

function businessFormsGuard(predicate: (me: MeResponse) => boolean): ModuleGuard {
  return (me) =>
    me.access !== "business" ? "forbidden"
      : !me.features.includes(formsFeature) ? "unavailable"
        : predicate(me) ? "allowed" : "forbidden";
}

/** Una pantalla de Formularios, Respuestas o Catálogos: Empresa, el módulo prendido y el permiso efectivo, nunca roles. */
export function formsGuard(permission: FormsPermission): ModuleGuard {
  return businessFormsGuard((me) =>
    permission === "formrecords.read"
      ? canReadFormRecords(me)
      : me.effectivePermissions.organization.includes(permission),
  );
}

export const catalogsGuard = formsGuard;

const buildFormFromDocumentGuard: ModuleGuard = (me) => {
  const access = formsGuard("forms.manage")(me);
  if (access !== "allowed") return access;
  if (!me.features.includes("assistant")) return "unavailable";
  return canReadFormRecords(me) ? "allowed" : "forbidden";
};

/// El panel «Gestión de formularios» (34, 78, 79 y 275): dos grupos separados por una línea sin título, «Formularios» arriba y «Catálogos» abajo.
export const formsPanel: ModuleNavigationPanel = { labelKey: "forms:nav.management", icon: FormsIcon };

/** El listado de formularios y adonde vuelve cada ficha. */
export const formsPath = "/org/formularios";
export const formDocumentsPath = formsPath + "/documentos";
export const formDocumentBuildPath = (id: string) => formDocumentsPath + "/" + encodeURIComponent(id) + "/armar";
export const formDocumentEntryPath = (id: string) => formDocumentsPath + "/" + encodeURIComponent(id) + "/cargar";
export const formDocumentReviewPath = (id: string) => formDocumentsPath + "?documento=" + encodeURIComponent(id);
const organizationFormSettingsPath = `${formsPath}/configuracion`;
export const formEntryPath = (id: string) => `${formsPath}/${encodeURIComponent(id)}/cargar`;
/** La planilla de respuestas de un formulario publicado (E15). */
export const formRecordsPath = (id: string) => `${formsPath}/${encodeURIComponent(id)}/respuestas`;
export const formApprovalQueuePath = (id: string, taskId?: string) =>
  `${formRecordsPath(id)}?vista=por-aprobar${taskId ? `&respuesta=${encodeURIComponent(taskId)}` : ""}`;
/** La planilla con la vista rápida de una respuesta abierta (E15). */
export const formRecordQuickViewPath = (id: string, recordId: string) =>
  `${formRecordsPath(id)}?respuesta=${encodeURIComponent(recordId)}`;
/** La pantalla completa de una respuesta (E15). */
export const formRecordFullPath = (id: string, recordId: string) =>
  `${formRecordsPath(id)}/${encodeURIComponent(recordId)}/completa`;
/** El tablero de respuestas de un formulario publicado (E15). */
export const formDashboardPath = (id: string) => `${formsPath}/${encodeURIComponent(id)}/tablero`;
export const formRulesPath = (id: string) => `${formsPath}/${encodeURIComponent(id)}/reglas`;
export const formSuggestionsPath = (id: string) => `${formsPath}/${encodeURIComponent(id)}/sugerencias`;
export const formPdfDesignPath = (id: string) => `${formsPath}/${encodeURIComponent(id)}/pdf`;
/** El listado de catálogos y adonde vuelve su editor. */
export const catalogsPath = "/org/formularios/catalogos";
export const templateLibraryPath = `${formsPath}/biblioteca`;
const missingFormsPath = `${formsPath}/faltan`;
export const dismissMissingFormAction = "missingforms.dismiss@1";
export const templateLibraryDetailPath = (id: string) => `${templateLibraryPath}/${encodeURIComponent(id)}`;
/** «Datos de las personas» (E16), en Administración. */
export const personDataPath = "/org/datos-de-las-personas";

const BuildFormPage = lazy(() => import("./documents/pages/BuildFormPage").then((module) => ({ default: module.BuildFormPage })));
const FormDocumentsPage = lazy(() => import("./documents/pages/DocumentsPage").then((module) => ({ default: module.DocumentsPage })));
const FormsPage = lazy(() => import("./pages/FormsPage").then((module) => ({ default: module.FormsPage })));
const FormPage = lazy(() => import("./pages/FormPage").then((module) => ({ default: module.FormPage })));
const LoadResponsePage = lazy(() => import("./pages/LoadResponsePage").then((module) => ({ default: module.LoadResponsePage })));
const FormRecordFullPage = lazy(() => import("./pages/RecordFullPage").then((module) => ({ default: module.RecordFullPage })));
const FormDashboardPage = lazy(() => import("./pages/FormRecordsPage").then((module) => ({ default: module.FormDashboardPage })));
const FormRulesPage = lazy(() => import("./pages/FormRulesPage").then((module) => ({ default: module.FormRulesPage })));
const FormSuggestionsPage = lazy(() => import("./pages/FormSuggestionsPage").then((module) => ({ default: module.FormSuggestionsPage })));
const PdfDesignPage = lazy(() => import("./pages/PdfDesignPage").then((module) => ({ default: module.PdfDesignPage })));
const CatalogsPage = lazy(() => import("./pages/CatalogsPage").then((module) => ({ default: module.CatalogsPage })));
const CatalogEditorPage = lazy(() => import("./pages/CatalogEditorPage").then((module) => ({ default: module.CatalogEditorPage })));
const TemplateLibraryPage = lazy(() => import("./pages/TemplateLibraryPage").then((module) => ({ default: module.TemplateLibraryPage })));
const TemplatePage = lazy(() => import("./pages/TemplatePage").then((module) => ({ default: module.TemplatePage })));
const MissingFormsPage = lazy(() => import("./pages/MissingFormsPage").then((module) => ({ default: module.MissingFormsPage })));
const PersonDataPage = lazy(() => import("./pages/PersonDataPage").then((module) => ({ default: module.PersonDataPage })));
const OrganizationFormSettingsPage = lazy(() => import("./settings/OrganizationFormSettingsPage").then((module) => ({ default: module.OrganizationFormSettingsPage })));
const PlatformFormSettingsPage = lazy(() => import("./settings/PlatformFormSettingsPage").then((module) => ({ default: module.PlatformFormSettingsPage })));
const MemberDataTab = lazy(() => import("./tabs/MemberDataTab").then((module) => ({ default: module.MemberDataTab })));
const DeactivateFormProposalDialog = lazy(() =>
  import("./components/LifecycleDialogs").then((module) => ({ default: module.DeactivateFormProposalDialog })),
);
const FormsFolderSidebarSection = lazy(() =>
  import("./components/folders/FormsFolderSidebarSection").then((module) => ({ default: module.FormsFolderSidebarSection })),
);
const FormsFolderPanel = lazy(() =>
  import("./components/folders/FormsFolderPanel").then((module) => ({ default: module.FormsFolderPanel })),
);
const FormsFolderMoreSection = lazy(() =>
  import("./components/folders/FormsFolderMoreSection").then((module) => ({ default: module.FormsFolderMoreSection })),
);
const folderProposalDialog = (name: keyof typeof import("./components/folders/FolderProposalDialogs")) => lazy(() =>
  import("./components/folders/FolderProposalDialogs").then((module) => ({ default: module[name] })),
);

const readFormsOrRecords = businessFormsGuard((me) =>
  canReadForms(me) || canReadFormRecords(me) || canCreateFormRecords(me) || canDecideFormApprovals(me));
const readForms = formsGuard("forms.read");
const readFormRecords = formsGuard("formrecords.read");
const readAnyFormRecords = businessFormsGuard((me) => canReadFormRecords(me) || canCreateFormRecords(me));
const readRecordsOrApprovals = businessFormsGuard((me) =>
  canReadFormRecords(me) || canCreateFormRecords(me) || canDecideFormApprovals(me));
const readCatalogs = formsGuard("formcatalogs.read");
const manageForms = formsGuard("forms.manage");
const manageMissingForms: ModuleGuard = (me) => {
  const access = manageForms(me);
  return access === "allowed" && !me.features.includes("assistant") ? "unavailable" : access;
};
export const catalogPath = (id: string) => `${catalogsPath}/${encodeURIComponent(id)}`;
/** El listado de Formularios con lo de una carpeta: ahí se ve lo que hizo una propuesta aplicada (E26). */
const folderFormsPath = (folderId: string | undefined) => (folderId ? `${formsPath}?folder=${encodeURIComponent(folderId)}` : undefined);
/** La carpeta que creó `POST …/folders`, por su `Location`, que la propuesta guarda al aplicarse. */
const createdFolderPath = (location: string | null | undefined) =>
  folderFormsPath(/\/forms\/folders\/([^/?#]+)/.exec(location ?? "")?.[1]);
/** La ficha de una persona, en Usuarios, donde está la pestaña «Datos»; sin destino, la lista. */
const memberPath = (target: { readonly id: string } | null | undefined) =>
  target ? `/org/usuarios/${encodeURIComponent(target.id)}` : "/org/usuarios";

/**
 * La pestaña «Datos» de la ficha de un usuario (E16, FRM-Usuario-Datos): los valores de los datos de las personas, con el módulo
 * prendido y «Administrar usuarios» (`users.manage`), el permiso de cargarlos; quien solo los lee los ve en «Datos de las personas».
 */
export const formsUserDetailTabs: readonly ModuleUserDetailTab[] = [
  // «Cargar los datos de una persona» que propone el asistente (B13) se confirma en la pestaña, con lo propuesto y sin guardar.
  { value: "data", labelKey: "forms:memberData.tab", guard: businessFormsGuard((me) => me.effectivePermissions.organization.includes("users.manage")), Content: MemberDataTab,
    assistantActions: ["formpersondata.values.edit@1"] },
];

/**
 * Las acciones del asistente de Formularios (ADR 0068, §17), cada una con la pantalla de siempre, lo propuesto cargado y sin
 * guardar: cambiar las opciones de un catálogo a mano, en su editor; crear y cambiar un dato de las personas, en su diálogo de
 * «Datos de las personas», que con `?proposal=<id>` abre sobre el dato que nombra (E16); cargar los datos de una persona, en
 * la pestaña «Datos» de su ficha, que la ficha abre sola; dar de baja un formulario, en su diálogo sobre el Inicio, y
 * borrarlo, en la confirmación de la lista, que con `?proposal=<id>` abre sobre el formulario que nombra (E17); cambiar el
 * tamaño máximo de un archivo, en Configuración de Formularios (E18); y las siete de carpetas, en sus diálogos sobre el Inicio (E26).
 */
export const formsAssistantActions: readonly AssistantActionAdapter[] = [
  { action: dismissMissingFormAction, href: () => missingFormsPath },
  { action: discardDocumentAction, href: ({ target }) => target ? formDocumentReviewPath(target.id) : formDocumentsPath },
  { action: reopenDocumentAction, href: ({ target }) => target ? formDocumentReviewPath(target.id) : formDocumentsPath },
  { action: recordDocumentAction, href: ({ target }) => target ? formDocumentReviewPath(target.id) : formDocumentsPath,
    appliedHref: ({ target }) => target ? formDocumentReviewPath(target.id) : undefined },
  {
    action: "catalogoptions.edit@1",
    href: (proposal) => (proposal.target ? catalogPath(proposal.target.id) : catalogsPath),
    appliedHref: (proposal) => (proposal.target ? catalogPath(proposal.target.id) : undefined),
  },
  {
    // Un dato no tiene pantalla propia: la tarjeta aplicada lleva a la lista, y ahí se revisa una «Sin confirmar».
    action: "formpersondata.create@1",
    href: () => personDataPath,
    appliedHref: () => personDataPath,
    reviewHref: personDataPath,
  },
  {
    action: "formpersondata.edit@1",
    href: () => personDataPath,
    appliedHref: () => personDataPath,
  },
  {
    action: "formpersondata.values.edit@1",
    href: (proposal) => memberPath(proposal.target),
    appliedHref: (proposal) => (proposal.target ? memberPath(proposal.target) : undefined),
  },
  {
    // «Dar de baja «…»» (FRM-Dar-De-Baja) abre donde está la tarjeta; la tarjeta aplicada va sin enlace, como la baja de un rol.
    action: "forms.deactivate@1",
    href: () => formsPath,
    Dialog: DeactivateFormProposalDialog,
  },
  {
    // Borrado, el formulario ya no se ve: la tarjeta aplicada va sin enlace.
    action: "forms.remove@1",
    href: () => formsPath,
  },
  {
    action: recordVoidAction,
    href: (proposal) => {
      const target = proposedVoidTarget(proposal);
      return target ? formRecordFullPath(target.formId, target.recordId) : formsPath;
    },
  },
  {
    action: "forms.settings.edit@1",
    href: () => organizationFormSettingsPath,
    appliedHref: () => organizationFormSettingsPath,
  },
  {
    action: "forms.settings.edit@2",
    href: () => organizationFormSettingsPath,
    appliedHref: () => organizationFormSettingsPath,
  },
  {
    action: "formcatalogs.discard@1",
    href: (proposal) => proposal.target ? catalogPath(proposal.target.id) : catalogsPath,
  },
  {
    // «Ver la carpeta»: el listado con lo suyo. Una «Sin confirmar» se revisa en Formularios, donde está el menú de carpetas.
    action: "formfolders.create@1",
    href: () => formsPath,
    Dialog: folderProposalDialog("CreateFolderProposalDialog"),
    appliedHref: ({ appliedLocation }) => createdFolderPath(appliedLocation),
    reviewHref: formsPath,
  },
  { action: "formfolders.edit@1", href: () => formsPath, Dialog: folderProposalDialog("EditFolderProposalDialog"),
    appliedHref: ({ target }) => folderFormsPath(target?.id) },
  { action: "formfolders.move@1", href: () => formsPath, Dialog: folderProposalDialog("MoveFolderProposalDialog"),
    appliedHref: ({ target }) => folderFormsPath(target?.id) },
  // Borrada, la carpeta ya no se ve: la tarjeta aplicada va sin enlace.
  { action: "formfolders.remove@1", href: () => formsPath, Dialog: folderProposalDialog("DeleteFolderProposalDialog") },
  { action: "formfolders.forms.assign@1", href: () => formsPath, Dialog: folderProposalDialog("FolderFormsProposalDialog"),
    appliedHref: ({ target }) => folderFormsPath(target?.id) },
  { action: "forms.folders.assign@1", href: () => formsPath, Dialog: folderProposalDialog("FormFoldersProposalDialog"),
    appliedHref: ({ target }) => (target ? `${formsPath}/${encodeURIComponent(target.id)}` : undefined) },
  { action: "formcatalogs.folders.assign@1", href: () => catalogsPath, Dialog: folderProposalDialog("CatalogFoldersProposalDialog"),
    appliedHref: ({ target }) => (target ? catalogPath(target.id) : undefined) },
];

/** Avisos de Formularios en la campana. */
export const formsNotifications: readonly ModuleNotificationKind[] = [
  {
    kind: "documentsToReview",
    guard: formsGuard("formrecords.read"),
    describe: (item, t) => {
      const count = Number(item.params.count);
      return {
        text: Number.isSafeInteger(count) && count > 0 ? t("notifications:forms.documentsToReview", { count })
          : t("notifications:forms.documentsToReviewGeneric"),
        tone: "waiting",
      };
    },
  },
  {
    kind: "documentsSuggestion",
    guard: formsGuard("formrecords.read"),
    describe: (item, t) => {
      const count = Number(item.params.count);
      return {
        text: Number.isSafeInteger(count) && count > 0
          ? t("notifications:forms.documentsSuggestion", { count }) : t("notifications:forms.documentsSuggestionGeneric"),
        tone: "waiting",
      };
    },
  },
  {
    kind: "formApprovals",
    guard: formsGuard("formapprovals.decide"),
    describe: (item, t) => {
      const count = Number(item.params.count);
      const formName = typeof item.params.formName === "string" ? item.params.formName.trim() : "";
      const text = formName && Number.isSafeInteger(count) && count > 0
        ? t("notifications:forms.approvals", { count, formName })
        : t("notifications:forms.approvalsGeneric");
      return { text, tone: "waiting" };
    },
  },
  {
    kind: "ruleNoticeFailed",
    guard: formsGuard("formrules.manage"),
    describe: (item, t) => {
      const displayNumber = typeof item.params.displayNumber === "string" ? item.params.displayNumber.trim() : "";
      return {
        text: displayNumber ? t("notifications:forms.noticeFailed", { displayNumber }) : t("notifications:forms.noticeFailedGeneric"),
        tone: "failed",
      };
    },
  },
  {
    kind: "formPublicationFailed",
    describe: (item, t) => {
      const name = typeof item.params.formName === "string" ? item.params.formName.trim() : "";
      const version = typeof item.params.versionNumber === "string" ? item.params.versionNumber.trim() : "";
      const text = version !== "" && name !== ""
        ? t("notifications:forms.publicationFailed", { version, name })
        : version !== ""
          ? t("notifications:forms.publicationFailedUnnamed", { version })
          : name !== ""
            ? t("notifications:forms.publicationFailedNoVersion", { name })
            : t("notifications:forms.publicationFailedGeneric");
      return { text, tone: "failed" };
    },
  },
];

export const formsRegistration: ModuleRegistration = {
  id: "forms",
  catalogIcon: ListChecks,
  assistantProposal: {
    canAuthor: canStartAuthoring,
    Content: lazy(() => import("./assistant/ProposalCard").then((module) => ({ default: module.ProposalCard }))),
  },
  nameKey: "forms:title",
  // Los textos llegan al pedirlos (KAN-91): con import() quedan fuera de la carga pública.
  resources: {
    es: {
      forms: () => import("./locales/es/forms.json").then((texts) => texts.default),
      formsLibrary: () => import("./locales/es/formsLibrary.json").then((texts) => texts.default),
      formsTopics: () => import("./locales/es/formsTopics.json").then((texts) => texts.default),
      enums: () => import("./locales/es/enums.json").then((texts) => texts.default),
      notifications: () => import("./locales/es/notifications.json").then((texts) => texts.default),
    },
    en: {
      forms: () => import("./locales/en/forms.json").then((texts) => texts.default),
      formsLibrary: () => import("./locales/en/formsLibrary.json").then((texts) => texts.default),
      formsTopics: () => import("./locales/en/formsTopics.json").then((texts) => texts.default),
      enums: () => import("./locales/en/enums.json").then((texts) => texts.default),
      notifications: () => import("./locales/en/notifications.json").then((texts) => texts.default),
    },
  },
  permissions: { organization: formsPermissions, platform: [platformTemplatePermission] },
  notifications: formsNotifications,
  businessHome: {
    cards: [{ key: formsFeature, titleKey: "forms:title", shortKey: "forms:title", detailKey: "forms:approval.homeGroup",
      icon: FormsIcon, to: formsPath }],
    pending: [{
      kind: "formApproval", card: formsFeature, groupKey: "forms:approval.homeGroup",
      stateKey: "forms:approval.pending", actionKey: "forms:approval.homeAction", to: `${formsPath}?status=pendingApproval`,
      describe: (item) => ({ title: item.subject ?? "",
        to: item.targetId ? `${formApprovalQueuePath(item.targetId)}&abrir=primera` : formsPath }),
    }],
  },
  routes: [
    {
      access: "business",
      path: formsPath,
      guard: readFormsOrRecords,
      Page: FormsPage,
      navigation: { placement: "panel", panel: formsPanel, panelGroup: "forms", labelKey: "forms:nav.forms", icon: FormsIcon },
    },
    { access: "business", path: formDocumentsPath, guard: formsGuard("formrecords.read"), Page: FormDocumentsPage,
      navigation: { placement: "panel", panel: formsPanel, panelGroup: "forms", labelKey: "forms:documents.title", icon: FileText, Badge: DocumentBadge } },
    { access: "business", path: formDocumentsPath + "/:id/armar", guard: buildFormFromDocumentGuard, Page: BuildFormPage },
    { access: "business", path: formDocumentsPath + "/:documentId/cargar", guard: formsGuard("formrecords.read"), Page: LoadResponsePage },
    // «Nuevo formulario» abre el alta, cuyo POST pide «Diseñar formularios» (`forms.manage`), igual que «Nuevo catálogo» y «Nuevo rol».
    { access: "business", path: `${formsPath}/nuevo`, guard: formsGuard("forms.manage"), Page: FormPage },
    { access: "business", path: `${formsPath}/:id`, guard: readForms, Page: FormPage },
    { access: "business", path: `${formsPath}/:id/respuestas`, guard: readRecordsOrApprovals, Page: LoadResponsePage },
    { access: "business", path: `${formsPath}/:id/cargar`, guard: formsGuard("formrecords.create"), Page: LoadResponsePage },
    { access: "business", path: `${formsPath}/:id/respuestas/:recordId/completa`, guard: readAnyFormRecords, Page: FormRecordFullPage },
    { access: "business", path: `${formsPath}/:id/tablero`, guard: readFormRecords, Page: FormDashboardPage },
    { access: "business", path: `${formsPath}/:id/reglas`, guard: formsGuard("formrules.manage"), Page: FormRulesPage },
    { access: "business", path: `${formsPath}/:id/sugerencias`, guard: formsGuard("formsuggestions.manage"), Page: FormSuggestionsPage },
    { access: "business", path: `${formsPath}/:id/pdf`, guard: formsGuard("formrules.manage"), Page: PdfDesignPage },
    {
      access: "business",
      path: catalogsPath,
      guard: readCatalogs,
      Page: CatalogsPage,
      navigation: { placement: "panel", panel: formsPanel, panelGroup: "catalogs", labelKey: "forms:nav.catalogs", icon: CatalogsIcon },
    },
    { access: "business", path: `${catalogsPath}/nuevo`, guard: formsGuard("formcatalogs.manage"), Page: CatalogEditorPage },
    { access: "business", path: `${catalogsPath}/:id`, guard: readCatalogs, Page: CatalogEditorPage },
    {
      access: "business",
      path: templateLibraryPath,
      guard: formsGuard("forms.manage"),
      Page: TemplateLibraryPage,
      navigation: { placement: "panel", panel: formsPanel, panelGroup: "catalogs", labelKey: "forms:nav.templateLibrary", icon: BookOpen },
    },
    { access: "business", path: `${templateLibraryPath}/:id`, guard: formsGuard("forms.manage"), Page: TemplatePage },
    { access: "business", path: missingFormsPath, guard: manageMissingForms, Page: MissingFormsPage,
      navigation: { placement: "panel", panel: formsPanel, panelGroup: "catalogs", labelKey: "forms:nav.missing", icon: FileQuestion, Badge: MissingFormsBadge } },
    {
      access: "business",
      path: organizationFormSettingsPath,
      guard: readForms,
      Page: OrganizationFormSettingsPage,
      navigation: { placement: "administration", labelKey: "forms:settings.title", icon: FormsIcon },
    },
    {
      access: "platform",
      path: "/plataforma/formularios/configuracion",
      guard: (me) => me.access === "platform" && me.effectivePermissions.platform.includes("platform.settings.manage")
        ? "allowed" : "forbidden",
      Page: PlatformFormSettingsPage,
      navigation: { placement: "administration", labelKey: "forms:settings.title", panelHeading: "navigation.groups.settings", panelLabelKey: "navigation.groups.forms", icon: FormsIcon },
    },
    // «Datos de las personas» (E16): en Administración, con su permiso y la feature; los valores de cada persona se cargan en su ficha.
    {
      access: "business",
      path: personDataPath,
      guard: formsGuard("formpersondata.manage"),
      Page: PersonDataPage,
      navigation: { placement: "administration", labelKey: "forms:nav.personData", icon: IdCard },
    },
    ...platformTemplateRoutes,
  ],
  userDetailTabs: formsUserDetailTabs,
  assistantActions: formsAssistantActions,
  sidebarExtension: {
    access: "business",
    guard: readFormsOrRecords,
    SidebarSection: FormsFolderSidebarSection,
    Panel: FormsFolderPanel,
    MoreSection: FormsFolderMoreSection,
  },
};
