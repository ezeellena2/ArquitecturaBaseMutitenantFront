import { hashKey, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FlaskConical, Sparkles } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useParams, useSearchParams } from "react-router";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { apiErrorMessage, isPermissionLossError } from "@/shared/api/errorMessage";
import { AssistantProposalMark, useAssistantProposal, useDropAssistantProposal, useLoadAssistantProposalOnce, type AssistantProposal } from "@/shared/assistant-actions";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useListReturn } from "@/shared/hooks/useListReturn";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import type { ModuleContentProps } from "@/shared/modules/types";
import { Button } from "@/shared/ui/button";
import { AppIconButton } from "@/shared/ui/app/AppBar";
import { AppBarTools } from "@/shared/ui/app/AppBarTools";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { FormError } from "@/shared/ui/FormError";
import { InformativeTooltip } from "@/shared/ui/InformativeTooltip";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Page, type PageTab } from "@/shared/ui/Page";
import { PageLoading } from "@/shared/ui/PageLoading";
import { toastSuccess } from "@/shared/ui/sonner";
import {
  fetchWhatsAppAgent, fetchWhatsAppAttention, saveWhatsAppAgent, saveWhatsAppAttention,
  whatsAppAgentQueryKey, whatsAppAgentQueryRoot, whatsAppAttentionQueryKey, type SaveWhatsAppAgentRequest, type WhatsAppAgent, type WhatsAppAttention,
} from "../api/agent";
import { AgentAttentionFields } from "../components/AgentAttentionFields";
import { AgentCaseFields } from "../components/AgentCaseFields";
import { AgentKnowledgeFields } from "../components/AgentKnowledgeFields";
import { AgentLimitFields } from "../components/AgentLimitFields";
import { AgentProfileFields } from "../components/AgentProfileFields";
import { AgentProposalSummary } from "../components/AgentProposalSummary";
import { AgentTestPanel, AgentTestSubmit } from "../components/AgentTestPanel";
import { useAgentTest } from "../hooks/useAgentTest";
import { agentInboxes, toAgentDraft, toAgentWrite, type AgentDraft } from "../lib/agentDraft";
import { laterVersion, prepareAgentProposal, prepareAttentionProposal, proposedFormNames } from "../lib/agentProposal";
import { agentEditAction, attentionEditAction } from "../routes";
import { assistantsPath } from "../paths";

type Reads = { agent: WhatsAppAgent; attention: WhatsAppAttention };
type ReviewedEdit = { kind: "agent" | "attention"; proposalId: string; markApplied: (version: number) => Promise<void> };
type SaveAttempt = { agent?: SaveWhatsAppAgentRequest; attention?: WhatsAppAttention; proposal?: ReviewedEdit; signal: AbortSignal };
const signature = (value: unknown) => hashKey([value]);

function currentProposal<T>(proposal: AssistantProposal<T>, tenantId: string | null | undefined, version: number) {
  return proposal.status === "ready" && proposal.proposal.target?.id === tenantId
    && proposal.proposal.target?.version === version && proposal.proposal.baseVersion === version ? proposal : undefined;
}

/**
 * La ficha de un asistente de WhatsApp, con sus cinco pestañas y la prueba. Un solo «Guardar cambios» manda dos cosas que se guardan
 * aparte, el asistente y la atención de la organización: si falla una, la otra queda guardada y lo escrito sigue ahí.
 */
export function AssistantPage({ me }: ModuleContentProps) {
  const { assistantId = "" } = useParams<"assistantId">();
  const scope = [me.activeTenantId ?? null, me.id] as const;
  const agentKey = whatsAppAgentQueryKey(scope[0], assistantId);
  const attentionKey = [...whatsAppAttentionQueryKey, ...scope] as const;
  const agent = useQuery({ queryKey: agentKey, queryFn: ({ signal }) => fetchWhatsAppAgent(assistantId, signal), meta: { silent: true, blocksView: true } });
  const attention = useQuery({ queryKey: attentionKey, queryFn: ({ signal }) => fetchWhatsAppAttention(signal), meta: { silent: true, blocksView: true } });
  const reload = async (): Promise<Reads | undefined> => {
    const [updatedAgent, updatedAttention] = await Promise.all([agent.refetch(), attention.refetch()]);
    if (updatedAgent.isSuccess && updatedAttention.isSuccess) return { agent: updatedAgent.data, attention: updatedAttention.data };
  };
  if ((!agent.data || !attention.data) && (agent.isError || attention.isError)) return <LoadErrorPage onRetry={() => { void reload(); }} />;
  if (!agent.data || !attention.data) return <PageLoading />;
  return <AssistantEditor key={`${scope[0] ?? ""}:${scope[1]}:${assistantId}`} me={me} latestAgent={agent.data} latestAttention={attention.data}
    agentKey={agentKey} attentionKey={attentionKey} reload={reload} recheckQuota={() => { void agent.refetch(); }} />;
}

function AssistantEditor({ me, latestAgent, latestAttention, agentKey, attentionKey, reload, recheckQuota }: ModuleContentProps & {
  latestAgent: WhatsAppAgent; latestAttention: WhatsAppAttention; agentKey: readonly unknown[]; attentionKey: readonly unknown[];
  reload: () => Promise<Reads | undefined>; recheckQuota: () => void;
}) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const client = useQueryClient();
  const mounted = useMountedRef();
  const pendingRequest = useRef<AbortController | null>(null);
  const [baseAgent, setBaseAgent] = useState(latestAgent);
  const [baseAttention, setBaseAttention] = useState(latestAttention);
  const [draft, setDraft] = useState(() => toAgentDraft(latestAgent));
  const [attention, setAttention] = useState(latestAttention);
  const [failure, setFailure] = useState<unknown>(null);
  const [validation, setValidation] = useState<string | null>(null);
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const updateQuery = useQueryUpdate();
  const listReturn = useListReturn(assistantsPath);
  const { phone } = useAppChrome();
  const testing = params.get("probar") === "1";
  const testPane = useRef<HTMLElement | null>(null);
  const testReasonId = useId();
  const agentDirty = signature(draft) !== signature(toAgentDraft(baseAgent));
  const attentionDirty = signature(attention) !== signature(baseAttention);
  const dirty = agentDirty || attentionDirty;
  const agentAdapter = useMemo(() => prepareAgentProposal(baseAgent), [baseAgent]);
  const attentionAdapter = useMemo(() => prepareAttentionProposal(baseAttention), [baseAttention]);
  const agentProposal = currentProposal(useAssistantProposal(agentEditAction, agentAdapter.toFormValues, agentAdapter.current),
    baseAgent.id, laterVersion(baseAgent.version, baseAgent.knowledgeVersion ?? 0));
  const attentionProposal = currentProposal(useAssistantProposal(attentionEditAction, attentionAdapter.toFormValues, attentionAdapter.current, undefined, { readOnMount: false }),
    me.activeTenantId, laterVersion(baseAttention.customers.version, baseAttention.internal.version));
  const [loadedProposalId, setLoadedProposalId] = useState<string>();
  const activeAgent = agentProposal?.proposalId === loadedProposalId ? agentProposal : undefined;
  const activeAttention = attentionProposal?.proposalId === loadedProposalId ? attentionProposal : undefined;
  const activeProposal = activeAgent ?? activeAttention;
  const dropProposal = useDropAssistantProposal();
  const test = useAgentTest({ me, agent: latestAgent, dirty, recheckQuota });
  useEffect(() => {
    if (testing) testPane.current?.focus({ preventScroll: true });
  }, [testing, phone]);
  const knowledgeDirty = signature(draft.knowledge) !== signature(baseAgent.knowledge ?? null);
  const save = useMutation({
    mutationFn: ({ agent, attention: next, signal }: SaveAttempt) => Promise.allSettled([
      agent ? saveWhatsAppAgent(baseAgent.id, agent, signal) : Promise.resolve(undefined),
      next ? saveWhatsAppAttention(next, signal) : Promise.resolve(undefined),
    ] as const),
    onSuccess: ([agent, updatedAttention], attempt) => {
      if (!mounted.current || attempt.signal.aborted || !edit.canAct()) return;
      if (agent.status === "fulfilled" && agent.value && attempt.agent) {
        const saved: WhatsAppAgent = {
          ...baseAgent, profile: attempt.agent.profile, cases: attempt.agent.cases ?? [], limits: attempt.agent.limits,
          knowledge: attempt.agent.knowledge ?? baseAgent.knowledge, version: agent.value.version, knowledgeVersion: agent.value.knowledgeVersion,
        };
        setBaseAgent(saved);
        setDraft(toAgentDraft(saved));
        client.setQueryData<WhatsAppAgent>(agentKey, (current) => current?.version === baseAgent.version ? saved : current);
        void client.invalidateQueries({ queryKey: whatsAppAgentQueryRoot });
        if (attempt.proposal?.kind === "agent") applyProposal(attempt.proposal, laterVersion(saved.version, saved.knowledgeVersion ?? 0));
      }
      if (updatedAttention.status === "fulfilled" && updatedAttention.value) {
        setBaseAttention(updatedAttention.value);
        setAttention(updatedAttention.value);
        void client.invalidateQueries({ queryKey: attentionKey, exact: true });
        if (attempt.proposal?.kind === "attention") {
          const { customers, internal } = updatedAttention.value;
          applyProposal(attempt.proposal, laterVersion(customers.version, internal.version));
        }
      }
      const rejected = [agent, updatedAttention].find((result) => result.status === "rejected");
      setFailure(rejected?.reason ?? null);
      if (isPermissionLossError(rejected?.reason)) void client.invalidateQueries({ queryKey: currentUserQueryKey });
      if (!rejected) toastSuccess(t("whatsapp:assistant.saved"));
    },
  });
  useLoadAssistantProposalOnce(dirty || save.isPending ? undefined : agentProposal, (ready) => {
    setDraft(ready.formValues);
    setLoadedProposalId(ready.proposalId);
  });
  useLoadAssistantProposalOnce(dirty || save.isPending ? undefined : attentionProposal, (ready) => {
    setAttention(ready.formValues);
    setLoadedProposalId(ready.proposalId);
  });
  const reset = ({ agent, attention: next }: Reads) => {
    setBaseAgent(agent);
    setDraft(toAgentDraft(agent));
    setBaseAttention(next);
    setAttention(next);
    setFailure(null);
    setValidation(null);
  };
  const edit = useEditPage({
    isDirty: dirty, error: failure, onContinueEditing: () => setFailure(null),
    errorMessage: (error) => (error ? apiErrorMessage(error, t) : null),
    onNavigationAttempt: () => pendingRequest.current?.abort(),
    onSeeNew: () => { void reload().then((next) => { if (next && mounted.current && edit.canAct()) reset(next); }); },
  });
  const closeProposal = () => {
    edit.allowNextNavigation();
    dropProposal();
    setLoadedProposalId(undefined);
  };
  const applyProposal = (proposal: ReviewedEdit, version: number) => {
    if (loadedProposalId === proposal.proposalId) closeProposal();
    void proposal.markApplied(version);
  };
  const change = (patch: Partial<AgentDraft>) => {
    setDraft((previous) => ({ ...previous, ...patch }));
    setValidation(null);
    setFailure(null);
  };
  const submit = () => {
    if (!dirty || save.isPending || !edit.canAct()) return;
    setValidation(null);
    if (agentDirty && draft.profile && !draft.profile.name.trim()) {
      setValidation(t("whatsapp:assistant.invalidProfile"));
      updateQuery({ tab: "perfil" });
      return;
    }
    const agent = agentDirty ? toAgentWrite(draft, baseAgent, knowledgeDirty, t("whatsapp:assistant.cases.fallback")) : undefined;
    if (agentDirty && !agent) {
      setValidation(t("whatsapp:assistant.invalidLimits"));
      updateQuery({ tab: "limites" });
      return;
    }
    if (attentionDirty && agentInboxes.some((inbox) => {
      const row = attention[inbox];
      return row.returnRule === "Idle" && (row.idleMinutes == null || !Number.isInteger(row.idleMinutes) || row.idleMinutes < 5 || row.idleMinutes > 1440);
    })) {
      setValidation(t("whatsapp:assistant.invalidAttention"));
      updateQuery({ tab: "atencion" });
      return;
    }
    setFailure(null);
    const request = new AbortController();
    pendingRequest.current = request;
    const proposal = activeAgent ? { kind: "agent" as const, proposalId: activeAgent.proposalId, markApplied: activeAgent.markApplied }
      : activeAttention ? { kind: "attention" as const, proposalId: activeAttention.proposalId, markApplied: activeAttention.markApplied } : undefined;
    save.mutate({ agent, attention: attentionDirty ? attention : undefined, proposal, signal: request.signal });
  };
  const testLabel = t("whatsapp:assistant.test.title");
  const testReason = dirty || save.isPending ? t("whatsapp:assistant.test.saveFirst") : undefined;
  const openTest = () => updateQuery({ probar: "1" });
  const testIcon = <AppIconButton label={testLabel} aria-disabled={testReason ? true : undefined} aria-describedby={testReason ? testReasonId : undefined}
    onClick={testReason ? undefined : openTest}><FlaskConical aria-hidden="true" className="size-4.5" /></AppIconButton>;
  const tabContent = (content: React.ReactNode) => <div className={!phone && testing ? "grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(19rem,29rem)]" : "max-md:mx-3 max-md:mt-3"}>
    <fieldset disabled={save.isPending} className="grid min-w-0 gap-4">
      {phone ? <AppBarTools>{testReason ? <><InformativeTooltip text={testReason}>{testIcon}</InformativeTooltip>
        <span id={testReasonId} hidden>{testReason}</span></> : testIcon}</AppBarTools> : null}
      {edit.formError}{validation ? <FormError message={validation} /> : null}
      {activeProposal ? <AgentProposalSummary changes={activeProposal.changes} doubtOf={activeProposal.doubtOf} /> : null}
      {content}
    </fieldset>
    {!phone && testing ? <aside tabIndex={-1} ref={testPane} aria-label={testLabel} className="min-w-0 focus:outline-none">
      <AgentTestPanel agent={latestAgent} test={test} phone={false} />
    </aside> : null}
  </div>;
  const items: PageTab[] = [
    { value: "perfil", label: t("whatsapp:assistant.tabs.profile"), content: tabContent(<AgentProfileFields profile={draft.profile} onChange={(profile) => change({ profile })} />) },
    { value: "conocimiento", label: t("whatsapp:assistant.tabs.knowledge"), content: tabContent(<AgentKnowledgeFields knowledge={draft.knowledge} onChange={(knowledge) => change({ knowledge })} />) },
    { value: "casos", label: t("whatsapp:assistant.tabs.cases"), content: tabContent(<AgentCaseFields value={draft.cases} hasProfile={draft.profile !== null}
      supportsDocuments={me.features.includes("forms") && me.features.includes("assistant")}
      tenantId={me.activeTenantId ?? null} proposedForms={proposedFormNames(activeAgent?.changes)} onChange={(cases) => change({ cases })} />) },
    { value: "limites", label: t("whatsapp:assistant.tabs.limits"), content: tabContent(<AgentLimitFields value={draft.limits} maximums={latestAgent.maximums}
      onChange={(limits) => change({ limits })} />) },
    { value: "atencion", label: t("whatsapp:assistant.tabs.attention"), content: tabContent(<AgentAttentionFields attention={attention}
      onChange={(next) => { setAttention(next); setValidation(null); setFailure(null); }} />) },
  ];
  const tab = items.find((item) => item.value === params.get("tab"))?.value ?? "perfil";
  if (phone && testing) {
    const back = new URLSearchParams(params);
    back.delete("probar");
    const to = back.size ? `${pathname}?${back}` : pathname;
    return <Page title={testLabel} phoneSubtitle={baseAgent.name} backTo={{ to, label: t("common:actions.back") }}
      actions={<AgentTestSubmit test={test} />}>
      <section ref={testPane} tabIndex={-1} className="focus:outline-none"><AgentTestPanel agent={latestAgent} test={test} phone /></section>
    </Page>;
  }
  return <>
    <Page title={latestAgent.name} footerActions phoneBody="gray" cover={{ leading: <Sparkles className="size-5" /> }}
      summary={[t(latestAgent.isActive ? "whatsapp:agents.activeState" : "whatsapp:agents.inactiveState"),
        ...(latestAgent.isPrimary ? [t("whatsapp:agents.primary")] : [])].join(" · ")}
      backTo={{ ...listReturn, label: t("whatsapp:agents.title") }} titleAside={activeProposal ? <AssistantProposalMark /> : undefined} actions={<>
      {phone ? null : <Button type="button" variant="outline" aria-expanded={testing} disabledReason={!testing ? testReason : undefined}
        onClick={() => testing ? updateQuery({ probar: undefined }) : openTest()}><FlaskConical aria-hidden="true" />
        {testing ? t("whatsapp:assistant.test.close") : testLabel}</Button>}
      <Button type="button" variant="outline" disabled={!dirty || save.isPending}
        onClick={() => { reset({ agent: latestAgent, attention: latestAttention }); if (activeProposal) closeProposal(); }}>{t("whatsapp:assistant.discard")}</Button>
      <Button type="button" disabled={!dirty} pending={save.isPending} onClick={submit}>{t("whatsapp:assistant.save")}</Button>
    </>} banner={edit.banner}
      tabs={{ label: t("whatsapp:assistant.title"), items, value: tab, onValueChange: (value) => updateQuery({ tab: value }) }} />
    {edit.leaveDialog}
  </>;
}
