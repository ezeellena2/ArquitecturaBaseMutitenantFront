import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { Button } from "@/shared/ui/button";
import { FormField } from "@/shared/ui/FormField";
import { IconButton } from "@/shared/ui/IconButton";
import { TrashIcon } from "@/shared/ui/icons";
import { Input } from "@/shared/ui/input";
import { Picker, type PickerOption } from "@/shared/ui/Picker";
import { DateField } from "@/shared/ui/fields/DateField";
import { LogicNumberInput } from "../logic/LogicNumberInput";
import { formRuleQuestionOptions } from "../../api/workflow";
import type { FormRuleCondition, FormRuleQuestion, FormRulesResponse } from "../../api/types";
import { conditionOperatorsForRule, ruleStepLimit } from "../../lib/rules";
import { locationPresenceOperators } from "../../lib/recordFilters";

type SelectedChoices = FormRulesResponse["selectedOptions"]["questionOptions"];
type QuestionOptions = typeof formRuleQuestionOptions;

interface ValuesProps {
  readonly condition: FormRuleCondition;
  readonly question: FormRuleQuestion;
  readonly error?: string;
  readonly disabled?: boolean;
  readonly onChange: (values: string[]) => void;
}

function RuleChoices({ id, selected, condition, question, error, disabled, onChange, questionOptions }: ValuesProps & { id: string; selected: SelectedChoices; questionOptions: QuestionOptions }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const [open, setOpen] = useState(false);
  const catalog = questionOptions(id, question.fieldId);
  const page = useResourceOptions(catalog, open && !disabled && question.hasCatalogOptions === true);
  const options: PickerOption[] = question.type === "YesNo"
    ? [true, false].map((value) => ({ value: String(value), label: format.formatBoolean(value) }))
    : question.hasCatalogOptions ? page.items.map(({ id: value, label }) => ({ value, label }))
      : (question.choices ?? []).map(({ choiceId: value, label }) => ({ value, label }));
  const saved = selected.filter((option) => option.fieldId === question.fieldId);
  const known = new Map([...saved, ...page.knownItems].map((option) => [option.id, option.label]));
  const withdrawn = saved.find((option) => !option.available && condition.values.includes(option.id) && !options.some(({ value }) => value === option.id));
  const selectedOptions = condition.values.map((value) => ({
    value, label: options.find((option) => option.value === value)?.label ?? known.get(value) ?? t("formEditor.logic.missingOption"),
  }));
  const common = { options, selectedOptions, disabled, remote: question.hasCatalogOptions ? page.remote : undefined, onOpenChange: setOpen };
  return <FormField label={t("formEditor.logic.value")} error={error ?? (withdrawn ? t("rules.unavailableOption", { name: withdrawn.label }) : undefined)}>
    {question.type === "YesNo" && condition.operator !== "in" ? <Picker {...common} value={condition.values[0] ?? null} onChange={(value) => onChange([value])} />
      : <Picker {...common} multiple value={condition.values} onChange={onChange} />}
  </FormField>;
}

function RuleConditionValue(props: ValuesProps & { id: string; selected: SelectedChoices; questionOptions: QuestionOptions }) {
  const { t } = useTranslation("forms");
  const { condition, disabled, error, onChange, question } = props;
  const raw = condition.values[0] ?? "";
  if (locationPresenceOperators.some((operator) => condition.operator === operator)) return null;
  if (question.type === "Choice" || question.type === "MultiChoice" || question.type === "YesNo") return <RuleChoices {...props} />;
  const label = t("formEditor.logic.value");
  if (question.type === "Number" || question.type === "Calculation") return <LogicNumberInput label={label} decimals={8} value={raw || null}
    disabled={disabled} onChange={(value) => onChange(value == null ? [] : [value])} />;
  return <FormField label={label} error={error}>
    {question.type === "Date" ? <DateField value={raw || null} disabled={disabled} onChange={(value) => onChange(value == null ? [] : [value])} />
      : <Input value={raw} disabled={disabled} onChange={(event) => onChange([event.target.value])} />}
  </FormField>;
}

export function RuleConditions({ id, questions, conditions, selected, errors, disabled, onChange, questionOptions = formRuleQuestionOptions, maxConditions = ruleStepLimit }: {
  readonly id: string;
  readonly questions: readonly FormRuleQuestion[];
  readonly conditions: readonly FormRuleCondition[];
  readonly selected: SelectedChoices;
  readonly errors: Readonly<Record<number, string | undefined>>;
  readonly disabled?: boolean;
  readonly onChange: (conditions: FormRuleCondition[]) => void;
  readonly questionOptions?: QuestionOptions;
  readonly maxConditions?: number;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const questionOf = (id: string) => questions.find(({ fieldId }) => fieldId === id);
  const nameOf = (question: FormRuleQuestion) => question.rowsOf
    ? t("rules.blockQuestion", { block: questionOf(question.rowsOf)?.label, question: question.label }) : question.label;
  const change = (index: number, next: FormRuleCondition) => onChange(conditions.map((value, position) => position === index ? next : value));
  return <div className="flex min-w-0 flex-col gap-3">
    <h2 className="text-sm font-semibold">{t("rules.if")}</h2>
    {conditions.map((condition, index) => {
      const question = questionOf(condition.fieldId);
      const fieldOptions = questions.map((item) => ({ value: item.fieldId, label: nameOf(item) }));
      if (!question && condition.fieldId) fieldOptions.push({ value: condition.fieldId, label: t("rules.missingQuestion") });
      const operators = question ? [...new Set([...conditionOperatorsForRule(question), condition.operator].filter(Boolean))] : [];
      const block = question?.rowsOf ? questionOf(question.rowsOf) : undefined;
      return <div className="grid min-w-0 items-end gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]" key={`${index}:${condition.fieldId}`}>
        {block ? <p className="text-sm text-[var(--t2)] md:col-span-full">{t("rules.anyItem", { block: block.label })}</p> : null}
        <FormField label={t("formEditor.logic.question")} error={errors[index]}>
          <Picker options={fieldOptions} value={condition.fieldId || null} disabled={disabled} onChange={(fieldId) => {
            if (fieldId === condition.fieldId) return;
            const next = questionOf(fieldId);
            if (next) change(index, { fieldId, operator: conditionOperatorsForRule(next)[0] ?? "", values: [] });
          }} />
        </FormField>
        <FormField label={t("formEditor.logic.condition")}>
          <Picker options={operators.map((operator) => ({ value: operator, label: t(`rules.operators.${operator}`) }))}
            value={condition.operator || null} disabled={disabled || !question}
            onChange={(operator) => { if (operator !== condition.operator) change(index, { ...condition, operator, values: [] }); }} />
        </FormField>
        <div className="min-w-0">
          {question ? <RuleConditionValue key={condition.operator} id={id} selected={selected} condition={condition} question={question} disabled={disabled}
            questionOptions={questionOptions}
            onChange={(values) => change(index, { ...condition, values })} /> : null}
        </div>
        <IconButton className="max-md:size-11" label={t("rules.removeCondition", { n: format.formatInteger(index + 1) })} disabled={disabled}
          onClick={() => onChange(conditions.filter((_, position) => position !== index))}><TrashIcon /></IconButton>
      </div>;
    })}
    <Button type="button" variant="outline" className="self-start" disabled={disabled || !questions.length}
      disabledReason={conditions.length >= maxConditions ? t("rules.limit", { n: format.formatInteger(maxConditions) }) : undefined}
      onClick={() => onChange([...conditions, { fieldId: "", operator: "", values: [] }])}>{t("rules.addCondition")}</Button>
  </div>;
}
