import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, FileText } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import type { ModuleAssistantProposalProps } from "@/shared/modules/types";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { InfoTip } from "@/shared/ui/InfoTip";
import { Surface } from "@/shared/ui/Surface";
import { catalogsQueryRoot } from "../api/catalogs";
import { formsDefinitionsQueryRoot } from "../api/forms";
import { UseTemplateByIdDialog } from "../components/templates/UseTemplateByIdDialog";
import { createCatalogFromAssistant, createFormFromAssistant } from "../documents/api";
import { formTabPath } from "../lib/formTabs";
import { canReadForms, catalogPath } from "../registration";
import { catalogImportLocation } from "./catalogImportLocation";
import { canStartAuthoring } from "./startAuthoring";
import { ProposalPreviewBody } from "./ProposalPreviewBody";
import { ProposalPreviewDialog } from "./ProposalPreviewDialog";
import { changedQuestionIdsSchema, proposalPreviewSchema } from "./proposalPreview";

export function ProposalCard({ proposal }: ModuleAssistantProposalProps) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const { data: me } = useCurrentUser();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [openTemplate, setOpenTemplate] = useState(false);
  const form = proposal.kind === "form";
  const importOnly = proposal.kind === "catalogImport";
  const canApply = !!me && canStartAuthoring(me, form ? "forms.manage" : "formcatalogs.manage");
  const parsed = canApply ? proposalPreviewSchema.safeParse(proposal.content) : undefined;
  const preview = parsed?.success ? parsed.data : undefined;
  const create = useIdempotentMutation<{ id: string }, string>((turnId, key) => {
    const method = form ? createFormFromAssistant : createCatalogFromAssistant;
    return method({ turnId, proposalId: proposal.id }, key);
  }, {
    sameOperation: (previous, next) => previous === next,
    gcTime: 0, meta: { handlesError: true },
  });
  const title = t(form ? "forms:authoring.form" : "forms:authoring.catalog");
  const waits = useRetryAfterOf(create.error);
  const created = proposal.createdId ?? create.data?.id;
  const applied = proposal.state === "applied" || !!created;
  const replaced = proposal.state === "replaced" || (create.error instanceof ApiError && create.error.code === "Forms.Proposal.Replaced");
  const unavailable = proposal.state === "unavailable" || !canApply || !applied
    && (!proposal.turnId || (importOnly ? !proposal.catalogId : !preview));
  const label = applied ? t(form ? "forms:authoring.formCreated" : importOnly ? "forms:authoring.importApplied" : "forms:authoring.catalogCreated")
    : replaced ? t("forms:authoring.replaced") : unavailable ? t("forms:authoring.unavailable") : t("forms:authoring.new");
  const reason = proposal.unavailableReason ?? (!canApply ? me?.features.includes("forms") ? "permission" : "module" : "target");
  const destination = applied && canApply && created ? form ? formTabPath(created, "design") : catalogPath(created) : undefined;
  const ready = !applied && !replaced && !unavailable && !!proposal.turnId;
  const similar = ready && form && me && canReadForms(me) ? preview?.similarTemplate : undefined;
  const importLink = ready && importOnly && proposal.catalogId && proposal.turnId ? {
    href: catalogPath(proposal.catalogId),
    state: catalogImportLocation(proposal.catalogId, { turnId: proposal.turnId, proposalId: proposal.id }),
  } : undefined;
  const changedQuestionIds = "changedQuestionIds" in proposal
    ? changedQuestionIdsSchema.safeParse(proposal.changedQuestionIds).data : undefined;
  const apply = () => {
    if (!proposal.turnId || create.isPending) return;
    const turnId = proposal.turnId;
    setOpen(false);
    create.mutate(turnId, {
      onSuccess: (result) => {
        void client.invalidateQueries({ queryKey: form ? formsDefinitionsQueryRoot : catalogsQueryRoot });
        if (!form && preview?.hasImportSource) {
          void navigate(catalogPath(result.id), {
            state: catalogImportLocation(result.id, { turnId, proposalId: proposal.id }),
          });
        }
      },
    });
  };

  if (proposal.kind === "action") return null;
  const Icon = form ? FileText : BookOpen;
  return <Surface className="flex w-full min-w-0 flex-col gap-3 rounded-2xl p-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="flex min-w-0 items-center gap-3">
        <Icon aria-hidden="true" className="size-5 shrink-0 text-[var(--marca-tx)]" />
        <div className="flex min-w-0 flex-col"><strong>{title}</strong>{preview?.name ? <span className="break-words">{preview.name}</span> : null}</div>
      </div>
      {!ready ? <span className="text-sm text-[var(--t2)]">{label}</span> : null}
    </div>
    {unavailable && !applied && !replaced ? <p className="text-sm">{t(`forms:authoring.reasons.${reason}`)}</p> : null}
    {create.error && !replaced ? <FormError message={apiErrorMessage(create.error, t)} /> : null}
    {ready && preview ? <ProposalPreviewBody preview={preview} changedQuestionIds={changedQuestionIds} /> : null}
    {similar && <div className="flex flex-wrap items-center gap-2">
      <span className="min-w-0 break-words">{t("forms:authoring.similarTemplate", { name: similar.name })}</span>
      <Button type="button" variant="outline" size="sm" disabled={openTemplate || create.isPending}
        onClick={() => setOpenTemplate(true)}>{t("forms:documents.build.useTemplate")}</Button>
    </div>}
    {similar && openTemplate && <UseTemplateByIdDialog templateId={similar.id} onClose={() => setOpenTemplate(false)} />}
    {importLink ? <div className="flex flex-wrap items-center gap-2">
      <Button asChild size="sm" className="max-md:min-h-11"><Link to={importLink.href} state={importLink.state}>{t("forms:authoring.reviewImport")}</Link></Button>
      <InfoTip title={t("forms:authoring.reviewImport")} text={t("forms:authoring.importHelp")} />
    </div> : ready ? <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" className="max-md:min-h-11" disabled={openTemplate} onClick={() => setOpen(true)}>{t("forms:authoring.preview")}</Button>
      <Button type="button" size="sm" className="max-md:min-h-11" disabled={waits.isRunning || openTemplate} pending={create.isPending} onClick={apply}>
        {waits.label ?? t(form ? "forms:authoring.createDraft" : "forms:authoring.createCatalog")}
      </Button>
    </div> : null}
    {destination ? <Button asChild variant="link" className="self-start max-md:min-h-11"><Link to={destination}>
      {t(form ? "forms:authoring.openDraft" : "forms:authoring.openCatalog")}
    </Link></Button> : null}
    {open && ready && preview ? <ProposalPreviewDialog preview={preview} form={form}
      onApply={form && !create.isPending && !waits.isRunning ? apply : undefined} onClose={() => setOpen(false)} /> : null}
  </Surface>;
}
