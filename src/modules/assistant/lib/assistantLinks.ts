/** Convierte los enlaces que devuelve la IA en pantallas de la app: solo las conocidas, con permiso y con un identificador válido. */
import { toSearch } from "@/shared/api/toSearch";
import type { AssistantLinkResponse, AssistantRouteKey } from "@/modules/assistant/api/types";
import { isUuid } from "@/shared/lib/uuid";
import { homeOf } from "@/tenancy/access";
import type { AssistantScope } from "../api/assistant";

/** T11 entrega permisos del acceso actual; ninguna URL del proveedor se acepta. */
export interface AssistantLinkContext {
  scope: AssistantScope;
  hasPermission: (permission: string) => boolean;
  organizationIds?: readonly string[];
  /** Nombres de /api/me, nunca etiquetas suministradas por el modelo. */
  organizationNames?: Readonly<Record<string, string>>;
  onOpenOrganization?: (id: string) => void;
}

/**
 * Cada enlace con su acceso, su permiso y su pantalla; `module`, si la pantalla la presta un módulo (puede estar apagado), y
 * `label`, el texto cuando `links.<routeKey>` ya agrupa los de sus pantallas hijas (`business.forms`).
 */
// La ficha de una respuesta requiere dos ids. Su adaptador toma ambos de la propuesta sellada.
type RoutableRouteKey = Exclude<AssistantRouteKey, "business.forms.records">;
const topicAndAgentRoutes = {
  "business.whatsapp.agent": { access: "business", path: "/org/whatsapp/asistentes", permission: "whatsapp.manage", module: true, query: { principal: "1" } },
  "business.whatsapp.agents": { access: "business", path: "/org/whatsapp/asistentes", permission: "whatsapp.manage", module: true },
  "business.whatsapp.agentDetails": { access: "business", path: "/org/whatsapp/asistentes", permission: "whatsapp.manage", module: true },
  "business.whatsapp.teams": { access: "business", path: "/org/whatsapp/equipos", permission: "whatsapp.manage", module: true },
  "business.whatsapp.attention": { access: "business", path: "/org/whatsapp/asistentes", permission: "whatsapp.manage", module: true, query: { tab: "atencion" } },
  "business.whatsapp.unanswered": { access: "business", path: "/org/whatsapp/preguntas", permission: "whatsapp.manage", module: true },
  "business.forms.missing": { access: "business", path: "/org/formularios/faltan", permission: "forms.manage", module: true },
} as const;
const routes: Record<RoutableRouteKey, { access: AssistantScope["access"]; path: string; permission?: string; id?: keyof AssistantLinkResponse["parameters"];
  module?: true; label?: string; query?: Readonly<Record<string, string>> }> = {
  ...topicAndAgentRoutes,
  "business.users": { access: "business", path: "/org/usuarios", permission: "users.read", id: "userId" },
  "business.roles": { access: "business", path: "/org/roles", permission: "roles.read", id: "roleId" },
  "business.companies": { access: "business", path: "/org/empresas", permission: "companies.read", id: "companyId" },
  "business.audit": { access: "business", path: "/org/auditoria", permission: "audit.read" },
  "business.home": { access: "business", path: homeOf("business") },
  "business.forms": { access: "business", path: "/org/formularios", permission: "forms.read", module: true, label: "links.business.forms.list" },
  "business.forms.documents": { access: "business", path: "/org/formularios/documentos", permission: "formrecords.read", module: true },
  "business.forms.catalogs": { access: "business", path: "/org/formularios/catalogos", permission: "formcatalogs.read", module: true },
  "business.forms.persondata": { access: "business", path: "/org/datos-de-las-personas", permission: "formpersondata.manage", module: true },
  "business.forms.settings": { access: "business", path: "/org/formularios/configuracion", permission: "forms.read", module: true },
  "platform.organizations": { access: "platform", path: "/plataforma/organizaciones", permission: "platform.tenants.read", id: "tenantId" },
  "platform.accounts": { access: "platform", path: "/plataforma/cuentas", permission: "platform.accounts.read", id: "userId" },
  "platform.recoveries": { access: "platform", path: "/plataforma/recuperaciones", permission: "platform.recoveries.manage" },
  "platform.audit": { access: "platform", path: "/plataforma/auditoria", permission: "platform.audit.read" },
  "platform.assistant.usage": { access: "platform", path: "/plataforma/asistente/uso", permission: "platform.assistant.read", module: true },
  "personal.account": { access: "consumer", path: "/cuenta" },
  "personal.organizations": { access: "consumer", path: "/" },
};
const isRoutable = (key: AssistantRouteKey): key is RoutableRouteKey => Object.hasOwn(routes, key);
/**
 * La pantalla de un enlace que presta un módulo, o `null` si es del núcleo: quien abre el hilo comprueba que la ruta esté
 * registrada y permitida (el módulo instalado y prendido para la organización, accesos-y-permisos), no solo el permiso.
 */
export function moduleLinkPath(routeKey: AssistantRouteKey): string | null {
  return isRoutable(routeKey) && routes[routeKey].module ? routes[routeKey].path : null;
}

export function resolveAssistantLink(link: AssistantLinkResponse, context: AssistantLinkContext): { to?: string; organizationId?: string; organizationName?: string; labelKey: string } | null {
  if (!isRoutable(link.routeKey)) return null;
  const route = routes[link.routeKey];
  if (route.access !== context.scope.access || route.permission && !context.hasPermission(route.permission)) return null;
  if (link.routeKey === "personal.organizations") {
    const tenantId = link.parameters.tenantId;
    const name = tenantId ? context.organizationNames?.[tenantId] : undefined;
    return isUuid(tenantId) && context.organizationIds?.includes(tenantId) && context.onOpenOrganization
      ? { organizationId: tenantId, ...(name ? { organizationName: name } : {}), labelKey: name ? "links.personal.organization" : "links.personal.organizations" } : null;
  }
  const id = route.id ? link.parameters[route.id] : null;
  if (id && !isUuid(id)) return null;
  const query: Record<string, string | number> = { ...route.query };
  if (!id && link.routeKey !== "business.forms.documents") {
    const status = link.query.status;
    if (link.routeKey === "business.users" && status) query.state = status === "Pending" ? "Invited" : status;
    if (link.routeKey === "platform.organizations" && status) query.status = status === "Pending" ? "PendingApproval" : status;
    if (link.routeKey === "platform.recoveries" && status) query.status = status;
    if (link.query.search) query.search = link.query.search;
    for (const key of ["page", "pageSize"] as const) {
      const value = link.query[key];
      if (value != null && Number.isSafeInteger(value) && value > 0) query[key] = value;
    }
  }
  return { to: `${route.path}${id ? `/${encodeURIComponent(id)}` : ""}${toSearch(query, true)}`, labelKey: route.label ?? `links.${link.routeKey}` };
}
