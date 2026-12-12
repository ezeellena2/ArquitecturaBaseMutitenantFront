import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import type { MeResponse } from "@/shared/api/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { IconButton } from "@/shared/ui/IconButton";
import { PencilIcon, TrashIcon } from "@/shared/ui/icons";
import { DateText } from "@/shared/ui/format/DateText";
import { Page } from "@/shared/ui/Page";
import { Picker } from "@/shared/ui/Picker";
import { SidePanel } from "@/shared/ui/SidePanel";
import { Section, SectionFields } from "@/shared/ui/Section";
import { toastSuccess } from "@/shared/ui/sonner";
import type { FormRule, FormRulesResponse } from "../../api/types";
import { fetchFormRuleRevision, fetchFormRuleRevisions, formRulesQueryKey, updateFormRules } from "../../api/workflow";
import { createFormTabs, formTabPath, type FormTabKey } from "../../lib/formTabs";
import { pdfEvent, prepareRules, ruleEvents, ruleLimit, ruleMessageParts } from "../../lib/rules";
import { canReadFormRecords, canReadForms, formPdfDesignPath, formsPath, formRulesPath } from "../../registration";
import { RuleActions } from "./RuleActions";
import { RuleConditions } from "./RuleConditions";

interface RulesProps {
  readonly id: string;
  readonly me: MeResponse;
  readonly data: FormRulesResponse;
  readonly reload: () => Promise<FormRulesResponse | undefined>;
  readonly recordCount?: number | null;
}

function ruleErrorAt(error: unknown, index: number, part: "conditions" | "actions") {
  if (!(error instanceof ApiError)) return {};
  const root = `rules.${index}.${part}.`;
  const entries = Object.entries(error.errors ?? {}).flatMap(([path, messages]) => {
    const normalized = path.replace(/\[(\d+)\]/gu, ".$1").replace(/^Rules\./u, "rules.").replace(`.${part[0].toUpperCase()}${part.slice(1)}.`, `.${part}.`);
    if (!normalized.startsWith(root)) return [];
    const item = /^(\d+)(?:\.|$)/u.exec(normalized.slice(root.length));
    return item && messages[0] ? [[Number(item[1]), messages[0]]] : [];
  });
  return Object.fromEntries(entries) as Record<number, string>;
}

function RuleSummary({ rule, data }: { readonly rule: FormRule; readonly data: FormRulesResponse }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const map = new Map(data.questions.map((question) => [question.fieldId, question]));
  const label = (key: string) => key === "number" ? t("rules.number") : key === "reason" ? t("rules.reason") : map.get(key)?.label ?? t("rules.missingQuestion");
  return <div className="flex flex-col gap-3">
    <p className="font-semibold">{t(`rules.event.${rule.event}`)}</p>
    {rule.conditions.length > 0 && <ul className="m-0 flex list-none flex-col gap-1.5 pl-4">
      {rule.conditions.map(({ fieldId, operator, values }, index) => {
        const question = map.get(fieldId);
        const block = question?.rowsOf ? map.get(question.rowsOf) : undefined;
        const value = values.map((id) => {
          const choice = question?.choices?.find(({ choiceId }) => choiceId === id)?.label
            ?? data.selectedOptions.questionOptions.find((option) => option.fieldId === fieldId && option.id === id)?.label;
          if (choice) return choice;
          if (question?.type === "YesNo") return format.formatBoolean(id === "true");
          if (question?.type === "Date") return format.formatDate(id);
          if (question?.type === "Number" || question?.type === "Calculation") return format.formatDecimalText(id);
          return id;
        }).join(", ");
        return <li key={index}>{block ? <>{t("rules.anyItem", { block: block.label })}{" "}</> : <>{t("rules.if")}{" "}</>}
          <strong>{label(fieldId)}</strong>{" "}{t(`rules.operators.${operator}`)} {value ? <strong>{value}</strong> : null}</li>;
      })}
    </ul>}
    {rule.actions.map((action, index) => {
      const detail = data.selectedOptions.roles.find((role) => role.id === action.roleId)?.name
        ?? data.selectedOptions.members.find((member) => member.userId === action.userId)?.name;
      return <div className="flex flex-col gap-1.5 rounded-md border border-[var(--borde)] px-3 py-2" key={index}>
        <div className="flex flex-wrap items-center gap-2">
          <strong>{action.kind ? t(`rules.actionKinds.${action.kind}`) : t("rules.issues.actionRequired")}</strong>
          {detail ? <span className="rounded bg-[var(--s2)] px-1.5">{detail}</span> : null}
          {action.attachPdf ? <span className="rounded bg-[var(--s2)] px-1.5">{t("rules.attachmentTag")}</span> : null}
        </div>
        {action.text ? <div className="whitespace-pre-wrap break-words rounded bg-[var(--s2)] px-2 py-1.5">
          {ruleMessageParts(action.text).map((part, position) => "text" in part ? part.text : <strong key={position}>{label(part.key)}</strong>)}
        </div> : null}
      </div>;
    })}
  </div>;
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
  const read = { ...data, version: data.revision };
  const editor = useEditForm({ read, toValues: (read) => ({ rules: read.rules }) });
  const rules = editor.form.watch("rules");
  const isDirty = editor.form.formState.isDirty;
  const current = params.get("regla");
  const opened = current != null ? Number(current) - 1 : -1;
  const inline = Number.isSafeInteger(opened) ? rules[opened] : undefined;
  const base = formRulesPath(id);
  const history = params.get("historial") === "1";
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
  const prepared = prepareRules(rules, data.questions);
  function update(next: FormRule[]) {
    editor.form.setValue("rules", next, { shouldDirty: true });
    if (save.error) save.reset();
  }
  function replaceRule(position: number, rule: FormRule) {
    update(rules.map((item, index) => index === position ? rule : item));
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
    const errors = (field: "action" | "condition") => ({ ...Object.fromEntries(own.flatMap((issue) => issue[field] === undefined
      ? [] : [[issue[field], t(`forms:rules.issues.${issue.code}`)]])), ...ruleErrorAt(save.error, index, field === "action" ? "actions" : "conditions") });
    return <div className="flex min-w-0 flex-col gap-4">
      {own.filter((issue) => issue.condition === undefined && issue.action === undefined).map(({ code }) => <FormError key={code} message={t(`forms:rules.issues.${code}`)} />)}
      <FormField label={t("forms:rules.when")}><Picker value={rule.event} disabled={save.isPending}
        options={ruleEvents.map((event) => ({ value: event, label: t(`forms:rules.event.${event}`) }))} onChange={(value) => {
          const event = ruleEvents.find((candidate) => candidate === value);
          if (event) replaceRule(index, { ...rule, event });
        }} /></FormField>
      <RuleConditions id={id} questions={data.questions} selected={data.selectedOptions.questionOptions} conditions={rule.conditions}
        disabled={save.isPending} errors={errors("condition")} onChange={(conditions) => replaceRule(index, { ...rule, conditions })} />
      <RuleActions id={id} rule={rule} references={data} allowedPdfEvent={pdfEvent(rules)} errors={errors("action")} disabled={save.isPending}
        onChange={(next) => replaceRule(index, next)} />
    </div>;
  }

  const saveButton = <Button type="button" disabled={!isDirty} pending={save.isPending} onClick={persist}>{t("forms:rules.save")}</Button>;
  if (phone && history) return <Page title={historyTitle} backTo={rulesBack}><RulesHistory id={id} />{pageEdit.leaveDialog}</Page>;
  if (phone && inline) return <Page title={t("forms:rules.name", { n: format.formatInteger(opened + 1) })} backTo={rulesBack}
    actions={saveButton} banner={pageEdit.banner}>{editRule(inline, opened)}{pageEdit.leaveDialog}</Page>;
  const list = <Section title={t("forms:rules.title")} help={t("forms:rules.help")}>
    <SectionFields className="flex flex-col gap-3">
      {pageEdit.formError}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={save.isPending}
          disabledReason={rules.length >= ruleLimit ? t("forms:rules.limit", { n: format.formatInteger(ruleLimit) }) : undefined}
          onClick={() => { update([...rules, { event: "Received", conditions: [], actions: [] }]); select(rules.length); }}>{t("forms:rules.add")}</Button>
        <Button type="button" variant="outline" disabledReason={editor.version < 1 ? t("forms:rules.noHistory") : undefined}
          onClick={() => setParams({ historial: "1" }, { replace: true })}>{t("forms:rules.history")}</Button>
        <Button variant="outline" asChild><Link to={formPdfDesignPath(id)}>{t("forms:pdf.title")}</Link></Button>
      </div>
      {rules.length === 0 ? <span>{t("forms:rules.empty")}</span> : null}
      {rules.map((rule, index) => {
        const n = format.formatInteger(index + 1);
        return <section className="flex flex-col gap-2 rounded-lg border border-[var(--borde)] p-3" key={index}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">{t("forms:rules.name", { n })}</h3>
            <div className="flex items-center gap-1">
              <IconButton label={t("forms:rules.edit", { n })} aria-expanded={index === opened} disabled={save.isPending}
                onClick={() => select(index === opened ? null : index)}><PencilIcon /></IconButton>
              <IconButton label={t("forms:rules.remove", { n })} disabled={save.isPending}
                onClick={() => { update(rules.filter((_, position) => position !== index)); select(null); }}><TrashIcon /></IconButton>
            </div>
          </div>
          {index === opened ? editRule(rule, index) : <RuleSummary rule={rule} data={data} />}
        </section>;
      })}
      <SidePanel open={history} label={historyTitle} title={<h2 className="font-semibold">{historyTitle}</h2>}
        onClose={() => setParams({}, { replace: true })}>{history ? <RulesHistory id={id} /> : null}</SidePanel>
    </SectionFields>
  </Section>;
  const changeTab = (tab: FormTabKey) => { if (tab !== "rules") void navigate(formTabPath(id, tab)); };
  return <>
    <Page title={data.name} backTo={back} actions={saveButton} banner={pageEdit.banner}
      tabs={createFormTabs(t, "rules", changeTab, { rules: list }, { canReadForms: canReadForms(me), canReadRecords: canReadFormRecords(me),
        canManageRules: true, hasPublishedVersion: data.questions.length > 0, recordCount })} />
    {pageEdit.leaveDialog}
  </>;
}
