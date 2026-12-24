import { lazy } from "react";
import type { ModuleGuard, ModuleRoute } from "@/shared/modules/types";
import { FormsIcon } from "./components/icons";

export const platformTemplatePermission = "platform.formtemplates.manage";

export const platformTemplateListPath = "/plataforma/formularios";
export const platformTemplateCategoriesPath = platformTemplateListPath + "/categorias";
export const platformTemplatePath = (id: string) => platformTemplateListPath + "/" + encodeURIComponent(id);
export const platformTemplateCatalogPath = (id: string, catalogRef: string) => platformTemplatePath(id) + "/catalogos/" + encodeURIComponent(catalogRef);
export const platformTemplatePdfPath = (id: string) => platformTemplatePath(id) + "/pdf";

const Library = lazy(() => import("./pages/PlatformTemplatesPage").then((page) => ({ default: page.PlatformTemplatesPage })));
const Categories = lazy(() => import("./pages/PlatformTemplateCategoriesPage").then((page) => ({ default: page.PlatformTemplateCategoriesPage })));
const Template = lazy(() => import("./pages/PlatformTemplatePage").then((page) => ({ default: page.PlatformTemplatePage })));
const guard: ModuleGuard = (me) => me.access === "platform" && me.effectivePermissions.platform.includes(platformTemplatePermission)
  ? "allowed" : "forbidden";
const section = { labelKey: "forms:nav.forms", icon: FormsIcon };

export const platformTemplateRoutes: readonly ModuleRoute[] = [
  { access: "platform", guard, path: platformTemplateListPath, Page: Library,
    navigation: { placement: "administration", section, labelKey: "forms:nav.templateLibrary", icon: FormsIcon } },
  { access: "platform", guard, path: platformTemplateCategoriesPath, Page: Categories,
    navigation: { placement: "administration", section, labelKey: "forms:nav.templateCategories", icon: FormsIcon } },
  { access: "platform", guard, path: platformTemplateListPath + "/:id", Page: Template },
  { access: "platform", guard, path: platformTemplateListPath + "/:id/catalogos/:catalogRef", Page: Template },
  { access: "platform", guard, path: platformTemplateListPath + "/:id/pdf", Page: Template },
];
