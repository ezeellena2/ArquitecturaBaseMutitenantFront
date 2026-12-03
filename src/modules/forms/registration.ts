import { lazy } from "react";
import type { AssistantActionAdapter } from "@/shared/assistant-actions";
import type { ModuleGuard, ModuleNavigationPanel, ModuleNotificationKind, ModuleRegistration } from "@/shared/modules/types";
import { CatalogsIcon, FormsIcon } from "./components/icons";

/** La llave del módulo por organización (`[FeatureGate("forms")]`): apagada, las rutas son un 404. */
export const formsFeature = "forms";

/**
 * Los siete permisos de la organización del módulo (E12 y E14): «Diseñar formularios» y «Publicar formularios» incluyen
 * «Ver formularios», y «Administrar catálogos» incluye «Ver catálogos» (decisión 260).
 */
export const formsPermissions = [
  "forms.read",
  "forms.manage",
  "forms.publish",
  "formrecords.create",
  "formrecords.read",
  "formcatalogs.read",
  "formcatalogs.manage",
] as const;
export type FormsPermission = (typeof formsPermissions)[number];

/** Una pantalla de Formularios o Catálogos: Empresa, el módulo prendido y el permiso efectivo, nunca roles. */
export function formsGuard(permission: FormsPermission): ModuleGuard {
  return (me) =>
    me.access !== "business" ? "forbidden"
      : !me.features.includes(formsFeature) ? "unavailable"
        : me.effectivePermissions.organization.includes(permission) ? "allowed" : "forbidden";
}

export const catalogsGuard = formsGuard;

/// El panel «Gestión de formularios» (34, 78, 79 y 275): dos grupos separados por una línea sin título, «Formularios» arriba y «Catálogos» abajo.
export const formsPanel: ModuleNavigationPanel = { labelKey: "forms:nav.management", icon: FormsIcon };

/** El listado de formularios y adonde vuelve cada ficha. */
export const formsPath = "/org/formularios";
/** El listado de catálogos y adonde vuelve su editor. */
export const catalogsPath = "/org/formularios/catalogos";

const FormsPage = lazy(() => import("./pages/FormsPage").then((module) => ({ default: module.FormsPage })));
const FormPage = lazy(() => import("./pages/FormPage").then((module) => ({ default: module.FormPage })));
const CatalogsPage = lazy(() => import("./pages/CatalogsPage").then((module) => ({ default: module.CatalogsPage })));
const CatalogEditorPage = lazy(() => import("./pages/CatalogEditorPage").then((module) => ({ default: module.CatalogEditorPage })));

const readForms = formsGuard("forms.read");
const readCatalogs = formsGuard("formcatalogs.read");
const catalogPath = (id: string) => `${catalogsPath}/${encodeURIComponent(id)}`;

/**
 * Las acciones del asistente de Formularios (ADR 0068, §17): cambiar las opciones de un catálogo a mano se confirma en su
 * editor, con lo propuesto cargado y sin guardar, y la tarjeta aplicada lleva al catálogo.
 */
export const formsAssistantActions: readonly AssistantActionAdapter[] = [
  {
    action: "catalogoptions.edit@1",
    href: (proposal) => (proposal.target ? catalogPath(proposal.target.id) : catalogsPath),
    appliedHref: (proposal) => (proposal.target ? catalogPath(proposal.target.id) : undefined),
  },
];

/** Campana-14 y M-Campana-14: el aviso cuando WhatsApp rechaza una publicación (a quien tiene `forms.publish`). */
export const formsNotifications: readonly ModuleNotificationKind[] = [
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
  nameKey: "forms:title",
  // Los textos llegan al pedirlos (KAN-91): con import() quedan fuera de la carga pública.
  resources: {
    es: {
      forms: () => import("./locales/es/forms.json").then((texts) => texts.default),
      enums: () => import("./locales/es/enums.json").then((texts) => texts.default),
      notifications: () => import("./locales/es/notifications.json").then((texts) => texts.default),
    },
    en: {
      forms: () => import("./locales/en/forms.json").then((texts) => texts.default),
      enums: () => import("./locales/en/enums.json").then((texts) => texts.default),
      notifications: () => import("./locales/en/notifications.json").then((texts) => texts.default),
    },
  },
  permissions: { organization: formsPermissions, platform: [] },
  notifications: formsNotifications,
  routes: [
    {
      access: "business",
      path: formsPath,
      guard: readForms,
      Page: FormsPage,
      navigation: { placement: "panel", panel: formsPanel, panelGroup: "forms", labelKey: "forms:nav.forms", icon: FormsIcon },
    },
    // «Nuevo formulario» abre el alta, cuyo POST pide «Diseñar formularios» (`forms.manage`), igual que «Nuevo catálogo» y «Nuevo rol».
    { access: "business", path: `${formsPath}/nuevo`, guard: formsGuard("forms.manage"), Page: FormPage },
    { access: "business", path: `${formsPath}/:id`, guard: readForms, Page: FormPage },
    {
      access: "business",
      path: catalogsPath,
      guard: readCatalogs,
      Page: CatalogsPage,
      navigation: { placement: "panel", panel: formsPanel, panelGroup: "catalogs", labelKey: "forms:nav.catalogs", icon: CatalogsIcon },
    },
    { access: "business", path: `${catalogsPath}/nuevo`, guard: formsGuard("formcatalogs.manage"), Page: CatalogEditorPage },
    { access: "business", path: `${catalogsPath}/:id`, guard: readCatalogs, Page: CatalogEditorPage },
  ],
  assistantActions: formsAssistantActions,
};
