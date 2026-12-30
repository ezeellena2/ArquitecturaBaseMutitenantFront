/** Hooks neutrales para consultar rutas, textos, tarjetas y paneles que aportan los módulos habilitados. */
import { createContext, useContext, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useCurrentUser } from "@/auth/useCurrentUser";
import type { Access } from "@/tenancy/access";
import type { MeResponse } from "@/shared/api/types";
import type { ModuleRegistration } from "./types";

export const ModuleRegistryContext = createContext<readonly ModuleRegistration[]>([]);
export const useModuleRegistry = () => useContext(ModuleRegistryContext);

export function useModuleAssistantProposal() {
  const registry = useModuleRegistry();
  const { data: me } = useCurrentUser();
  const proposal = me?.access === "business" ? registry.find((module) => module.assistantProposal)?.assistantProposal : undefined;
  return { Content: proposal?.Content, allowAuthoring: !!(proposal && me && proposal.canAuthor(me)) };
}

/** Los textos de los módulos instalados, cuyo namespace es su id (`whatsapp`, `forms`, `assistant`). El marco privado los
 *  pide antes de pintar: el menú, Más, las migas, el Inicio, Usuarios y Plataforma traducen claves de los módulos con la
 *  clave en una variable (`labelKey`, `titleKey`, `nameKey`), sin declarar su namespace. Con Suspense espera a que
 *  lleguen, también si cada módulo los carga bajo demanda, y desde ahí i18n los vuelve a cargar en cada cambio de idioma. */
export function useModuleTexts(): void {
  const registry = useModuleRegistry();
  const namespaces = useMemo(() => registry.map((module) => module.id), [registry]);
  useTranslation(namespaces);
}

export function useModuleHome(access: Access) {
  const registry = useModuleRegistry();
  const { data: me } = useCurrentUser();
  return me?.access === access ? registry.find((module) => module.home?.guard(me) === "allowed")?.home : undefined;
}

/** Las acciones que los módulos suman a la banda de una pantalla del núcleo, ya filtradas por su guarda. */
export function useModulePageActions(page: "users" | "notifications") {
  const registry = useModuleRegistry();
  const { data: me } = useCurrentUser();
  return me ? registry.flatMap((module) => module.pageActions?.[page] ?? []).filter((action) => action.guard(me) === "allowed") : [];
}

/** Las pestañas que los módulos suman a la ficha de un usuario, ya filtradas por su guarda. */
export function useModuleUserDetailTabs() {
  const registry = useModuleRegistry();
  const { data: me } = useCurrentUser();
  return me ? registry.flatMap((module) => module.userDetailTabs ?? []).filter((tab) => tab.guard(me) === "allowed") : [];
}

/** Las partes que los módulos suman a Plataforma › Configuración, ya filtradas por su guarda, cada una con su clave. */
export function useModulePlatformSettings() {
  const registry = useModuleRegistry();
  const { data: me } = useCurrentUser();
  return me ? registry.flatMap((module) => (module.platformSettings ?? []).map((part, index) => ({ ...part, nameKey: module.nameKey, key: `${module.id}:${index}` })))
    .filter((part) => part.guard(me) === "allowed") : [];
}

/** Lo que los módulos suman al Inicio de la organización: sus tarjetas y sus tipos de «Para resolver». */
export function useModuleBusinessHome() {
  const registry = useModuleRegistry();
  return {
    cards: registry.flatMap((module) => module.businessHome?.cards ?? []),
    pending: registry.flatMap((module) => module.businessHome?.pending ?? []),
  };
}

/** Los módulos aportan zonas que se pueden administrar aunque el usuario no vea los datos generales. */
export function organizationSettingsParts(registry: readonly ModuleRegistration[], me: MeResponse | undefined) {
  return me?.access === "business" ? registry.flatMap(({ id, organizationSettings }) =>
    organizationSettings?.guard(me) === "allowed" ? [{ id, Content: organizationSettings.Content, me }] : []) : [];
}

export function useModuleOrganizationSettings() {
  const registry = useModuleRegistry();
  const { data: me } = useCurrentUser();
  return organizationSettingsParts(registry, me);
}

/** Las pestañas que el operador puede abrir por los permisos de cada módulo. */
export function useModulePlatformOrganizationTabs() {
  const registry = useModuleRegistry();
  const { data: me } = useCurrentUser();
  return me?.access === "platform" ? registry.flatMap((module) =>
    (module.platformOrganizationTabs ?? []).flatMap((tab) => tab.guard(me) === "allowed" ? [{ ...tab, moduleId: module.id, me }] : [])) : [];
}

/** Secciones dinámicas que los módulos suman al menú lateral y a «Más» en el acceso activo. */
export function useModuleSidebarExtensions(access: Access | undefined) {
  const registry = useModuleRegistry();
  const { data: me } = useCurrentUser();
  if (!access || !me || me.access !== access) return [];
  return registry.flatMap((module) => {
    const ext = module.sidebarExtension;
    return ext && ext.access === access && ext.guard(me) === "allowed"
      ? [{ id: module.id, me, ...ext }]
      : [];
  });
}

/** Panel contextual registrado por un módulo para la barra privada cuando el usuario tiene acceso vigente. */
export function useModuleSidePanel(access: Access | undefined) {
  const registry = useModuleRegistry();
  const { data: me } = useCurrentUser();
  if (!access || !me || me.access !== access) return undefined;
  const entry = registry.find((module) => module.sidePanel?.guard(me) === "allowed");
  return entry?.sidePanel ? { id: entry.id, me, ...entry.sidePanel } : undefined;
}
