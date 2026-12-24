import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import { DateField } from "@/shared/ui/fields/DateField";
import { FormField } from "@/shared/ui/FormField";
import { EmailField } from "@/shared/ui/fields/EmailField";
import { IconButton } from "@/shared/ui/IconButton";
import { TrashIcon } from "@/shared/ui/icons";
import { Picker } from "@/shared/ui/Picker";
import { Section, SectionFields } from "@/shared/ui/Section";
import type { FormLogicCondition } from "../../api/types";
import {
  conditionOperators, conditionReferenceProblem, isPresenceCondition, whatsappConditionReason, type ConditionOperator,
} from "../../lib/conditions";
import type { FormQuestionDraft } from "../../lib/formDraft";
import { questionReferenceId } from "../../lib/formDraftLogic";
import { formLimits } from "../../lib/formLimits";
import { LogicChoicePicker } from "./LogicChoicePicker";
import { LogicNumberInput } from "./LogicNumberInput";

interface Props {
  readonly sources: readonly FormQuestionDraft[];
  readonly conditions: readonly FormLogicCondition[];
  readonly editable: boolean;
  readonly appOnly?: boolean;
  readonly onUseAppOnly?: () => void;
  readonly error?: string;
  readonly onChange: (next: FormLogicCondition[]) => void;
}

export function ConditionsEditor({ sources, conditions, editable, appOnly, onUseAppOnly, error, onChange }: Props) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const max = formLimits.conditions;
  const limit = format.formatInteger(max);
  const disabledReason = sources.length === 0 ? t("formEditor.logic.noSources")
    : conditions.length >= max ? t("formEditor.logic.limit", { n: limit }) : undefined;
  const firstCondition = (source: FormQuestionDraft): FormLogicCondition => ({
    fieldId: questionReferenceId(source),
    operator: conditionOperators(source)[0] ?? "answered",
    values: [],
  });
  const edit = (index: number, next: FormLogicCondition) =>
    onChange(conditions.map((condition, i) => i === index ? next : condition));

  return <Section title={t("formEditor.logic.title")} help={t("formEditor.logic.help", { n: limit })} role="group" phone="loose">
    <SectionFields className="flex min-w-0 flex-col gap-2 md:p-3">
      {conditions.map((condition, index) => {
        const source = sources.find((question) => questionReferenceId(question) === condition.fieldId);
        const problem = conditionReferenceProblem(condition, source);
        const reason = source && !problem && !appOnly ? whatsappConditionReason(source, condition, sources, conditions.length) : null;
        const questions = sources.map((question) => ({
          value: questionReferenceId(question),
          label: question.label.trim() || t("formEditor.questions.untitled"),
        }));
        if (!source) questions.unshift({ value: condition.fieldId, label: t("formEditor.logic.missingQuestion") });
        const operators = [...new Set([...(source ? conditionOperators(source) : []), condition.operator])].map((operator) => ({
          value: operator, label: t(`formEditor.logic.operator.${operator}`),
        }));
        const changeValues = (values: string[]) => edit(index, { ...condition, values });
        return <div key={`${condition.fieldId}:${condition.operator}:${index}`} className="grid items-end gap-2 @lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <FormField label={t("formEditor.logic.question")} error={problem === "question" ? t("formEditor.logic.brokenReference") : undefined}>
            <Picker value={condition.fieldId} disabled={!editable} options={questions} onChange={(id) => {
              const next = sources.find((question) => questionReferenceId(question) === id);
              if (next && id !== condition.fieldId) edit(index, firstCondition(next));
            }} />
          </FormField>
          <FormField label={t("formEditor.logic.condition")}>
            <Picker value={condition.operator} disabled={!editable || !source} options={operators}
              onChange={(value) => {
                const operator = value as ConditionOperator;
                if (condition.operator !== operator) edit(index, { ...condition, operator, values: [] });
              }} />
          </FormField>
          <div className="min-w-0">
            {source && !isPresenceCondition(condition.operator)
              ? <ConditionValue source={source} condition={condition} disabled={!editable}
                error={problem === "option" ? t("formEditor.logic.brokenOption") : undefined} onChange={changeValues} />
              : null}
          </div>
          {editable ? <IconButton className="max-md:size-11" label={t("formEditor.logic.remove")}
            onClick={() => onChange(conditions.filter((_, i) => i !== index))}><TrashIcon aria-hidden="true" /></IconButton> : null}
          {reason ? <div className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-[var(--alerta-tx)] @lg:col-span-full">
            <p>{t(`formEditor.logic.whatsapp.${reason}`)}</p>
            {editable && onUseAppOnly ? <Button type="button" size="sm" variant="link" onClick={onUseAppOnly}>
              {t("publication.destination.switchToApp")}
            </Button> : null}
          </div> : null}
        </div>;
      })}
      {error ? <p role="alert" className="text-[0.8125rem] text-[var(--peligro)]">{error}</p> : null}
      {editable ? <div><Button type="button" variant="outline" size="sm" className="max-md:min-h-11" disabled={Boolean(disabledReason)} disabledReason={disabledReason}
        onClick={() => { if (!disabledReason && sources[0]) onChange([...conditions, firstCondition(sources[0])]); }}>
        <Plus aria-hidden="true" />{t("formEditor.logic.add")}
      </Button></div> : null}
    </SectionFields>
  </Section>;
}

function ConditionValue({ source, condition, disabled, error, onChange }: {
  source: FormQuestionDraft;
  condition: FormLogicCondition;
  disabled: boolean;
  error?: string;
  onChange: (values: string[]) => void;
}) {
  const { t } = useTranslation("forms");
  const label = t("formEditor.logic.value");
  const value = condition.values[0] ?? null;
  const update = (next: string | null) => onChange(next == null ? [] : [next]);
  if (source.kind === "Number") {
    return <LogicNumberInput label={label} disabled={disabled} value={value} decimals={Number(source.decimals) || 0} onChange={update} />;
  }
  if (source.kind === "Date") {
    return <FormField label={label}><DateField value={value} disabled={disabled} onChange={update} /></FormField>;
  }
  if (source.kind === "Email") {
    return <FormField label={label} error={error}><EmailField value={value} disabled={disabled} onChange={update} /></FormField>;
  }
  return <FormField label={label} error={error}>
    <LogicChoicePicker source={source} values={condition.values} multiple={source.kind !== "YesNo"} disabled={disabled} onChange={onChange} />
  </FormField>;
}
