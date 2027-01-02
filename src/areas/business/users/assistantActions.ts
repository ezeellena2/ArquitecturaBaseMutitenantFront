import { lazy } from "react";
import type { AssistantActionAdapter } from "@/shared/assistant-actions";
import { homeOf } from "@/tenancy/access";

const InviteUserProposalDialog = lazy(() =>
  import("./components/InviteUserDialog").then((module) => ({ default: module.InviteUserProposalDialog })),
);

const ResendInvitationProposalDialog = lazy(() =>
  import("./components/AccessProposals").then((module) => ({ default: module.ResendInvitationProposalDialog })),
);

const usersPath = "/org/usuarios";
const memberPath = (target: { readonly id: string } | null | undefined) => (target ? `${usersPath}/${encodeURIComponent(target.id)}` : usersPath);

/**
 * Las acciones de Usuarios que propone el asistente (ADR 0068), cada una con la pantalla de siempre: invitar, en el
 * diálogo «Invitar usuario» sobre el Inicio, y reenviar, en su confirmación; cambiar roles, quitar y dar de baja, en la ficha de la
 * persona (`UserDetailPage`), que con `?proposal=<id>` abre «Lo que cambia» o la confirmación.
 */
export const usersAssistantActions: readonly AssistantActionAdapter[] = [
  {
    action: "users.invite@1",
    href: () => homeOf("business"),
    Dialog: InviteUserProposalDialog,
    // La invitación se ve en la lista («Ver en Usuarios»), y ahí se revisa una «Sin confirmar».
    appliedHref: () => usersPath,
    reviewHref: usersPath,
  },
  {
    action: "users.edit@1",
    href: (proposal) => memberPath(proposal.target),
    appliedHref: (proposal) => (proposal.target ? memberPath(proposal.target) : undefined),
  },
  {
    // Quitada, la persona ya no tiene ficha: la tarjeta aplicada va sin enlace.
    action: "users.remove@1",
    href: (proposal) => memberPath(proposal.target),
  },
  {
    // El destino es la invitación, que no tiene ficha: la nueva se ve en la lista.
    action: "users.invitation.resend@1",
    href: () => homeOf("business"),
    Dialog: ResendInvitationProposalDialog,
    appliedHref: () => usersPath,
    reviewHref: usersPath,
  },
  {
    action: "users.status.edit@1",
    href: (proposal) => memberPath(proposal.target),
    appliedHref: (proposal) => (proposal.target ? memberPath(proposal.target) : undefined),
  },
];
