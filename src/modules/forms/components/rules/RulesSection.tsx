import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, FileText, History, NotebookText, Workflow } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import type { MeResponse } from "@/shared/api/types";
import { activeOrganization } from "@/tenancy/access";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { PencilIcon, TrashIcon } from "@/shared/ui/icons";
import { DateText } from "@/shared/ui/format/DateText";
import { Page } from "@/shared/ui/Page";
import { Picker } from "@/shared/ui/Picker";
import { RowActions } from "@/shared/ui/RowActions";
import { SidePanel } from "@/shared/ui/SidePanel";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Surface } from "@/shared/ui/Surface";
import { toastSuccess } from "@/shared/ui/sonner";
import { StatusDot } from "@/shared/ui/StatusDot";
import type { FormRule, FormRulesResponse } from "../../api/types";
import type { FormTemplateRule } from "../../api/templates";
import { fetchFormRuleRevision, fetchFormRuleRevisions, formRulesQueryKey, updateFormRules } from "../../api/workflow";
import { useFormBand } from "../../hooks/useFormBand";
import { useOpenItemFocus } from "../../hooks/useOpenItemFocus";
import { createFormTabs, formTabPath, type FormTabKey } from "../../lib/formTabs";
import { pdfEvent, prepareRules, ruleEvents, ruleLimit, unavailableSuggestionOptions, withdrawnRuleOptions } from "../../lib/rules";
import { canManageFormSuggestions, canReadFormRecords, canReadForms, formPdfDesignPath, formsPath, formRulesPath } from "../../registration";
import { RuleActions } from "./RuleActions";
import { RuleConditions } from "./RuleConditions";
import { RuleDetailDialog } from "./RuleDetailDialog";
import { RuleProposalDialog } from "./RuleProposalDialog";
import { RuleSummary } from "./RuleSummary";

interface RulesProps {
  readonly id: string;
  readonly me: MeResponse;
  readonly data: FormRulesResponse;
  readonly reload: () => Promise<FormRulesResponse | undefined>;
  readonly recordCount?: number | null;
}

/** Todos los mensajes del servidor de cada condición o acción de una regla, aunque lleguen en varias rutas. */
function ruleErrorAt(error: unknown, index: number, part: "conditions" | "actions") {
  if (!(error instanceof ApiError)) return [];
  const root = `rules.${index}.${part}.`;
  return Object.entries(error.errors ?? {}).flatMap(([path, messages]) => {
    const normalized = path.replace(/\[(\d+)\]/gu, ".$1").replace(/^Rules\./u, "rules.").replace(`.${part[0].toUpperCase()}${part.slice(1)}.`, `.${part}.`);
    if (!normalized.startsWith(root)) return [];
    const item = /^(\d+)(?:\.|$)/u.exec(normalized.slice(root.length));
    return item ? messages.map((message) => [Number(item[1]), message] as const) : [];
  });
}

function rulesToEdit(read: FormRulesResponse) {
  if (read.revision > 0 || read.suggestedRules == null) return { rules: read.rules };
  return { rules: read.suggestedRules.map(({ event, conditions, actions }: FormTemplateRule): FormRule => ({
    event,
    conditions: conditions.map(({ fieldId, operator, values }) => ({ fieldId, operator, values })),
    actions,
  })) };
}

function RulesHistory({ id }: { readonly id: string }) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const [page, setPage] = useState(1);
  const [selected, select] = useState<number | null>(null);
  const query = useQuery({ queryKey: [...formRulesQueryKey(id), "revisions", page],
    queryFn: ({ signal }) => fetchFormRuleRevisions(id, { page, pageSize: 10 }, signal), meta: { silent: true } });
  const revision = useQuery({ queryKey: [...formRulesQueryKey(id), "revision", selected],
    queryFn: ({ signal }) => fetchFormRuleRevision(id, selected ?? 0, signal), enabled: selected !== null, meta: { silent: true } });
  if (query.isPending) return <FormSkeleton zones={1} />;
  if (query.isError) return <FormError message={apiErrorMessage(query.error, t)} />;
  return <div className="flex flex-col gap-3">
    {query.data.items.map((item) => <div key={item.revision} className="flex flex-wrap items-center gap-2 border-b border-[var(--borde)] pb-2">
      <Button type="button" variant="link" onClick={() => select(item.revision)} aria-pressed={selected === item.revision}>
        {t("forms:rules.revision", { n: format.formatInteger(item.revision) })}
      </Button>
      <DateText value={item.savedAtUtc} kind="dateTime" /><span>{item.savedBy}</span>
    </div>)}
    {query.data.hasPrevious || query.data.hasNext ? <div className="flex gap-2">
      <Button type="button" variant="outline" disabled={!query.data.hasPrevious} onClick={() => setPage((value) => value - 1)}>{t("common:pagination.previous")}</Button>
      <Button type="button" variant="outline" disabled={!query.data.hasNext} onClick={() => setPage((value) => value + 1)}>{t("common:pagination.next")}</Button>
    </div> : null}
    {revision.isError ? <FormError message={apiErrorMessage(revision.error, t)} /> : null}
    {revision.data?.rules.map((rule, index) => <Section key={index} title={t("forms:rules.name", { n: format.formatInteger(index + 1) })}>
      <SectionFields><RuleSummary rule={rule} data={revision.data} /></SectionFields>
    </Section>)}
  </div>;
}

export function RulesSection({ id, me, data, reload, recordCount }: RulesProps) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const { phone } = useAppChrome();
  const format = useFormat();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [attempted, setAttempted] = useState(false);
  const [detail, setDetail] = useState<{ index: number; trigger: HTMLElement | null } | null>(null);
  const [proposing, setProposing] = useState(false);
  const [moved, setMoved] = useState<number | null>(null);
  const band = useFormBand(id, me, data.hasPublishedVersion);
  const read = { ...data, version: data.revision };
  const editor = useEditForm({ read, toValues: rulesToEdit });
  const rules = editor.form.watch("rules");
  const isDirty = editor.form.formState.isDirty;
  const fromTemplate = editor.version === 0 && data.suggestedRules != null;
  const current = params.get("regla");
  const opened = current != null ? Number(current) - 1 : -1;
  const inline = Number.isSafeInteger(opened) ? rules[opened] : undefined;
  const editorRef = useOpenItemFocus(inline ? String(opened) : undefined, opened);
  const base = formRulesPath(id);
  const history = editor.version > 0 && params.get("historial") === "1";
  const select = (position: number | null) => setParams(position === null ? {} : { regla: String(position + 1) }, { replace: true });
  const save = useMutation({ mutationFn: (next: FormRule[]) => updateFormRules(id, { rules: next, revision: editor.version }), meta: { silent: true } });
  const loadLatest = () => {
    void reload().then((next) => {
      if (!next) return;
      editor.resetTo({ ...next, version: next.revision });
      select(null);
      save.reset();
      setAttempted(false);
    });
  };
  const pageEdit = useEditPage({ isDirty, error: save.error,
    onSeeNew: loadLatest, onContinueEditing: save.reset,
    errorMessage: (error) => !error || (error instanceof ApiError && Object.keys(error.errors ?? {}).length > 0) ? null : apiErrorMessage(error, t) });
  const historyTitle = t("forms:rules.historyTitle");
  const back = { to: formsPath, label: t("forms:form.backToList") };
  const rulesBack = { to: base, label: t("forms:rules.title") };
  const prepared = prepareRules(rules, data.questions, fromTemplate ? unavailableSuggestionOptions(data) : undefined,
    withdrawnRuleOptions(data.selectedOptions.questionOptions));
  function update(next: FormRule[]) {
    editor.form.setValue("rules", next, { shouldDirty: true });
    if (save.error) save.reset();
  }
  function replaceRule(position: number, rule: FormRule) {
    update(rules.map((item, index) => index === position ? rule : item));
  }
  function moveRule(from: number, to: number) {
    const next = [...rules];
    [next[from], next[to]] = [next[to], next[from]];
    update(next);
    setMoved(to);
  }
  function persist() {
    setAttempted(true);
    if (prepared.issues.length) { select(prepared.issues[0].rule); return; }
    save.mutate(prepared.rules, { onSuccess: (response) => {
      editor.resetTo({ ...data, rules: prepared.rules, revision: response.revision, version: response.revision });
      setAttempted(false);
      select(null);
      toastSuccess(t("forms:rules.saved"));
      void reload();
    }, onError: (error) => {
      const paths = Object.keys(error instanceof ApiError ? error.errors ?? {} : {});
      const match = paths.map((key) => /^rules(?:\[|\.)(\d+)/iu.exec(key)).find(Boolean);
      if (match) select(Number(match[1]));
    } });
  }
  function editRule(rule: FormRule, index: number) {
    const own = attempted ? prepared.issues.filter((issue) => issue.rule === index) : [];
    // Cada condición o acción junta lo que frena la pantalla y lo que respondió el servidor, sin repetir un mismo texto.
    const errors = (field: "action" | "condition") => {
      const found: Record<number, string[]> = {};
      const local = own.flatMap((issue) => issue[field] === undefined ? [] : [[issue[field], t(`forms:rules.issues.${issue.code}`, { name: issue.name })] as const]);
      for (const [position, message] of [...local, ...ruleErrorAt(save.error, index, field === "action" ? "actions" : "conditions")]) {
        const list = found[position] ??= [];
        if (!list.includes(message)) list.push(message);
      }
      return found;
    };
    const conditionErrors = Object.fromEntries(Object.entries(errors("condition")).map(([position, messages]) => [position, messages.join(" ")]));
    return <div ref={editorRef} tabIndex={-1} className="flex min-w-0 flex-col gap-4 outline-none">
      {own.filter((issue) => issue.condition === undefined && issue.action === undefined).map(({ code }) => <FormError key={code} message={t(`forms:rules.issues.${code}`)} />)}
      <FormField label={t("forms:rules.when")}><Picker value={rule.event} disabled={save.isPending}
        options={ruleEvents.map((event) => ({ value: event, label: t(`forms:rules.event.${event}`) }))} onChange={(value) => {
          const event = ruleEvents.find((candidate) => candidate === value);
          if (event) replaceRule(index, { ...rule, event });
        }} /></FormField>
      <RuleConditions id={id} questions={data.questions} selected={data.selectedOptions.questionOptions} conditions={rule.conditions}
        disabled={save.isPending} errors={conditionErrors} onChange={(conditions) => replaceRule(index, { ...rule, conditions })} />
      <RuleActions id={id} rule={rule} references={data} allowedPdfEvent={pdfEvent(rules)} errors={errors("action")} disabled={save.isPending}
        fromTemplate={fromTemplate} onChange={(next) => replaceRule(index, next)} />
    </div>;
  }

  const saveButton = <Button type="button" disabled={!isDirty && !fromTemplate} pending={save.isPending} onClick={persist}>{t("forms:rules.save")}</Button>;
  const footer = (to: string) => <>
    <Button variant="outline" asChild><Link to={to} replace={to === base}>{t("common:actions.back")}</Link></Button>{saveButton}
  </>;
  const historyDisabled = fromTemplate ? t("forms:rules.templateHistory") : editor.version < 1 ? t("forms:rules.noHistory") : undefined;
  if (phone && history) return <Page title={historyTitle} backTo={rulesBack}><RulesHistory id={id} />{pageEdit.leaveDialog}</Page>;
  if (inline) return <Page title={t("forms:rules.name", { n: format.formatInteger(opened + 1) })} backTo={rulesBack}
    cover={phone ? undefined : { leading: format.formatInteger(opened + 1) }} summary={phone ? undefined : data.name} phoneSubtitle={data.name}
    footerActions actions={phone ? saveButton : footer(base)} banner={pageEdit.banner}>
    {phone ? <>{pageEdit.formError}{editRule(inline, opened)}</> : <div className="flex flex-col gap-3.5">
      {pageEdit.formError}
      <Surface className="rounded-2xl p-5">{editRule(inline, opened)}</Surface>
    </div>}
    {pageEdit.leaveDialog}
  </Page>;

  const limitReason = rules.length >= ruleLimit ? t("forms:rules.limit", { n: format.formatInteger(ruleLimit) }) : undefined;
  const rows = rules.map((rule, index) => ({ rule, index }));
  type Row = typeof rows[number];
  const n = (index: number) => format.formatInteger(index + 1);
  const identity = ({ rule, index }: Row) => <CompactIdentity id={String(index)} title={t(`forms:rules.eventShort.${rule.event}`)}
    label={`${t("forms:rules.name", { n: n(index) })}: ${t(`forms:rules.eventShort.${rule.event}`)}`} onOpen={(trigger) => setDetail({ index, trigger })}
    leading={<Avatar initials={n(index)} className="bg-[var(--marca-t)] text-[var(--marca-tx)]" />}
    // La lista ya no muestra la regla entera: lo que falta completar y que solo corre en algunos casos se dicen acá.
    status={prepared.issues.some((issue) => issue.rule === index) ? <StatusDot tone="warning" label={t("forms:rules.needsReview")} />
      : rule.conditions.length > 0 ? <span className="text-xs text-[var(--t2)]">{t("forms:rules.conditional")}</span> : null} />;
  const actionsOf = ({ rule }: Row) => rule.actions.map(({ kind }) => kind ? t(`forms:rules.actionKinds.${kind}`) : t("forms:rules.issues.actionRequired")).join(", ");
  const rowActions = ({ index }: Row) => <RowActions label={t("forms:rules.rowActions", { n: n(index) })} title={t("forms:rules.name", { n: n(index) })}
    pending={save.isPending} actions={[
      { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: NotebookText, onSelect: (trigger) => setDetail({ index, trigger }) },
      { label: t("forms:rules.menu.edit"), accessibleName: t("forms:rules.menu.edit"), icon: PencilIcon, onSelect: () => select(index) },
      { label: t("forms:rules.menu.up"), accessibleName: t("forms:rules.menu.up"), icon: ArrowUp, hidden: index === 0, onSelect: () => moveRule(index, index - 1) },
      { label: t("forms:rules.menu.down"), accessibleName: t("forms:rules.menu.down"), icon: ArrowDown, hidden: index === rules.length - 1, onSelect: () => moveRule(index, index + 1) },
      { label: t("forms:rules.menu.remove"), accessibleName: t("forms:rules.menu.remove"), icon: TrashIcon, destructive: true,
        onSelect: () => { setMoved(null); update(rules.filter((_, position) => position !== index)); } },
    ]} />;
  const columns: Column<Row>[] = [
    { id: "when", header: t("forms:rules.columns.when"), type: "custom", mobile: "primary", cell: identity },
    { id: "action", header: t("forms:rules.columns.action"), type: "custom", cell: actionsOf },
    { id: "actions", header: t("forms:rules.columns.actions"), type: "actions", cell: rowActions },
  ];
  // LC4-V4B-Reglas: «Desde texto» en la banda, la lista numerada y «Volver» y «Guardar reglas» en el pie. Lo que se usa de vez en
  // cuando (el historial y el diseño del PDF) va en el ⋮ de la banda.
  const canPropose = me.features.includes("assistant");
  const list = <div className="flex flex-col gap-3.5 max-md:m-3">
    {pageEdit.formError}
    <Section title={t("forms:rules.title")} headingIcon={<Workflow className="size-4" />} help={t("forms:rules.help")}
      action={{ label: t("forms:rules.add"), disabled: save.isPending, disabledReason: limitReason,
        onClick: () => { update([...rules, { event: "Received", conditions: [], actions: [] }]); select(rules.length); } }}>
      <DataTable columns={columns} rows={rows} rowKey={({ index }) => String(index)} emptyTitle={t("forms:rules.empty")}
        mobileRow={(row) => <CompactPhoneRow identity={identity(row)} summary={actionsOf(row)} trailing={rowActions(row)} />} />
    </Section>
    <p role="status" className="sr-only">{moved === null ? null : t("forms:rules.moved", { n: n(moved) })}</p>
    <SidePanel open={history} label={historyTitle} title={<h2 className="font-semibold">{historyTitle}</h2>}
      onClose={() => setParams({}, { replace: true })}>{history ? <RulesHistory id={id} /> : null}</SidePanel>
  </div>;
  const changeTab = (tab: FormTabKey) => { if (tab !== "rules") void navigate(formTabPath(id, tab)); };
  return <>
    <Page title={data.name} backTo={back} phoneBody="gray" summary={band.summary} footerActions actions={footer(formsPath)} banner={pageEdit.banner}
      cover={{ ...band.cover, phoneAction: canPropose ? <Button type="button" variant="outline"
        className="min-h-11 shrink-0 bg-[var(--superficie)] px-2 text-xs text-[var(--marca-tx)]"
        onClick={() => setProposing(true)}>{t("forms:rules.proposal.open")}</Button> : undefined }}
      barAction={canPropose && !phone ? { label: t("forms:rules.proposal.open"), onClick: () => setProposing(true) } : undefined}
      moreActions={{ label: t("forms:form.moreActions", { name: data.name }), items: [
        { label: t("forms:rules.history"), icon: History, disabledReason: historyDisabled, onSelect: () => setParams({ historial: "1" }, { replace: true }) },
        { label: t("forms:pdf.title"), icon: FileText, onSelect: () => { void navigate(formPdfDesignPath(id)); } },
      ] }}
      tabs={createFormTabs(t, "rules", changeTab, { rules: list }, { canReadForms: canReadForms(me), canReadRecords: canReadFormRecords(me),
        canManageRules: true, canManageSuggestions: canManageFormSuggestions(me), hasPublishedVersion: data.hasPublishedVersion, recordCount })} />
    {canPropose ? <RuleProposalDialog id={id} open={proposing} onOpenChange={setProposing}
      quota={data.conversationQuota} organization={activeOrganization(me)?.name} disabledReason={limitReason}
      onProposed={(rule) => { update([...rules, rule]); select(rules.length); }} refreshQuota={() => { void reload(); }} /> : null}
    {detail && rules[detail.index] ? <RuleDetailDialog title={t("forms:rules.name", { n: n(detail.index) })} rule={rules[detail.index]} data={data}
      trigger={detail.trigger} onClose={() => setDetail(null)} onEdit={() => { setDetail(null); select(detail.index); }} editDisabled={save.isPending} /> : null}
    {pageEdit.leaveDialog}
  </>;
}
