import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LockKeyhole } from "lucide-react";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DateField } from "@/shared/ui/fields/DateField";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import type { FormTemplateCatalog, FormTemplateQuestion } from "../../api/platformTemplates";
import type { FormTemplateRule } from "../../api/templates";
import { locationPresenceOperators } from "../../lib/recordFilters";
import {
  conditionOperatorsForRule, emailRecipientKinds, pdfEvent, ruleActionKinds, ruleAttachesPdf, ruleEvents, ruleLimit,
  ruleMessageQuestions, ruleNeedsMessage, rulePdfIssue, ruleStepLimit, ruleUsesTemplate,
} from "../../lib/rules";
import { RuleMessageField, type RuleMessageOption } from "../rules/RuleMessageField";
import { LogicNumberInput } from "../logic/LogicNumberInput";

type Condition = FormTemplateRule["conditions"][number];
type Action = FormTemplateRule["actions"][number];
type ConfirmChange = (title: string, detail: string, apply: () => void) => void;
interface RuleReferences {
  readonly questions: readonly FormTemplateQuestion[];
  readonly catalogs: readonly FormTemplateCatalog[];
}

export function TemplateRulesEditor({ rules, questions, catalogs, editable, onChange }: RuleReferences & {
  rules: readonly FormTemplateRule[];
  editable: boolean;
  onChange: (rules: FormTemplateRule[]) => void;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const [open, setOpen] = useState<number | null>(null);
  const allowedPdfEvent = pdfEvent(rules);
  return <>
    {rules.length === 0 ? <p className="text-sm text-[var(--t2)]">{t("rules.empty")}</p> : null}
    {rules.map((rule, index) => {
      const n = format.formatInteger(index + 1);
      return <div className="rounded-lg border border-[var(--borde)]" key={index}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-3">
          <div className="min-w-0">
            <div className="font-semibold">{t("rules.name", { n })}</div>
            <div className="text-sm text-[var(--t2)]">{t(`rules.event.${rule.event}`)}</div>
            {open !== index ? <ol className="mt-2 list-decimal pl-5 text-sm">{rule.actions.map(({ kind }, at) =>
              <li key={at}>{t(`rules.actionKinds.${kind}`)}</li>)}</ol> : null}
          </div>
          <Button type="button" size="sm" variant="outline" aria-expanded={open === index} onClick={() => setOpen(open === index ? null : index)}>
            {open === index ? t("common:actions.close") : editable ? t("rules.edit", { n }) : t("rules.name", { n })}
          </Button>
        </div>
        {open === index ? <RuleEditor rule={rule} questions={questions} catalogs={catalogs}
          allowedPdfEvent={allowedPdfEvent} editable={editable}
          onChange={(next) => onChange(rules.map((value, at) => at === index ? next : value))}
          onRemove={() => { onChange(rules.filter((_, at) => at !== index)); setOpen(null); }} /> : null}
      </div>;
    })}
    {editable ? <Button type="button" size="sm" variant="outline" className="self-start" 
      disabledReason={rules.length >= ruleLimit ? t("forms:rules.limit", { n: format.formatInteger(ruleLimit) }) : undefined}
      onClick={() => { onChange([...rules, { event: "Received", conditions: [], actions: [] }]); setOpen(rules.length); }}>{t("rules.add")}</Button> : null}
  </>;
}

function RuleEditor({ rule, questions, catalogs, allowedPdfEvent, editable, onChange, onRemove }: RuleReferences & {
  rule: FormTemplateRule;
  allowedPdfEvent: FormTemplateRule["event"];
  editable: boolean;
  onChange: (rule: FormTemplateRule) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation(["forms", "formsLibrary"]);
  const format = useFormat();
  const [replacement, setReplacement] = useState<{ title: string; detail: string; apply: () => void } | null>(null);
  const change = (value: Partial<FormTemplateRule>) => onChange({ ...rule, ...value });
  const confirm: ConfirmChange = (title, detail, apply) => setReplacement({ title, detail, apply });
  const questionOptions = questions.map(({ fieldId, label, rowsOf }) => ({ value: fieldId,
    label: rowsOf ? t("forms:rules.blockQuestion", { block: questions.find((item) => item.fieldId === rowsOf)?.label ?? "", question: label }) : label }));
  const tokens: RuleMessageOption[] = [{ value: "number", label: t("forms:rules.number"), sample: "VIS-000001" },
    ...(rule.event === "Rejected" ? [{ value: "reason", label: t("forms:rules.reason"), sample: t("forms:rules.reason") }] : []),
    ...ruleMessageQuestions(questions).map(({ fieldId, label, type }) => ({ value: fieldId, label,
      sample: type === "Rows" ? questions.filter(({ rowsOf }) => rowsOf === fieldId).map((item) => item.label).join(" · ") : label,
      startOnNewLine: type === "Rows" })),
  ];
  function moveAction(index: number, distance: -1 | 1) {
    const actions = [...rule.actions];
    const dest = index + distance;
    [actions[index], actions[dest]] = [actions[dest], actions[index]];
    change({ actions });
  }
  return <div className="grid gap-4 border-t border-[var(--borde)] p-3">
    <FormField label={t("forms:rules.when")}><Picker value={rule.event} disabled={!editable}
      options={ruleEvents.map((value) => ({ value, label: t(`forms:rules.event.${value}`) }))}
      onChange={(value) => { const event = ruleEvents.find((item) => item === value); if (event) change({ event }); }} /></FormField>
    <div className="grid gap-3">
      {rule.conditions.map((condition, index) => {
        const question = questions.find(({ fieldId }) => fieldId === condition.fieldId);
        return <div key={index} className="grid items-start gap-2 rounded border border-[var(--borde)] p-3 md:grid-cols-2">
          <FormField label={t("forms:rules.if")} required error={condition.fieldId && !question ? t("forms:rules.missingQuestion") : undefined}>
            <Picker value={condition.fieldId || null} disabled={!editable} options={questionOptions}
              onChange={(fieldId) => {
                const selected = questions.find((item) => item.fieldId === fieldId);
                if (!selected || fieldId === condition.fieldId) return;
                const updated = { fieldId: selected.fieldId, operator: conditionOperatorsForRule(selected)[0], values: [], catalogRef: selected.catalogRef };
                const apply = () => change({ conditions: rule.conditions.map((item, at) => at === index ? updated : item) });
                if (condition.values.length) confirm(t("formsLibrary:changeCondition"), t("formsLibrary:resetConditionValue"), apply);
                else apply();
              }} /></FormField>
          {question ? <ConditionFields question={question} condition={condition} catalogs={catalogs} editable={editable} confirm={confirm}
            onChange={(value) => change({ conditions: rule.conditions.map((item, at) => at === index ? value : item) })} /> : null}
          {editable ? <Button type="button" size="sm" variant="outline" className="justify-self-start"
            onClick={() => change({ conditions: rule.conditions.filter((_, at) => at !== index) })}>
            {t("forms:rules.removeCondition", { n: format.formatInteger(index + 1) })}</Button> : null}
        </div>;
      })}
      {editable ? <Button type="button" size="sm" variant="outline" className="justify-self-start"
        disabled={rule.conditions.length >= ruleStepLimit || !questions.length}
        onClick={() => {
          const question = questions[0];
          if (question) change({ conditions: [...rule.conditions,
            { fieldId: question.fieldId, operator: conditionOperatorsForRule(question)[0], values: [], catalogRef: question.catalogRef }] });
        }}>{t("forms:rules.addCondition")}</Button> : null}
    </div>
    <div className="grid gap-3">
      {rule.actions.map((action, index) => {
        const n = format.formatInteger(index + 1);
        const error = rulePdfIssue(rule, index, allowedPdfEvent)
          ?? (action.kind === "RequestApproval" && (rule.event !== "Received" || index !== rule.actions.length - 1) ? "approvalOrder" : undefined);
        const set = (next: Action) => change({ actions: rule.actions.map((item, at) => at === index ? next : item) });
        return <div className="grid gap-3 rounded border border-[var(--borde)] p-3" key={index}>
          <FormField label={t("forms:rules.action", { n })} error={error ? t(`forms:rules.issues.${error}`) : undefined}>
            <Picker value={action.kind} disabled={!editable} options={ruleActionKinds.map((value) => ({ value, label: t(`forms:rules.actionKinds.${value}`) }))}
              onChange={(value) => {
                const kind = ruleActionKinds.find((item) => item === value);
                if (!kind || kind === action.kind) return;
                const next: Action = { kind,
                  ...(ruleNeedsMessage(kind) && action.text ? { text: action.text } : {}),
                  ...(ruleAttachesPdf(kind) && action.attachPdf ? { attachPdf: true } : {}),
                  ...((kind === "NotifyRole" || kind === "RequestApproval") && action.roleHint ? { roleHint: action.roleHint } : {}),
                };
                const removed = [
                  action.text && !next.text ? t("forms:rules.message") : null,
                  action.roleHint && !next.roleHint ? t("formsLibrary:roleHint") : null,
                  action.attachPdf && !next.attachPdf ? t("forms:rules.attachPdf") : null,
                  action.emailRecipient ? t("forms:rules.emailRecipient") : null,
                  action.fieldId ? t("forms:rules.contact") : null,
                  action.submitterMayDecide ? t("forms:rules.allowSubmitter") : null,
                  action.rejectReasonRequired === false ? t("forms:rules.requireReason") : null,
                ].filter(Boolean);
                if (removed.length) confirm(t("formsLibrary:changeAction"), t("formsLibrary:removeActionValues", { fields: removed.join(", ") }), () => set(next));
                else set(next);
              }} />
          </FormField>
          <ActionFields action={action} questions={questions} catalogs={catalogs} tokens={tokens} editable={editable} confirm={confirm} onChange={set} />
          {editable ? <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" disabled={index === 0} onClick={() => moveAction(index, -1)}>{t("forms:rules.up", { n })}</Button>
            <Button type="button" size="sm" variant="outline" disabled={index === rule.actions.length - 1}
              onClick={() => moveAction(index, 1)}>{t("forms:rules.down", { n })}</Button>
            <Button type="button" size="sm" variant="outline"
              onClick={() => change({ actions: rule.actions.filter((_, at) => at !== index) })}>{t("forms:rules.removeAction", { n })}</Button>
          </div> : null}
        </div>;
      })}
      {editable ? <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" disabled={rule.actions.length >= ruleStepLimit}
          onClick={() => change({ actions: [...rule.actions, { kind: "RequestApproval" }] })}>{t("forms:rules.addAction")}</Button>
        <Button type="button" size="sm" variant="outline" onClick={onRemove}>{t("formsLibrary:removeRule")}</Button>
      </div> : null}
    </div>
    {replacement ? <ConfirmDialog open onOpenChange={(open) => { if (!open) setReplacement(null); }}
      title={replacement.title} description={replacement.detail} confirmLabel={t("formsLibrary:applyRuleChange")}
      destructive onConfirm={replacement.apply} /> : null}
  </div>;
}

function ConditionFields({ question, condition, catalogs, editable, confirm, onChange }: {
  question: FormTemplateQuestion;
  condition: Condition;
  catalogs: readonly FormTemplateCatalog[];
  editable: boolean;
  confirm: ConfirmChange;
  onChange: (condition: Condition) => void;
}) {
  const { t } = useTranslation(["forms", "formsLibrary"]);
  const format = useFormat();
  const catalog = catalogs.find(({ catalogRef }) => catalogRef === question.catalogRef);
  const operators = [...new Set([...conditionOperatorsForRule(question), condition.operator].filter(Boolean))];
  const presence = locationPresenceOperators.some((operator) => operator === condition.operator);
  const options = question.type === "Choice" || question.type === "MultiChoice"
    ? catalog?.items.map(({ code, text }) => ({ value: code, label: text }))
      ?? (question.options ?? []).map(({ choiceId, label }) => ({ value: choiceId, label })) : undefined;
  const booleanOptions = question.type === "YesNo" ? [true, false].map((value) => ({ value: String(value), label: format.formatBoolean(value) })) : undefined;
  const withValues = (values: string[]) => onChange({ ...condition, values, unavailable: undefined });
  const raw = condition.values[0] ?? "";
  const error = condition.unavailable ? t("formsLibrary:conditionUnavailable") : undefined;
  const valueLabel = t("formsLibrary:conditionValue");
  const updateSingleValue = (value: string | null) => withValues(value == null ? [] : [value]);
  return <>
    <FormField label={t("formsLibrary:comparison")}>
      <Picker value={condition.operator || null} disabled={!editable} options={operators.map((value) => ({ value, label: t(`forms:rules.operators.${value}`) }))}
        onChange={(operator) => {
          if (operator === condition.operator) return;
          const nextPresence = locationPresenceOperators.some((value) => value === operator);
          const resetValues = nextPresence || (question.type === "YesNo" && operator === "equals" && condition.values.length > 1);
          const next = resetValues ? { ...condition, operator, values: [], unavailable: undefined } : { ...condition, operator };
          if (resetValues && condition.values.length)
            confirm(t("formsLibrary:changeCondition"), t("formsLibrary:resetConditionValue"), () => onChange(next));
          else onChange(next);
        }} />
    </FormField>
    {!presence && (question.type === "Number" || question.type === "Calculation") ? <LogicNumberInput value={raw || null}
      label={valueLabel} decimals={8} disabled={!editable} onChange={updateSingleValue} />
      : !presence && catalog && catalog.source !== "Manual" ? <LockedValue label={valueLabel} />
      : !presence ? <FormField label={valueLabel} required error={error}>
      {options || (booleanOptions && condition.operator === "in")
        ? <Picker multiple options={options ?? booleanOptions ?? []} value={condition.values} disabled={!editable} onChange={withValues} />
        : booleanOptions
          ? <Picker options={booleanOptions}
            value={raw || null} disabled={!editable} onChange={updateSingleValue} />
          : question.type === "Date" ? <DateField value={raw || null} disabled={!editable} onChange={updateSingleValue} />
            : <Input value={raw} disabled={!editable} onChange={(event) => updateSingleValue(event.target.value)} />}
    </FormField> : null}
  </>;
}

function ActionFields({ action, questions, catalogs, tokens, editable, confirm, onChange }: RuleReferences & {
  action: Action;
  tokens: readonly RuleMessageOption[];
  editable: boolean;
  confirm: ConfirmChange;
  onChange: (action: Action) => void;
}) {
  const { t } = useTranslation(["forms", "formsLibrary"]);
  const email = action.kind === "SendEmail" ? action.emailRecipient : undefined;
  const role = action.kind === "NotifyRole" || action.kind === "RequestApproval" || email?.kind === "Role";
  const contact = action.kind === "SendCustomerPdf";
  const contactIds = new Set(catalogs.filter(({ source }) => source === "Contacts").map(({ catalogRef }) => catalogRef));
  const recipients = questions.filter(({ type, rowsOf, catalogRef }) => !rowsOf && (contact
    ? type === "Choice" && contactIds.has(catalogRef ?? "") : type === "Email"));
  const change = (value: Partial<Action>) => onChange({ ...action, ...value });
  const questionPicker = (value: string | null, update: (fieldId: string | null) => void) =>
    <Picker value={value} disabled={!editable} options={recipients.map(({ fieldId, label }) => ({ value: fieldId, label }))}
      onChange={update} />;
  return <>
    {action.kind === "SendEmail" ? <FormField label={t("forms:rules.emailRecipient")}>
      <Picker value={email?.kind ?? null} disabled={!editable}
        options={emailRecipientKinds.map((value) => ({ value, label: t(`forms:rules.emailKinds.${value}`) }))}
        onChange={(value) => {
          const kind = emailRecipientKinds.find((item) => item === value);
          if (!kind || kind === email?.kind) return;
          if (email?.fieldId) confirm(t("formsLibrary:changeAction"), t("formsLibrary:removeActionValues", { fields: t("forms:rules.chooseQuestion") }),
            () => change({ emailRecipient: { kind } }));
          else change({ emailRecipient: { kind } });
        }} />
    </FormField> : null}
    {role ? <>
      <LockedValue label={t("forms:rules.role")} />
      <FormField label={t("formsLibrary:roleHint")}><Input value={action.roleHint ?? ""} disabled={!editable}
        onChange={(event) => change({ roleHint: event.target.value || null })} /></FormField>
    </> : null}
    {action.kind === "NotifyMember" || email?.kind === "Member" ? <LockedValue label={t("forms:rules.member")} /> : null}
    {email?.kind === "Address" ? <LockedValue label={t("forms:rules.emailAddress")} /> : null}
    {email?.kind === "Answer" ? <FormField label={t("forms:rules.chooseQuestion")}>
      {questionPicker(email.fieldId ?? null, (fieldId) => change({ emailRecipient: { ...email, fieldId } }))}
    </FormField> : null}
    {contact ? <FormField label={t("forms:rules.contact")} error={recipients.length ? undefined : t("forms:rules.noContact")}>
      {questionPicker(action.fieldId ?? null, (fieldId) => change({ fieldId }))}
    </FormField> : null}
    {action.kind === "RequestApproval" ? <>
      <CheckboxField label={t("forms:rules.allowSubmitter")} help={t("forms:rules.allowSubmitterHelp")} checked={action.submitterMayDecide === true} disabled={!editable}
        onCheckedChange={(submitterMayDecide) => change({ submitterMayDecide })} />
      <CheckboxField label={t("forms:rules.requireReason")} help={t("forms:rules.requireReasonHelp")} checked={action.rejectReasonRequired !== false} disabled={!editable}
        onCheckedChange={(rejectReasonRequired) => change({ rejectReasonRequired })} />
    </> : null}
    {ruleNeedsMessage(action.kind) ? <RuleMessageField value={action.text ?? ""} options={tokens} disabled={!editable}
      onChange={(text) => change({ text })} /> : null}
    {ruleUsesTemplate(action.kind) ? <LockedValue label={t("forms:rules.template")} /> : null}
    {ruleAttachesPdf(action.kind) ? <CheckboxField label={t("forms:rules.attachPdf")} checked={action.attachPdf === true} disabled={!editable}
      onCheckedChange={(attachPdf) => change({ attachPdf })} /> : null}
  </>;
}

function LockedValue({ label }: { label: string }) {
  const { t } = useTranslation("formsLibrary");
  return <ReadOnlyField label={label} prefix={<LockKeyhole className="size-4" aria-hidden="true" />}>{t("orgChooses")}</ReadOnlyField>;
}
