// Reenviar una invitación y dar de baja o reactivar a alguien desde una propuesta del asistente (ADR 0068): la confirmación de
// siempre, con lo que dice el servidor. Nada se manda hasta tocar el botón.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toastActionError } from "@/shared/api/errorMessage";
import { companiesQueryRoot } from "@/shared/api/resourceOptions";
import type { OrganizationUserResponse } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import {
  AssistantProposalMark, AssistantProposalReturn, emptyAssistantProposalValues, useAssistantProposal, useAssistantProposalConfirmation,
  type AssistantProposalValues,
} from "@/shared/assistant-actions";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { toastSuccess } from "@/shared/ui/sonner";
import { sentence } from "../lib/access";
import { changeUserStatus, resendUserInvitation, usersQueryRoot } from "../api/users";

// Reenviar no tiene campos: lo que se confirma es a quién.
const toResend = (): true => true;

export function ResendInvitationProposalDialog({ onClose, onSaved }: { onClose: () => void; onSaved?: () => Promise<unknown> }) {
  const { t } = useTranslation(["users", "common"]);
  const client = useQueryClient();
  const proposal = useAssistantProposal("users.invitation.resend@1", toResend);
  const resend = useIdempotentMutation((invitationId: string, key) => resendUserInvitation(invitationId, key),
    { sameOperation: (previous, next) => previous === next });
  const ready = proposal.status === "ready" ? proposal : undefined;
  const target = ready?.proposal.target;
  if (resend.isSuccess) return null;
  // Guardada desde otro lado, reemplazada o ya no disponible: no hay nada para confirmar, y la tarjeta dice por qué.
  if (!ready || !target) return proposal.status === "applied" || proposal.status === "unavailable"
    ? <ConfirmDialog open onOpenChange={onClose} title={t(proposal.status === "applied" ? "common:assistantProposal.alreadySaved" : "users:detail.proposal.resendClosed")} confirmLabel={t("common:actions.close")} onConfirm={onClose} /> : null;
  return <ConfirmDialog open onOpenChange={(open) => { if (!open) onClose(); }} titleAside={<AssistantProposalMark />}
    title={t("common:invitationDelivery.resend.title", { name: target.label })} description={ready.proposal.effect ?? undefined}
    notice={<AssistantProposalReturn disabled={resend.isPending} />}
    confirmLabel={t("common:invitationDelivery.resend.confirm")} pending={resend.isPending} pendingLabel={t("common:invitationDelivery.resend.pending")}
    onConfirm={() => resend.mutate(target.id, {
      onSuccess: async () => {
        void ready.markApplied();
        toastSuccess(sentence(t("users:detail.messages.resent", { email: target.label })));
        await Promise.all([client.invalidateQueries({ queryKey: usersQueryRoot }), onSaved?.()]);
        onClose();
      },
      onError: (error) => toastActionError(error, t),
    })} />;
}

const toStatus = (values: AssistantProposalValues) => {
  const active = values.fields.isActive?.value;
  return typeof active === "boolean" ? { active } : undefined;
};

/** La confirmación que abre la ficha con una propuesta de dar de baja o reactivar a esa persona. */
export function UserStatusProposal({ member, organization, blocked }: {
  member: OrganizationUserResponse;
  organization: string;
  /** «¿Salir sin guardar?» está abierta: nunca un diálogo sobre otro. */
  blocked: boolean;
}) {
  const { t } = useTranslation(["users", "common"]);
  const client = useQueryClient();
  const proposal = useAssistantProposal("users.status.edit@1", toStatus, emptyAssistantProposalValues);
  const ready = proposal.status === "ready" && proposal.proposal.target?.id === member.memberId
    && member.state === (proposal.formValues.active ? "Inactive" : "Active") ? proposal : undefined;
  const { open, close } = useAssistantProposalConfirmation(ready);
  const change = useMutation({
    mutationFn: ({ active, version }: { active: boolean; version: number }) => changeUserStatus(member.memberId, { isActive: active, version }),
  });
  if (!open) return null;
  const { active } = open.formValues;
  const name = open.proposal.target?.label ?? member.displayName;
  return <ConfirmDialog open={!blocked} onOpenChange={(shown) => { if (!shown) close(open.proposalId); }} titleAside={<AssistantProposalMark />}
    title={t(active ? "users:detail.confirm.enableTitle" : "users:detail.confirm.disableTitle", { name })}
    description={active ? open.proposal.effect ?? undefined : t("users:detail.confirm.disableDescription", { organization })}
    notice={<AssistantProposalReturn disabled={change.isPending} />}
    confirmLabel={t(active ? "users:actions.enable" : "users:actions.disable")}
    pending={change.isPending} pendingLabel={t(active ? "users:detail.confirm.enabling" : "users:detail.confirm.disabling")}
    // La versión que mostró la propuesta: si la persona cambió en el medio, el servidor no guarda.
    onConfirm={() => change.mutate({ active, version: open.proposal.target?.version ?? member.version }, {
      onSuccess: async (saved) => {
        void open.markApplied(saved.version);
        toastSuccess(sentence(t("users:detail.messages.saved", { name })));
        await Promise.all([client.invalidateQueries({ queryKey: usersQueryRoot }), client.invalidateQueries({ queryKey: companiesQueryRoot })]);
      },
      onError: (error) => toastActionError(error, t),
      onSettled: () => close(open.proposalId),
    })} />;
}
