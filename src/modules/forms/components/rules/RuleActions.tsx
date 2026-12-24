import { ArrowDown, ArrowUp } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import { locationCoordinates, locationMapHref } from "@/shared/format/location";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { foldText } from "@/shared/lib/text";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { FormField } from "@/shared/ui/FormField";
import { IconButton } from "@/shared/ui/IconButton";
import { TrashIcon } from "@/shared/ui/icons";
import { EmailField } from "@/shared/ui/fields/EmailField";
import { Picker, type PickerOption } from "@/shared/ui/Picker";
import type { FormRule, FormRuleAction, FormRulesResponse } from "../../api/types";
import type { FormTemplateRule } from "../../api/templates";
import { formRuleMemberOptions, formRuleRoleOptions, formRuleTemplateOptions } from "../../api/workflow";
import { emailRecipientKinds, fixRulePdfOrder, ruleActionKinds, ruleAttachesPdf, ruleMessageQuestions, ruleNeedsMessage,
  rulePdfIssue, ruleStepLimit, ruleUsesTemplate } from "../../lib/rules";
import { RuleMessageField, type RuleMessageOption } from "./RuleMessageField";

const noTemplate = "__no_template";
const exampleLocation = { latitude: -34.603722, longitude: -58.381592 };
type RulesReferences = Pick<FormRulesResponse, "questions" | "selectedOptions">;
type SuggestedRole = Pick<FormTemplateRule["actions"][number], "roleHint">;

function ResourcePicker<T extends { name: string }>({ label, value, resource, selected, disabled, roleHint, fromTemplate, onChange }: {
  readonly label: string;
  readonly value?: string | null;
  readonly resource: ResourceOptions<T>;
  readonly selected: readonly T[];
  readonly disabled?: boolean;
  readonly roleHint?: string | null;
  readonly fromTemplate?: boolean;
  readonly onChange: (id: string) => void;
}) {
  const { t } = useTranslation("forms");
  const [open, setOpen] = useState(false);
  const page = useResourceOptions(resource, open && !disabled);
  const suggestion = roleHint ? foldText(roleHint) : undefined;
  const option = (item: T): PickerOption => ({ value: resource.id(item), label: item.name,
    trailing: suggestion && suggestion === foldText(item.name) ? t("rules.suggestedRoleTag") : undefined });
  return <FormField label={label}><Picker value={value ?? null} options={page.items.map(option)}
    selectedOptions={[...selected, ...page.knownItems].map(option)} disabled={disabled} remote={page.remote}
    placeholder={roleHint ? t("rules.suggestedRole", { role: roleHint }) : fromTemplate ? t("rules.templateChoose") : undefined}
    onOpenChange={setOpen} onChange={onChange} /></FormField>;
}

function TemplateFields({ id, action, references, tokens, disabled, fromTemplate, onChange }: {
  readonly id: string;
  readonly action: FormRuleAction;
  readonly references: RulesReferences;
  readonly tokens: readonly RuleMessageOption[];
  readonly disabled?: boolean;
  readonly fromTemplate?: boolean;
  readonly onChange: (action: FormRuleAction) => void;
}) {
  const { t } = useTranslation("forms");
  const [open, setOpen] = useState(false);
  const options = useResourceOptions(formRuleTemplateOptions(id), open && !disabled);
  const known = [...options.knownItems, ...references.selectedOptions.templates];
  const selected = known.find(({ id }) => id === action.template?.templateId);
  const needsDocument = action.attachPdf || action.kind === "SendCustomerPdf";
  const pickerOptions = options.items.map((template) => ({ value: template.id, label: template.name, description: template.language,
    disabledReason: needsDocument && !template.documentHeader ? t("rules.documentTemplate") : undefined }));
  const lineTokens = tokens.filter(({ value }) => !references.questions.some(({ fieldId, type }) => fieldId === value && (type === "Rows" || type === "Location")))
    .map(({ value, label }) => ({ value: `{${value}}`, label }));

  return <div className="flex min-w-0 flex-col gap-2">
    <FormField label={t("rules.template")} error={needsDocument && selected && !selected.documentHeader ? t("rules.documentTemplate") : undefined}>
      <Picker options={pickerOptions} value={action.template?.templateId ?? (fromTemplate && action.template === undefined ? null : noTemplate)}
        placeholder={fromTemplate ? t("rules.templateChoose") : undefined}
        first={{ value: noTemplate, label: t("rules.noTemplate") }} selectedOptions={selected ? [{ value: selected.id, label: selected.name }] : []}
        disabled={disabled} remote={options.remote} onOpenChange={setOpen}
        onChange={(templateId) => {
          if (templateId === action.template?.templateId) return;
          const next = known.find((template) => template.id === templateId);
          onChange({ ...action, template: next ? { templateId, variables: next.variables.map(() => "") } : null });
        }} />
    </FormField>
    {action.template && selected?.variables.map(({ label }, index) => <FormField key={index} label={label}>
      <Picker options={lineTokens} value={action.template?.variables[index] || null} disabled={disabled} onChange={(value) => {
        if (!action.template) return;
        const variables = [...action.template.variables];
        variables[index] = value;
        onChange({ ...action, template: { ...action.template, variables } });
      }} />
    </FormField>)}
  </div>;
}

function RuleActionFields({ id, action, references, tokens, pdfError, pdfDisabledReason, fix, disabled, fromTemplate, onChange }: {
  readonly id: string;
  readonly action: FormRuleAction & SuggestedRole;
  readonly references: RulesReferences;
  readonly tokens: readonly RuleMessageOption[];
  readonly pdfError?: string;
  readonly pdfDisabledReason?: string;
  readonly fix?: { readonly label: string; readonly disabledReason?: string; readonly run: () => void };
  readonly disabled?: boolean;
  readonly fromTemplate?: boolean;
  readonly onChange: (action: FormRuleAction) => void;
}) {
  const { t } = useTranslation("forms");
  const email = action.kind === "SendEmail" ? action.emailRecipient ?? { kind: "Submitter" as const } : null;
  const showApproval = action.kind === "RequestApproval";
  const role = action.kind === "NotifyRole" || showApproval;
  const member = action.kind === "NotifyMember";
  const contacts = references.questions.filter(({ contactCatalog }) => contactCatalog);
  const useAttachment = ruleAttachesPdf(action.kind);
  return <>
    {email && <FormField label={t("rules.emailRecipient")}><Picker options={emailRecipientKinds.map((kind) => ({ value: kind, label: t(`rules.emailKinds.${kind}`) }))}
      value={email.kind} disabled={disabled} onChange={(value) => {
        const kind = emailRecipientKinds.find((candidate) => candidate === value);
        if (kind) onChange({ ...action, emailRecipient: { ...email, kind } });
      }} /></FormField>}
    {(role || email?.kind === "Role") && <ResourcePicker label={t("rules.role")} value={email ? email.roleId : action.roleId}
      resource={formRuleRoleOptions(id)} selected={references.selectedOptions.roles} disabled={disabled} roleHint={action.roleHint} fromTemplate={fromTemplate}
      onChange={(roleId) => onChange(email ? { ...action, emailRecipient: { ...email, roleId } } : { ...action, roleId })} />}
    {(member || email?.kind === "Member") && <ResourcePicker label={t("rules.member")} value={email ? email.userId : action.userId}
      resource={formRuleMemberOptions(id)} selected={references.selectedOptions.members} disabled={disabled} fromTemplate={fromTemplate}
      onChange={(userId) => onChange(email ? { ...action, emailRecipient: { ...email, userId } } : { ...action, userId })} />}
    {email?.kind === "Address" && <FormField label={t("rules.emailAddress")}><EmailField value={email.address ?? null} disabled={disabled}
      placeholder={fromTemplate ? t("rules.templateAddress") : undefined}
      onChange={(address) => onChange({ ...action, emailRecipient: { ...email, address } })} /></FormField>}
    {email?.kind === "Answer" && <FormField label={t("rules.chooseQuestion")}><Picker value={email.fieldId ?? null}
      options={references.questions.filter(({ type, rowsOf }) => type === "Email" && !rowsOf).map(({ fieldId, label }) => ({ value: fieldId, label }))}
      disabled={disabled} onChange={(fieldId) => onChange({ ...action, emailRecipient: { ...email, fieldId } })} /></FormField>}
    {action.kind === "SendCustomerPdf" && <FormField label={t("rules.contact")}>
      <Picker value={action.fieldId ?? null} options={contacts.map(({ fieldId, label }) => ({ value: fieldId, label }))}
        placeholder={t("rules.chooseQuestion")} disabled={disabled} disabledReason={contacts.length === 0 ? t("rules.noContact") : undefined}
        onChange={(fieldId) => onChange({ ...action, fieldId })} />
    </FormField>}
    {showApproval && <>
      <CheckboxField label={t("rules.allowSubmitter")} help={t("rules.allowSubmitterHelp")} checked={action.submitterMayDecide === true}
        disabled={disabled} onCheckedChange={(submitterMayDecide) => onChange({ ...action, submitterMayDecide })} />
      <CheckboxField label={t("rules.requireReason")} help={t("rules.requireReasonHelp")} checked={action.rejectReasonRequired !== false}
        disabled={disabled} onCheckedChange={(rejectReasonRequired) => onChange({ ...action, rejectReasonRequired })} />
    </>}
    {ruleNeedsMessage(action.kind) && <RuleMessageField options={tokens} value={action.text ?? ""} disabled={disabled}
      onChange={(text) => onChange({ ...action, text })} />}
    {ruleUsesTemplate(action.kind) && <TemplateFields id={id} action={action} references={references} tokens={tokens}
      disabled={disabled} fromTemplate={fromTemplate} onChange={onChange} />}
    {useAttachment && <div data-rule-attachment><CheckboxField label={t("rules.attachPdf")} checked={action.attachPdf === true}
      disabled={disabled || pdfDisabledReason !== undefined} disabledReason={pdfDisabledReason}
      onCheckedChange={(attachPdf) => onChange({ ...action, attachPdf })} /></div>}
    {pdfError && <p role="alert" className="text-sm text-[var(--peligro)]">{pdfError}</p>}
    {fix && <Button type="button" className="self-start" size="sm" variant="outline" disabledReason={fix.disabledReason} onClick={fix.run}>{fix.label}</Button>}
  </>;
}

export function RuleActions({ id, rule, references, allowedPdfEvent, errors, disabled, fromTemplate, onChange }: {
  readonly id: string;
  readonly rule: FormRule;
  readonly references: RulesReferences;
  readonly allowedPdfEvent: FormRule["event"];
  readonly errors: Readonly<Record<number, readonly string[] | undefined>>;
  readonly disabled?: boolean;
  readonly fromTemplate?: boolean;
  readonly onChange: (rule: FormRule) => void;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const root = useRef<HTMLDivElement>(null);
  const focusAttachment = useRef<number | null>(null);
  const limit = t("rules.limit", { n: format.formatInteger(ruleStepLimit) });
  const questionSample = ({ label, type, choices }: RulesReferences["questions"][number]) => {
    if (type === "YesNo") return format.formatBoolean(true);
    if (type === "Number" || type === "Calculation") return format.formatInteger(10);
    if (type === "Date") return format.formatDate("2026-11-17");
    if (type === "Location") return [locationCoordinates(exampleLocation), locationMapHref(exampleLocation)].filter(Boolean).join("\n");
    return choices?.[0]?.label ?? label;
  };
  const tokens: RuleMessageOption[] = [{ value: "number", label: t("rules.number"), sample: "VIS-000001" },
    ...(rule.event === "Rejected" ? [{ value: "reason", label: t("rules.reason"), sample: t("rules.reason") }] : []),
    ...ruleMessageQuestions(references.questions).map((question) => {
      const block = question.type === "Rows";
      const fields = block ? references.questions.filter(({ rowsOf }) => rowsOf === question.fieldId).map(questionSample) : [];
      const exampleRow = fields.filter(Boolean).join(" · ");
      const sample = block ? [1, 2].map((n) => `${format.formatInteger(n)}.${exampleRow ? ` ${exampleRow}` : ""}`).join("\n") : questionSample(question);
      return { value: question.fieldId, label: question.label, sample, startOnNewLine: block };
    }),
  ];
  useLayoutEffect(() => {
    const index = focusAttachment.current;
    if (index === null) return;
    focusAttachment.current = null;
    root.current?.querySelectorAll<HTMLElement>("[data-rule-action]")[index]?.querySelector<HTMLElement>("[data-rule-attachment] button")?.focus();
  }, [rule.actions]);

  function move(index: number, offset: -1 | 1) {
    const adjacent = index + offset;
    if (adjacent < 0 || adjacent >= rule.actions.length) return;
    const actions = [...rule.actions];
    [actions[index], actions[adjacent]] = [actions[adjacent], actions[index]];
    onChange({ ...rule, actions });
  }

  return <div ref={root} className="flex min-w-0 flex-col gap-3">
    <h2 className="text-sm font-semibold">{t("rules.actions")}</h2>
    {rule.actions.map((action, index) => {
      const n = format.formatInteger(index + 1);
      const issue = rulePdfIssue(rule, index, allowedPdfEvent);
      const pdfDisabledReason = !action.attachPdf && rule.event !== allowedPdfEvent
        ? t(allowedPdfEvent === "Approved" ? "rules.issues.pdfOnApproval" : "rules.issues.pdfOnReceived") : undefined;
      const later = rule.actions.slice(index + 1).some(({ kind }) => kind === "BuildPdf");
      const set = (value: FormRuleAction) => onChange({ ...rule, actions: rule.actions.map((item, position) => position === index ? value : item) });
      const fix = issue === "pdfBeforeAttachment" ? { label: t(later ? "rules.movePdf" : "rules.addPdf"),
        disabledReason: !later && rule.actions.length >= ruleStepLimit ? limit : undefined,
        run: () => { focusAttachment.current = index + 1; onChange(fixRulePdfOrder(rule, index)); },
      } : undefined;
      return <div data-rule-action key={index} className="flex min-w-0 flex-col gap-3 rounded-lg border border-[var(--borde)] p-3">
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1"><FormField label={t("rules.action", { n })}>
            <Picker options={ruleActionKinds.map((kind) => ({ value: kind, label: t(`rules.actionKinds.${kind}`) }))}
              value={action.kind} disabled={disabled} onChange={(value) => {
                const kind = ruleActionKinds.find((candidate) => candidate === value);
                if (kind) set({ ...action, kind });
              }} />
          </FormField></div>
          <IconButton className="max-md:size-11" label={t("rules.up", { n })} disabled={disabled || index === 0} onClick={() => move(index, -1)}><ArrowUp aria-hidden="true" /></IconButton>
          <IconButton className="max-md:size-11" label={t("rules.down", { n })} disabled={disabled || index === rule.actions.length - 1} onClick={() => move(index, 1)}><ArrowDown aria-hidden="true" /></IconButton>
          <IconButton className="max-md:size-11" label={t("rules.removeAction", { n })} disabled={disabled}
            onClick={() => onChange({ ...rule, actions: rule.actions.filter((_, position) => position !== index) })}><TrashIcon /></IconButton>
        </div>
        <RuleActionFields id={id} action={action} references={references} tokens={tokens} disabled={disabled} fromTemplate={fromTemplate}
          pdfError={issue ? t(`rules.issues.${issue}`) : undefined} pdfDisabledReason={pdfDisabledReason} fix={fix} onChange={set} />
        {(errors[index] ?? []).filter((message) => !issue || message !== t(`rules.issues.${issue}`))
          .map((message) => <p key={message} role="alert" className="text-sm text-[var(--peligro)]">{message}</p>)}
      </div>;
    })}
    <Button type="button" variant="outline" className="self-start" disabled={disabled}
      disabledReason={rule.actions.length >= ruleStepLimit ? limit : undefined}
      onClick={() => onChange({ ...rule, actions: [...rule.actions, { kind: null }] })}>{t("rules.addAction")}</Button>
  </div>;
}
