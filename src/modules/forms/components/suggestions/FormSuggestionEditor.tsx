import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { IconButton } from "@/shared/ui/IconButton";
import { TrashIcon } from "@/shared/ui/icons";
import { Picker } from "@/shared/ui/Picker";
import { fetchSuggestionDestinationQuestions, formSuggestionDestinationOptions, formSuggestionDestinationQuestionsKey,
  formSuggestionQuestionOptions, type FormSuggestion, type FormSuggestionDestination, type FormSuggestions } from "../../api/suggestions";
import { RuleConditions } from "../rules/RuleConditions";

const mapped = validationConstraints.FormSuggestion.mappings.maxItems;
const maxConditions = validationConstraints.FormSuggestion.conditions.maxItems;
const modes = ["Assistant", "Always"] as const;
type Mapping = FormSuggestion["mappings"][number];

export function FormSuggestionEditor({ id, scope, data, suggestion, assistant, disabled, error, errors, onDestination, onChange }: {
  id: string; scope: string | null; data: FormSuggestions; suggestion: FormSuggestion; assistant: boolean; disabled: boolean; error?: string;
  errors: Readonly<Record<number, string | undefined>>;
  onDestination: (value: FormSuggestionDestination) => void; onChange: (value: FormSuggestion) => void;
}) {
  const { t } = useTranslation(["forms", "errors"]);
  const format = useFormat();
  const [open, setOpen] = useState(false);
  const destination = data.selectedDestinations.find(({ id }) => id === suggestion.destinationId);
  const unavailable = destination && destination.state !== "Available";
  const editorDisabled = disabled || Boolean(unavailable);
  const options = formSuggestionDestinationOptions(id);
  const forms = useResourceOptions({ ...options, queryKeyRoot: [...options.queryKeyRoot, scope] }, open && !disabled);
  const chosen = destination ?? forms.knownItems.find(({ id }) => id === suggestion.destinationId);
  const questions = useQuery({
    queryKey: [...formSuggestionDestinationQuestionsKey(id, suggestion.destinationId), scope],
    queryFn: ({ signal }) => fetchSuggestionDestinationQuestions(id, suggestion.destinationId, signal),
    enabled: Boolean(suggestion.destinationId) && !unavailable, meta: { silent: true },
  });
  const sourceQuestions = data.source.questions.filter((item) => !item.rowsOf);
  const destinations = questions.data ?? [];
  const changeMapping = (position: number, next: Mapping) =>
    onChange({ ...suggestion, mappings: suggestion.mappings.map((item, index) => index === position ? next : item) });
  const used = (position: number, fieldId: string) => suggestion.mappings.some((item, index) => index !== position && item.toFieldId === fieldId);

  return <div className="flex min-w-0 flex-col gap-4">
    <FormField label={t("forms:suggestions.destination")} required error={error}>
      <Picker value={suggestion.destinationId || null} disabled={disabled} remote={forms.remote} onOpenChange={setOpen}
        options={forms.items.map((item) => ({ value: item.id, label: item.name }))}
        selectedOptions={chosen ? [{ value: chosen.id, label: chosen.name }] : []}
        onChange={(value) => {
          const selected = forms.knownItems.find((item) => item.id === value);
          if (selected && value !== suggestion.destinationId) {
            onDestination(selected);
            onChange({ ...suggestion, destinationId: value, mappings: [] });
          }
        }} />
    </FormField>
    {unavailable && destination ? <FormError message={t(`forms:suggestions.destinationState.${destination.state}`)} /> : null}
    <FormField label={t("forms:suggestions.mode")} required>
      <Picker value={assistant ? suggestion.mode : "Always"} disabled={editorDisabled || !assistant}
        options={(assistant ? modes : ["Always"] as const).map((value) => ({
          value, label: t(`forms:suggestions.modes.${value}.label`), description: t(`forms:suggestions.modes.${value}.help`),
        }))}
        onChange={(value) => { const mode = modes.find((mode) => mode === value); if (mode) onChange({ ...suggestion, mode }); }} />
    </FormField>
    <RuleConditions id={id} questions={data.source.questions} selected={data.source.selectedOptions} conditions={suggestion.conditions}
      questionOptions={formSuggestionQuestionOptions} maxConditions={maxConditions} disabled={editorDisabled} errors={errors}
      onChange={(conditions) => onChange({ ...suggestion, conditions })} />
    <h3 className="text-sm font-semibold">{t("forms:suggestions.mappings")}</h3>
    {questions.isError ? <FormError message={apiErrorMessage(questions.error, t)} /> : null}
    {suggestion.mappings.map((mapping, index) => {
      const source = sourceQuestions.find((item) => item.fieldId === mapping.fromFieldId);
      const targets = source ? destinations.filter((item) => item.type === source.type
        && (item.sourceQuestionIds?.includes(source.fieldId) ?? source.type !== "Choice")) : [];
      const target = targets.find((item) => item.id === mapping.toFieldId) ?? destination?.selectedQuestions.find((item) => item.id === mapping.toFieldId);
      const incompatible = Boolean(questions.data && mapping.toFieldId && !targets.some((item) => item.id === mapping.toFieldId));
      return <div key={index} className="grid min-w-0 items-end gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <FormField label={t("forms:suggestions.fromQuestion")} required>
          <Picker value={mapping.fromFieldId || null} disabled={editorDisabled}
            options={sourceQuestions.filter((item) => destinations.some((target) => target.type === item.type
              && (target.sourceQuestionIds?.includes(item.fieldId) ?? item.type !== "Choice")))
              .map((item) => ({ value: item.fieldId, label: item.label }))}
            selectedOptions={source ? [{ value: source.fieldId, label: source.label }] : []}
            onChange={(value) => changeMapping(index, { fromFieldId: value, toFieldId: "" })} />
        </FormField>
        <FormField label={t("forms:suggestions.toQuestion")} required error={incompatible ? t("forms:suggestions.incompatible") : undefined}>
          <Picker value={mapping.toFieldId || null} disabled={editorDisabled || !source || questions.isFetching}
            options={destinations.filter(({ id }) => !used(index, id)).map((item) => ({ value: item.id, label: item.label,
              disabledReason: targets.some(({ id }) => id === item.id) ? undefined : t("forms:suggestions.incompatible") }))}
            selectedOptions={target ? [{ value: target.id, label: target.label }] : []}
            onChange={(value) => changeMapping(index, { ...mapping, toFieldId: value })} />
        </FormField>
        <IconButton label={t("forms:suggestions.removeMapping", { n: format.formatInteger(index + 1) })} disabled={editorDisabled}
          onClick={() => onChange({ ...suggestion, mappings: suggestion.mappings.filter((_, position) => position !== index) })}><TrashIcon /></IconButton>
      </div>;
    })}
    <Button type="button" variant="outline" className="self-start" disabled={editorDisabled || destinations.length === 0}
      disabledReason={suggestion.mappings.length >= mapped ? t("forms:suggestions.mappingLimit", { n: format.formatInteger(mapped) }) : undefined}
      onClick={() => onChange({ ...suggestion, mappings: [...suggestion.mappings, { fromFieldId: "", toFieldId: "" }] })}>
      {t("forms:suggestions.addMapping")}
    </Button>
  </div>;
}
