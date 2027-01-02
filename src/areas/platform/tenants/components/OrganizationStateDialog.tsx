import { useTranslation } from "react-i18next";
import type { PlatformTenantResponse, TenantStatus, VersionResponse } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { AssistantProposalMark, AssistantProposalReturn } from "@/shared/assistant-actions";
import { maskEmail } from "@/shared/format/personalData";
import { ReasonDialog } from "@/shared/platform/ReasonDialog";
import { changeTenantState, tenantsQueryRoot, type TenantAction } from "../api/tenants";
import { tenantStateConflictCodes } from "../errors";

/** Lo que el cambio de estado lee de la organización: la fila del listado o la ficha. */
type StateTarget = Pick<PlatformTenantResponse, "id" | "name" | "version" | "ownerName" | "ownerEmail">;
/** La acción elegida sobre una organización y el botón que la abrió, para devolverle el foco. */
export interface OrganizationStateConfirmation<TOrganization extends StateTarget = StateTarget> {
  organization: TOrganization;
  action: TenantAction;
  trigger: HTMLElement | null;
}
interface StateOperation { id: string; action: TenantAction; version: number; reason: string }

const nextStatus: Record<TenantAction, TenantStatus> = { approve: "Active", reject: "Closed", suspend: "Suspended", reactivate: "Active", close: "Closed" };

/**
 * Aprobar, rechazar, suspender, reactivar o cerrar una organización con su motivo, desde el listado y desde la ficha
 * (recorrido T21b). `ReasonDialog` es dueño del error y del reintento global; el adaptador vive lo mismo que el formulario
 * y conserva solo su clave idempotente: cancelar termina su recorrido y sus reintentos. Al guardar dice la versión nueva y
 * el estado al que llevó la acción.
 */
export function OrganizationStateDialog({ confirmation, fromProposal = false, onClose, onSuccess }: {
  confirmation: OrganizationStateConfirmation;
  /** La abrió una propuesta del Asistente: lo dice junto al título y deja volver. */
  fromProposal?: boolean;
  onClose: (conflicted: boolean) => void;
  onSuccess: (response: VersionResponse, status: TenantStatus) => void;
}) {
  const { t } = useTranslation("platformTenants");
  const action = useIdempotentMutation((operation: StateOperation, key) => changeTenantState(operation.id, operation.action, { version: operation.version, reason: operation.reason }, key), {
    meta: { handlesError: true },
    sameOperation: (previous, next) => previous.id === next.id && previous.action === next.action && previous.version === next.version && previous.reason === next.reason,
  });
  return <ReasonDialog title={t(`confirm.${confirmation.action}.title`, { name: confirmation.organization.name })} titleAside={fromProposal ? <AssistantProposalMark /> : undefined}
    notice={fromProposal ? <AssistantProposalReturn disabled={action.isPending} /> : undefined}
    description={t(`confirm.${confirmation.action}.description`, { owner: confirmation.organization.ownerName || confirmation.organization.ownerEmail || "", email: maskEmail(confirmation.organization.ownerEmail ?? "") })}
    confirmLabel={t(`actions.${confirmation.action}`)} pendingLabel={t(`confirm.${confirmation.action}.pending`)} destructive={["reject", "suspend", "close"].includes(confirmation.action)}
    queryRoot={tenantsQueryRoot} stateConflictCodes={tenantStateConflictCodes} returnFocusTo={confirmation.trigger} onClose={onClose}
    mutationFn={(values) => action.mutateAsync({ id: confirmation.organization.id, action: confirmation.action, version: confirmation.organization.version, reason: values.reason })}
    onSuccess={(response) => onSuccess(response, nextStatus[confirmation.action])} />;
}
