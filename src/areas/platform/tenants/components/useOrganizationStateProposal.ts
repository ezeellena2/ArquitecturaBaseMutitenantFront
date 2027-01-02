import { useAssistantProposal, useAssistantProposalConfirmation } from "@/shared/assistant-actions";
import type { TenantAction } from "../api/tenants";

// La acción no trae campos: el motivo lo escribe el operador.
const withoutFields = () => true as const;

/**
 * El cambio de estado de `?proposal=<id>` para esta organización, mientras está listo y hasta que se cierra. Otra organización, otra
 * acción o una propuesta que ya no vale no abren nada: la ficha queda como siempre y la tarjeta del chat dice por qué.
 */
export function useOrganizationStateProposal(organizationId: string) {
  const approve = useAssistantProposal("tenants.approve@1", withoutFields);
  const reject = useAssistantProposal("tenants.reject@1", withoutFields);
  const suspend = useAssistantProposal("tenants.suspend@1", withoutFields);
  const reactivate = useAssistantProposal("tenants.reactivate@1", withoutFields);
  const close = useAssistantProposal("tenants.close@1", withoutFields);
  const actions = { approve, reject, suspend, reactivate, close } satisfies Record<TenantAction, unknown>;
  const found = (Object.keys(actions) as TenantAction[]).flatMap((action) => {
    const proposal = actions[action];
    return proposal.status === "ready" && proposal.proposal.target?.id === organizationId ? [{ ...proposal, state: action }] : [];
  });
  return useAssistantProposalConfirmation(found[0]);
}
