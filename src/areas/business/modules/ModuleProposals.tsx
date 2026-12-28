// La propuesta sirve para llegar al cuadro. La disponibilidad y los nombres se leen otra vez antes de confirmar.
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { usePermissions } from "@/auth/usePermissions";
import type { OrganizationModuleResponse as Module } from "@/shared/api/types";
import {
  AssistantProposalMark, AssistantProposalReturn, type AssistantProposalValues, useAssistantProposal, useAssistantProposalConfirmation,
} from "@/shared/assistant-actions";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { activeOrganization } from "@/tenancy/access";
import { fetchOrganizationModules, organizationModulesQueryKey } from "./api/modules";
import { ModuleRequestDialog } from "./ModuleRequestDialog";

function ProposalNotice({ reason, close }: { reason: string; close: () => void }) {
  const { t } = useTranslation(["modules", "common"]);
  return <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent size="sm">
      <DialogHeader><DialogTitle>{t("title")}</DialogTitle></DialogHeader>
      <DialogBody><AssistantProposalMark /><DialogDescription>{reason}</DialogDescription><AssistantProposalReturn /></DialogBody>
      <DialogFooter><Button onClick={close}>{t("common:actions.back")}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}

function toModule(values: AssistantProposalValues) {
  const key = values.fields.module?.value;
  return typeof key === "string" && key ? key : undefined;
}

export function RequestProposalDialog({ onClose, onSaved }: { onClose: () => void; onSaved?: () => Promise<unknown> }) {
  const { t } = useTranslation(["modules", "common"]);
  const { data: me } = useCurrentUser();
  const { can } = usePermissions();
  const navigate = useNavigate();
  const organization = activeOrganization(me);
  const proposed = useAssistantProposal("modules.request@1", toModule);
  const [choice, select] = useState<{ key: string; scope: string }>();
  const [sent, setSent] = useState<Module>();
  const scope = JSON.stringify([me?.id, organization?.id]);
  const selected = choice?.scope === scope ? choice.key : undefined;
  const authorized = !!organization && can("modules.manage") && can("modules.read");
  // Un destino retirado no cambia la propuesta. La alternativa se ofrece como pedido independiente, previa relectura.
  const restart = proposed.status === "unavailable" && proposed.proposal.state === "unavailable"
    && proposed.proposal.unavailableReason === "target" ? selected : undefined;
  const modules = useQuery({ queryKey: [...organizationModulesQueryKey(restart), "proposal", scope, me?.culture],
    queryFn: ({ signal }) => fetchOrganizationModules(restart, signal), gcTime: 0, staleTime: 0,
    enabled: authorized && (proposed.status === "ready" || !!restart), meta: { silent: true } });
  if (!me || !organization || !authorized) return null;
  if (proposed.status === "applied") return <ProposalNotice reason={t("common:assistantProposal.alreadySaved")} close={onClose} />;
  if (proposed.status !== "ready" && !restart) return <ProposalNotice reason={t("request.expired")} close={onClose} />;
  if (!modules.isFetchedAfterMount && modules.isFetching) return null;
  const choices = modules.isSuccess ? modules.data.filter((row) => row.offered && row.can.includes("request")) : [];
  const original = proposed.status === "ready" ? proposed.formValues : undefined;
  const row = restart && sent ? sent : choices.find((item) => item.key === (selected ?? original));
  if (!row) return <ProposalNotice reason={t(modules.isError ? "loadError" : "request.unavailable")} close={onClose} />;
  const props = { row, organization: organization.name, hasEmail: !!me.email, onClose, onView: () => navigate("/org/modulos") };
  if (proposed.status !== "ready") return <ModuleRequestDialog key={"restart-" + row.key} {...props} restart
    onSaved={async () => { setSent(row); await onSaved?.(); }} />;
  return <ModuleRequestDialog key={row.key} {...props} proposal={proposed} onSaved={onSaved}
    picker={{ choices, select: (key) => select(key === proposed.formValues ? undefined : { key, scope }), proposed: proposed.formValues }} />;
}

const withdraw = () => true;

export function WithdrawProposal({ rows, organization, hasEmail }: {
  rows: readonly Module[]; organization: string; hasEmail: boolean;
}) {
  const { t } = useTranslation("modules");
  const proposal = useAssistantProposal("modules.withdraw@1", withdraw);
  const { open, close } = useAssistantProposalConfirmation(proposal.status === "ready" ? proposal : undefined);
  if (!open) return null;
  const dismiss = () => close(open.proposalId);
  const target = open.proposal.target;
  const row = rows.find((item) => target && item.request?.id === target.id && item.request.version === target.version
    && item.request.state === "Pending" && item.can.includes("cancelRequest"));
  if (!row) return <ProposalNotice reason={t("request.changed")} close={dismiss} />;
  return <ModuleRequestDialog key={open.proposalId} row={row} proposal={open} organization={organization}
    hasEmail={hasEmail} onClose={dismiss} onView={dismiss} />;
}
