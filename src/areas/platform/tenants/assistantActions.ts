import type { AssistantActionAdapter } from "@/shared/assistant-actions";

const organizationHref = (proposal: { readonly target?: { readonly id: string } | null }) =>
  proposal.target ? `/plataforma/organizaciones/${encodeURIComponent(proposal.target.id)}` : "/plataforma/organizaciones";

/**
 * Los cambios de estado de una organización que el Asistente le prepara a un operador (ADR 0068): cada uno abre la ficha con su
 * confirmación de siempre (`OrganizationPage`), con el motivo vacío. Guarda la ruta de la ficha, con el segundo factor.
 */
export const tenantsAssistantActions: readonly AssistantActionAdapter[] = [
  { action: "tenants.approve@1", href: organizationHref, appliedHref: organizationHref },
  { action: "tenants.reject@1", href: organizationHref, appliedHref: organizationHref },
  { action: "tenants.suspend@1", href: organizationHref, appliedHref: organizationHref },
  { action: "tenants.reactivate@1", href: organizationHref, appliedHref: organizationHref },
  { action: "tenants.close@1", href: organizationHref, appliedHref: organizationHref },
];
