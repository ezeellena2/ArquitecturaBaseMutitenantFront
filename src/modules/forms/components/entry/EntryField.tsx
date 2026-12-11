import { useTranslation } from "react-i18next";
import type { FormEntryQuestion } from "../../api/types";
import { selectedEntryOptions, type EntryValue } from "../../lib/recordForm";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { Textarea } from "@/shared/ui/textarea";
import { DateField } from "@/shared/ui/fields/DateField";

export interface EntryFieldProps {
  readonly question: FormEntryQuestion;
  readonly value?: EntryValue;
  readonly error?: string;
  readonly disabled?: boolean;
  readonly onChange: (value: EntryValue | undefined) => void;
  readonly onValidityChange?: (valid: boolean) => void;
}

export function EntryField({ question, value, error, disabled, onChange, onValidityChange }: EntryFieldProps) {
  const { t } = useTranslation(["forms", "format"]);
  const field = { label: question.label, help: question.help ?? undefined, required: question.required, error };
  const textValue = typeof value === "string" ? value : "";

  switch (question.type) {
    case "YesNo":
      return <FormField {...field}>
        <Picker disabled={disabled} value={typeof value === "boolean" ? String(value) : null}
          options={[{ value: "true", label: t("format:boolean.true") }, { value: "false", label: t("format:boolean.false") }]}
          onChange={(choice) => onChange(choice === "true")} />
      </FormField>;
    case "Choice":
    case "MultiChoice": {
      const choices = question.choices?.map(({ choiceId, label }) => ({ id: choiceId, text: label })) ?? [];
      const options = choices.map(({ id, text }) => ({ value: id, label: text }));
      const selected = selectedEntryOptions(value);
      return <FormField {...field}>
        {question.type === "MultiChoice"
          ? <Picker multiple disabled={disabled} max={question.maxSelections ?? undefined} options={options}
            value={selected.map(({ id }) => id)} onChange={(ids) => onChange(choices.filter(({ id }) => ids.includes(id)))} />
          : <Picker disabled={disabled} options={options} value={selected[0]?.id ?? null}
            onChange={(id) => onChange(choices.find((choice) => choice.id === id))} />}
      </FormField>;
    }
    case "Number":
    case "Date":
      return <div className="w-42 max-w-full max-md:w-45">
        <FormField {...field}>
          {question.type === "Date"
            ? <DateField disabled={disabled} value={textValue || null} onChange={(date) => onChange(date ?? undefined)}
              onValidityChange={onValidityChange} />
            : <Input disabled={disabled} inputMode="decimal" className="text-right tabular-nums"
              value={textValue} onChange={(event) => onChange(event.target.value)} />}
        </FormField>
      </div>;
    case "LongText":
      return <FormField {...field}>
        <Textarea disabled={disabled} value={textValue} maxLength={question.maxLength ?? undefined}
          className="min-h-[calc(2lh+1rem+2px)] max-h-[calc(6lh+1rem+2px)] leading-[1.5] max-md:min-h-[calc(2lh+1.5rem+2px)] max-md:max-h-[calc(6lh+1.5rem+2px)]"
          onChange={(event) => onChange(event.target.value)} />
      </FormField>;
    case "ShortText":
      return <FormField {...field}>
        <Input disabled={disabled} value={textValue} maxLength={question.maxLength ?? undefined}
          onChange={(event) => onChange(event.target.value)} />
      </FormField>;
    default:
      return <ReadOnlyField label={question.label}>{t("forms:records.unanswered")}</ReadOnlyField>;
  }
}
