import { House, Sun } from "lucide-react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { useProfiles } from "@/tenancy/useProfiles";
import { activeOrganization, homeOf } from "@/tenancy/access";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useModuleRegistry } from "@/shared/modules/useModules";
import { AssistantProposalDialog } from "@/shared/assistant-actions";
import { HomeDate } from "@/shared/ui/app/HomeDate";
import { Page } from "@/shared/ui/Page";
import { moduleLinkPath } from "../lib/assistantLinks";
import { AssistantHome } from "./AssistantHome";
import { AssistantPhonePage } from "./AssistantPhonePage";

/** Adaptador del registro: el cambio de perfil conserva el recorrido OIDC del núcleo. */
function RegisteredAssistant({ me, phone, ...content }: ModuleContentProps & { phone: boolean }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const { profiles, status } = useProfiles();
  const registry = useModuleRegistry();
  const configurationPath = me.access === "platform" ? "/plataforma/asistente/configuracion" : "/org/asistente/configuracion";
  const configurationAvailable = registry.some((module) => module.routes.some((route) => route.path === configurationPath && route.access === me.access && route.guard(me) === "allowed"));
  const usagePath = me.access === "platform" ? "/plataforma/asistente/uso" : "/org/asistente/uso";
  // Una pantalla de un módulo se abre solo si su ruta está registrada y permitida: el módulo instalado y prendido (forms, uso).
  const routeAllowed = (path: string) => registry.some((module) => module.routes.some((route) => route.path === path && route.access === me.access && route.guard(me) === "allowed"));
  const usageAvailable = routeAllowed(usagePath);
  const permissions = me.access === "platform" ? me.effectivePermissions.platform : me.effectivePermissions.organization;
  const Page = phone ? AssistantPhonePage : AssistantHome;
  if (status) return <div className="fixed inset-0 z-[100]">{status}</div>;
  return <Page {...content} enabled scope={{ access: me.access, userId: me.id, tenantId: me.activeTenantId ?? null }}
    onUnavailable={content.onUnavailable ?? (() => { void client.invalidateQueries({ queryKey: currentUserQueryKey }); void navigate(homeOf(me.access), { replace: true }); })}
    organizationName={activeOrganization(me)?.name} hasPermission={(permission) => permissions.includes(permission)}
    canOpenLink={(routeKey) => { const path = moduleLinkPath(routeKey); return path === null || routeAllowed(path); }}
    organizationIds={me.access === "consumer" ? me.organizations.map((organization) => organization.id) : undefined}
    organizationNames={me.access === "consumer" ? Object.fromEntries(me.organizations.map((organization) => [organization.id, organization.name])) : undefined}
    onOpenOrganization={me.access === "consumer" ? (id) => profiles.find((profile) => profile.key === id)?.select() : undefined}
    onConfigure={configurationAvailable ? () => navigate(configurationPath) : undefined}
    onUsage={usageAvailable ? () => navigate(usagePath) : undefined}
    onPrivacy={() => navigate("/privacidad")} />;
}

/**
 * El Inicio con el Asistente (F034 y F054): la portada de siempre y la conversación debajo. Con una conversación abierta, la
 * portada le deja su lugar al hilo; el título de la pantalla queda para el lector.
 */
export function RegisteredAssistantHome(props: ModuleContentProps) {
  const { t } = useTranslation(["common", "home"]);
  const { access, firstName } = props.me;
  const name = firstName?.trim();
  const personal = access === "consumer";
  const place = access === "platform" ? t("navigation.platform") : activeOrganization(props.me)?.name;
  // Personal conserva la suya: «Inicio» con el saludo debajo.
  const greeting = personal ? name ? t("home:greeting", { name }) : t("home:greetingUnnamed")
    : name ? t("home:organizationGreeting", { name }) : t("home:organizationGreetingUnnamed");
  return <div className="flex h-full min-h-0 flex-col has-[[data-slot=assistant-conversation]]:[&>[data-slot=page-cover]]:sr-only">
    <Page title={personal ? t("home.title") : greeting} cover={{ leading: personal ? <House className="size-5" /> : <Sun className="size-5" /> }}
      summary={personal ? greeting : <>{place ? <>{place}{" · "}</> : null}<HomeDate /></>}
      bodyClassName="flex min-h-0 flex-1 flex-col px-4 pt-4 lg:px-6"><RegisteredAssistant {...props} phone={false} /></Page></div>;
}

/** En el teléfono, el diálogo de una propuesta abre sobre el asistente, donde está su tarjeta (M-Usuarios-Invitar-Propuesta). */
export function RegisteredAssistantPhone(props: ModuleContentProps) {
  return <><RegisteredAssistant {...props} phone />{props.me.access === "business" ? <AssistantProposalDialog /> : null}</>;
}
