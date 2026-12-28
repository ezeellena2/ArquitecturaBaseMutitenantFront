/** Registra las rutas y accesos de Integraciones para poder retirar el módulo sin cambiar el núcleo. */
import { Link2 } from "lucide-react";
import { lazy } from "react";
import type { ModuleGuard, ModuleRegistration } from "@/shared/modules/types";
import { integrationConnectPath, integrationDetailRoute, integrationListPath, newCredentialPath } from "./paths";

export const integrationAccess: ModuleGuard = (me) => {
  if (me.access !== "business") return "forbidden";
  if (!me.features.includes("integrations")) return "unavailable";
  return me.effectivePermissions.organization.includes("integrations.manage") ? "allowed" : "forbidden";
};

const PlatformTab = lazy(() => import("./pages/PlatformIntegrationTab").then((module) => ({ default: module.PlatformIntegrationTab })));
const platformAccess: ModuleGuard = (me) => me.access === "platform"
  && me.effectivePermissions.platform.some((permission) => permission === "platform.integrations.read" || permission === "platform.integrations.manage")
  ? "allowed" : "forbidden";

const SettingsSection = lazy(() => import("./pages/OrganizationIntegrationSettings").then((module) => ({ default: module.OrganizationIntegrationSettings })));
const ListPage = lazy(() => import("./pages/OrganizationIntegrationSettings").then((module) => ({ default: module.OrganizationIntegrationListPage })));
const CreatePage = lazy(() => import("./pages/IntegrationCreatePage").then((module) => ({ default: module.IntegrationCreatePage })));
const DetailPage = lazy(() => import("./pages/IntegrationDetailPage").then((module) => ({ default: module.IntegrationDetailPage })));
const ConnectPage = lazy(() => import("./pages/IntegrationConnectPage").then((module) => ({ default: module.IntegrationConnectPage })));

export const integrationsRegistration: ModuleRegistration = {
  id: "integrations",
  catalogIcon: Link2,
  nameKey: "integrations:title",
  resources: {
    es: { integrations: () => import("./locales/es/integrations.json").then((module) => module.default), enums: () => import("./locales/es/enums.json").then((module) => module.default) },
    en: { integrations: () => import("./locales/en/integrations.json").then((module) => module.default), enums: () => import("./locales/en/enums.json").then((module) => module.default) },
  },
  permissions: { organization: ["integrations.manage"], platform: ["platform.integrations.read", "platform.integrations.manage"] },
  organizationSettings: { guard: integrationAccess, Content: SettingsSection },
  platformOrganizationTabs: [{ value: "integrations", labelKey: "integrations:title", guard: platformAccess, Content: PlatformTab }],
  notifications: [{
    kind: "integrationCredentialExpiring",
    guard: integrationAccess,
    describe: ({ params }, t, formatDate) => {
      const name = typeof params.name === "string" ? params.name : undefined;
      const expiresAt = typeof params.expiresAtUtc === "string" ? params.expiresAtUtc : undefined;
      return { tone: "waiting", text: name && expiresAt
        ? t("integrations:notifications.expiring", { name, date: formatDate(expiresAt) })
        : t("integrations:notifications.expiringGeneric") };
    },
  }],
  routes: [
    { access: "business", path: integrationListPath, guard: integrationAccess, Page: ListPage },
    { access: "business", path: newCredentialPath, guard: integrationAccess, Page: CreatePage },
    { access: "business", path: integrationConnectPath, guard: integrationAccess, Page: ConnectPage },
    { access: "business", path: integrationDetailRoute, guard: integrationAccess, Page: DetailPage },
  ],
};
