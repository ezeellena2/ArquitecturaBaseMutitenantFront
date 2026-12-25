import { skipToken, useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useParams } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useFormat } from "@/shared/format/useFormat";
import type { ModuleContentProps } from "@/shared/modules/types";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { FormError } from "@/shared/ui/FormError";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { homeOf } from "@/tenancy/access";
import { formsQueryRoot } from "../../api/catalogs";
import { formQueryKey } from "../../api/forms";
import { FormPreviewPhone } from "../../components/FormPreviewPhone";
import { UseTemplateByIdDialog } from "../../components/templates/UseTemplateByIdDialog";
import { draftFromFormDetail } from "../../lib/formDraft";
import { formTabPath } from "../../lib/formTabs";
import { recordScopeKey } from "../../lib/recordFilters";
import { formatRecordValue } from "../../lib/values";
import { formDocumentsPath } from "../../registration";
import { createDraftFromDocument, documentDetailKey, fetchDocument, proposeFormFromDocument } from "../api";
import { DocumentReadingSection } from "../components/DocumentReadingSection";
import type { CreateFormDocumentDraft, FormDocumentProposal } from "../types";

export function BuildFormPage({ me }: ModuleContentProps) {
  const { id = "" } = useParams();
  const scope = recordScopeKey(me);
  return <BuildWorkspace key={scope + ":" + id} id={id} scope={scope} />;
}

function consumeBuildRequest(value: unknown) {
  if (value === null || typeof value !== "object" || !("buildRequested" in value) || value.buildRequested !== true) return null;
  const { buildRequested: _requested, ...rest } = value;
  return rest;
}

function BuildWorkspace({ id, scope }: { id: string; scope: string }) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const { pathname, search, hash, state } = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const loaded = useRef(false);
  const pendingStart = useRef(false);
  const [leave, setLeave] = useState(false);
  const [template, setTemplate] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const detail = useQuery({ queryKey: documentDetailKey(scope, id), queryFn: ({ signal }) => fetchDocument(id, signal),
    enabled: Boolean(id), gcTime: 0, meta: { silent: true, blocksView: true } });
  // Sólo en memoria, con la cuenta y la organización del documento. Volver por el historial no repite la llamada que paga IA.
  const proposalKey = [...documentDetailKey(scope, id), "build-proposal"];
  const existing = useQuery<FormDocumentProposal | null>({ queryKey: proposalKey, queryFn: skipToken }).data;
  const building = useIsMutating({ mutationKey: proposalKey, exact: true }) > 0;
  const clearProposal = () => client.setQueryData(proposalKey, null);
  const proposal = useMutation({ mutationKey: proposalKey, mutationFn: () => proposeFormFromDocument(id), gcTime: 0, meta: { handlesError: true },
    onSuccess: (result) => client.setQueryData(proposalKey, result),
    onSettled: () => { pendingStart.current = false; } });
  const create = useIdempotentMutation((body: CreateFormDocumentDraft, key) => createDraftFromDocument(id, body, key), {
    sameOperation: (a, b) => a.proposalId === b.proposalId && a.templateId === b.templateId && a.name === b.name && a.prefix === b.prefix,
    gcTime: 0, meta: { handlesError: true },
  });
  const waits = useRetryAfterOf(proposal.error ?? create.error);
  const eligible = detail.data?.document.state === "Unclassified" && detail.data.document.canReview;
  const start = () => {
    if (!eligible || pendingStart.current || building || create.isPending || waits.isRunning) return;
    pendingStart.current = true;
    clearProposal();
    create.reset();
    setShowNew(false);
    proposal.mutate();
  };
  const begin = useEffectEvent(() => { if (!existing) start(); });
  useEffect(() => {
    if (!eligible || loaded.current) return;
    const remainingState = consumeBuildRequest(state);
    if (!remainingState) return;
    loaded.current = true;
    void navigate({ pathname, search, hash }, { replace: true, state: remainingState, preventScrollReset: true });
    begin();
  }, [eligible, hash, navigate, pathname, search, state]);

  async function createDraft() {
    if (!existing || create.isPending || waits.isRunning) return;
    try {
      const created = await create.mutateAsync({ proposalId: existing.proposalId });
      clearProposal();
      client.setQueryData(formQueryKey(created.id), created);
      void client.invalidateQueries({ queryKey: formsQueryRoot });
      void navigate(formTabPath(created.id, "design"), { replace: true });
    } catch {
      // La propuesta queda visible y el error de la mutación dice qué puede corregirse o reintentarse.
    }
  }

  const title = t("forms:documents.build.title");
  const back = { to: formDocumentsPath, label: t("forms:documents.back") };
  if (!id || isNotFoundError(detail.error) || detail.isSuccess && !eligible)
    return <NotFoundPage homePath={homeOf("business")} back={back} />;
  if (detail.isError) return <LoadErrorPage screen={title} back={back} onRetry={() => void detail.refetch()} />;
  const pending = building || create.isPending;
  const failure = proposal.error ?? create.error;
  const stale = create.error instanceof ApiError && create.error.code === "Forms.Proposal.Replaced";
  const similar = existing?.similarTemplate;
  return <Page title={title} cover={{ leading: <Sparkles className="size-5" /> }} summary={detail.data?.document.fileName} backTo={back} footerActions phoneBody="gray"
    actions={existing ? <>
      <Button type="button" variant="outline" disabled={pending} onClick={() => setLeave(true)}>{t("forms:documents.build.discard")}</Button>
      {(!similar || showNew) && <Button type="button" pending={create.isPending} disabled={waits.isRunning || stale}
        onClick={() => void createDraft()}>{t("forms:documents.build.create")}</Button>}
    </> : undefined}>
    {detail.isPending || building ? <div className="max-md:m-3"><FormSkeleton zones={2} /></div> : <>
      {(failure || !existing) && <div className="flex flex-col gap-3.5 max-md:mx-4 max-md:mt-4">
        {failure && <FormError message={apiErrorMessage(failure, t)} />}
        {(!existing || stale) && <Button type="button" variant="outline" disabled={waits.isRunning} onClick={start}>
          {waits.label ?? t(failure ? "common:actions.retry" : "forms:documents.build.title")}
        </Button>}
      </div>}
      {similar && !showNew && <Section title={t("forms:documents.build.similar")}>
        <SectionFields className="flex flex-col gap-3">
          <ReadOnlyField label={t("forms:documents.build.template")}>{similar.name}</ReadOnlyField>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => setTemplate(true)}>{t("forms:documents.build.useTemplate")}</Button>
            <Button type="button" variant="outline" onClick={() => setShowNew(true)}>{t("forms:documents.build.useProposal")}</Button>
          </div>
        </SectionFields>
      </Section>}
      {existing && (!similar || showNew) && <FormBuildPreview proposal={existing} />}
      {template && existing && similar && <UseTemplateByIdDialog templateId={similar.id} onClose={() => setTemplate(false)}
        create={async (body, key) => {
          const created = await createDraftFromDocument(id, { ...body, templateId: similar.id, proposalId: existing.proposalId }, key);
          clearProposal();
          return created;
        }} />}
    </>}
    <ConfirmDialog open={leave} onOpenChange={setLeave} title={t("forms:documents.build.discardTitle")}
      confirmLabel={t("forms:documents.build.discard")} destructive onConfirm={() => { clearProposal(); void navigate(formDocumentsPath); }} />
  </Page>;
}

export function FormBuildPreview({ proposal }: { proposal: Pick<FormDocumentProposal, "content"> }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const { content } = proposal;
  const draft = draftFromFormDetail(content);
  const top = content.questions.filter(({ rowsOf }) => !rowsOf);
  const label = (fieldId: string) => content.questions.find((question) => question.fieldId === fieldId);
  return <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
    <div className="grid min-w-0 gap-4">
      <Section title={content.name}>
        <SectionFields className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <ReadOnlyField label={t("formEditor.fields.prefix")}>{content.prefix}</ReadOnlyField>
          <ReadOnlyField label={t("formEditor.fields.audience")}>{format.formatEnum("FormAudience", content.audience)}</ReadOnlyField>
          <ReadOnlyField label={t("formEditor.fields.submitLabel")}>{content.submitLabel}</ReadOnlyField>
        </SectionFields>
      </Section>
      <Section title={t("formEditor.questions.section")}><SectionFields>
        <ol className="m-0 grid gap-3">
          {top.map((question) => <li key={question.fieldId} className="grid gap-1">
            <ReadOnlyField label={question.label}>{format.formatEnum("FormQuestionType", question.type)}</ReadOnlyField>
            {question.type === "Rows" && <ol className="grid gap-1 ps-5">{content.questions.filter(({ rowsOf }) => rowsOf === question.fieldId)
              .map((child) => <li key={child.fieldId}><ReadOnlyField label={child.label}>
                {format.formatEnum("FormQuestionType", child.type)}</ReadOnlyField></li>)}</ol>}
          </li>)}
        </ol>
      </SectionFields></Section>
      <DocumentReadingSection reading={content.reading} questions={content.questions.map(({ fieldId, label, type, required }) => ({
        id: fieldId, label, type, required,
      }))} />
      {!!content.samples?.length && <Section title={t("documents.build.samples")}><SectionFields className="grid gap-2">
        {content.samples.map((field) => <ReadOnlyField key={field.fieldId} label={field.label}>
          {formatRecordValue(field.current ?? field.proposed ?? null,
            { type: label(field.fieldId)?.type ?? "ShortText", decimals: label(field.fieldId)?.decimals }, format, t)}
        </ReadOnlyField>)}
      </SectionFields></Section>}
    </div>
    <div className="hidden lg:block"><FormPreviewPhone draft={draft} /></div>
  </div>;
}
