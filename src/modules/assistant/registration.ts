/** Registro declarativo del módulo Asistente en el núcleo (rutas, Inicio, panel contextual, configuración y uso). */
import { lazy } from "react";
import { Sparkles } from "lucide-react";
import type { MeResponse } from "@/shared/api/types";
import { hasAssistantScreen } from "@/shared/assistant-context";
import type { ModuleAccess, ModuleRegistration } from "@/shared/modules/types";

/** Política del módulo: no consulta State y no amplía el catálogo del núcleo. */
export function assistantAccess(me: MeResponse, action: "chat" | "configure" | "usage"): ModuleAccess {
  if (me.access === "platform") {
    const capability = me.moduleCapabilities?.find((item) => item.key === "assistant");
    if (!capability) return "unavailable";
    if (action === "configure") return capability.canConfigure ? "allowed" : "forbidden";
    if (action === "usage") return capability.canReadUsage ? "allowed" : "forbidden";
    if (!me.effectivePermissions.platform.includes("platform.assistant.use")) return "forbidden";
    return capability.available ? "allowed" : "unavailable";
  }
  if (!me.features.includes("assistant")) return "unavailable";
  if (me.access === "consumer") return action === "chat" ? "allowed" : "unavailable";
  return me.effectivePermissions.organization.includes(action === "chat" ? "assistant.use" : "assistant.configure") ? "allowed" : "forbidden";
}

const Home = lazy(() => import("./pages/RegisteredAssistant").then((module) => ({ default: module.RegisteredAssistantHome })));
const Phone = lazy(() => import("./pages/RegisteredAssistant").then((module) => ({ default: module.RegisteredAssistantPhone })));
const Panel = lazy(() => import("./panel/AssistantPanel").then((module) => ({ default: module.AssistantPanel })));
const chat = (me: MeResponse) => assistantAccess(me, "chat");
const Capabilities = lazy(() => import("./pages/AssistantCapabilitiesPage").then((module) => ({ default: module.AssistantCapabilitiesPage })));
const Catalog = lazy(() => import("./pages/AssistantCapabilitiesPage").then((module) => ({ default: module.PlatformAssistantCatalogPage })));
const catalog = (me: MeResponse): ModuleAccess => me.access !== "platform" ? "forbidden"
  : !me.moduleCapabilities?.some((item) => item.key === "assistant") ? "unavailable"
  : me.effectivePermissions.platform.includes("platform.assistant.read") ? "allowed" : "forbidden";
export const assistantPolicyAccess = (me: MeResponse): ModuleAccess => me.access !== "platform" ? "forbidden"
  : !me.moduleCapabilities?.some((item) => item.key === "assistant") ? "unavailable"
  : me.effectivePermissions.platform.includes("platform.tenants.read") ? "allowed" : "forbidden";
const OrganizationPolicy = lazy(() => import("./policy/OrganizationAssistantPolicy").then((module) => ({ default: module.OrganizationAssistantPolicy })));
const configure = (me: MeResponse) => assistantAccess(me, "configure");
const OrganizationSettings = lazy(() => import("./settings/OrganizationAssistantSettingsPage").then((module) => ({ default: module.OrganizationAssistantSettingsPage })));
const PlatformSettings = lazy(() => import("./settings/PlatformAssistantSettingsPage").then((module) => ({ default: module.PlatformAssistantSettingsPage })));
const usage = (me: MeResponse) => assistantAccess(me, "usage");
const OrganizationUsage = lazy(() => import("./usage/OrganizationAssistantUsagePage").then((module) => ({ default: module.OrganizationAssistantUsagePage })));
const PlatformUsage = lazy(() => import("./usage/PlatformAssistantUsagePage").then((module) => ({ default: module.PlatformAssistantUsagePage })));
/** «Conversaciones del Inicio» en «Privacidad y retención» de Plataforma › Configuración (Config-Plat-Base2, 272). */
const RetentionPart = lazy(() => import("./settings/PlatformAssistantRetentionPart").then((module) => ({ default: module.PlatformAssistantRetentionPart })));
const retentionGuard = (me: MeResponse): ModuleAccess => me.access === "platform" ? configure(me) : "forbidden";
const settingsNavigation = { labelKey: "assistant:settings.title", icon: Sparkles, placement: "administration" as const, section: { labelKey: "assistant:title", icon: Sparkles } };

// El arnés pide los fixtures; el optimizador de la app no necesita recorrer sus dependencias.
const loadFixtures = async () => {
  const fixturePath = "./test/etapa8bVisualFixtures.ts";
  const fixtures: typeof import("./test/etapa8bVisualFixtures") = await import(/* @vite-ignore */ fixturePath);
  return {
    scenario: (board: string, state: string) => fixtures.chatScenario(board, state) ?? fixtures.configurationScenario(board, state) ?? fixtures.usageScenario(board, state),
  };
};

export const assistantRegistration: ModuleRegistration = {
  id: "assistant",
  catalogIcon: Sparkles,
  // Los textos llegan al pedirlos (KAN-91): con import() quedan fuera de la carga pública.
  resources: {
    es: { assistant: () => import("./locales/es/assistant.json").then((texts) => texts.default), enums: () => import("./locales/es/enums.json").then((texts) => texts.default) },
    en: { assistant: () => import("./locales/en/assistant.json").then((texts) => texts.default), enums: () => import("./locales/en/enums.json").then((texts) => texts.default) },
  },
  fixtures: import.meta.env.DEV ? loadFixtures : undefined,
  permissions: {
    organization: ["assistant.use", "assistant.configure"],
    platform: ["platform.assistant.use", "platform.assistant.configure", "platform.assistant.read"],
  },
  organizationUi: { nameKey: "assistant:title", guard: assistantPolicyAccess, Content: OrganizationPolicy },
  home: { guard: chat, Content: Home },
  sidePanel: { guard: chat, matchesRoute: hasAssistantScreen, icon: Sparkles, labelKey: "assistant:title", buttonLabelKey: "assistant:panel.open", Content: Panel },
  platformSettings: [{ placement: "privacy", guard: retentionGuard, Part: RetentionPart }],
  routes: [
    { access: "business", path: "/org/asistente/configuracion", guard: configure, Page: OrganizationSettings, navigation: settingsNavigation },
    { access: "platform", path: "/plataforma/asistente/configuracion", guard: configure, Page: PlatformSettings, navigation: settingsNavigation },
    { access: "business", path: "/org/asistente/uso", guard: usage, Page: OrganizationUsage, navigation: { ...settingsNavigation, labelKey: "assistant:usage.title" } },
    { access: "platform", path: "/plataforma/asistente/uso", guard: usage, Page: PlatformUsage, navigation: { ...settingsNavigation, labelKey: "assistant:usage.title" } },
    { access: "consumer", path: "/asistente/capacidades", guard: chat, Page: Capabilities },
    { access: "business", path: "/org/asistente/capacidades", guard: chat, Page: Capabilities },
    { access: "platform", path: "/plataforma/asistente/capacidades", guard: chat, Page: Capabilities },
    { access: "platform", path: "/plataforma/asistente/catalogo", guard: catalog, Page: Catalog, navigation: { ...settingsNavigation, labelKey: "assistant:capabilities.navigation" } },
    { access: "consumer", path: "/asistente", guard: chat, Page: Phone, navigation: { labelKey: "assistant:title", icon: Sparkles, placement: "phone" } },
    { access: "business", path: "/org/asistente", guard: chat, Page: Phone, navigation: { labelKey: "assistant:title", icon: Sparkles, placement: "phone" } },
    { access: "platform", path: "/plataforma/asistente", guard: chat, Page: Phone, navigation: { labelKey: "assistant:title", icon: Sparkles, placement: "phone" } },
  ],
};
