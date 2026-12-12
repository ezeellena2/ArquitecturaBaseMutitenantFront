import { useState } from "react";
import { useTranslation } from "react-i18next";
import { NumberAmbiguousError } from "@/shared/format/parsers";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { formEntryOptionPages, formEntryOptionSource, type FormEntryOptionSource } from "../../api/entry";
import type { FormEntryOption, FormEntryQuestion } from "../../api/types";
import { selectedEntryOptions, type EntryDecimal, type EntryValue } from "../../lib/recordForm";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { Picker, type PickerProps } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { Textarea } from "@/shared/ui/textarea";
import { DateField } from "@/shared/ui/fields/DateField";
import { EmailField } from "@/shared/ui/fields/EmailField";

export interface EntryFieldProps {
  readonly question: FormEntryQuestion;
  readonly label?: string;
  readonly value?: EntryValue;
  readonly error?: string;
  readonly describedBy?: string;
  readonly disabled?: boolean;
  readonly formId?: string;
  readonly versionId?: string;
  readonly optionSource?: FormEntryOptionSource;
  readonly dependsOn?: { readonly label: string; readonly selected?: string; readonly changed?: boolean;
    readonly missingData?: string; readonly total?: number };
  readonly onChange: (value: EntryValue | undefined) => void;
  readonly onValidityChange?: (valid: boolean) => void;
}

function fieldProps({ question, label, error, describedBy }: EntryFieldProps) {
  return { label: label ?? question.label, help: question.help ?? undefined, required: question.required, error, describedBy, invalid: !!describedBy };
}

function pickerOption({ id, text, detail }: FormEntryOption) {
  return { value: id, label: text, description: detail };
}

function EntryChoices({ props, choices, picker = {}, warning }: {
  props: EntryFieldProps;
  choices: readonly FormEntryOption[];
  picker?: Pick<PickerProps, "remote" | "onOpenChange" | "disabledReason" | "placeholder" | "total">;
  warning?: string;
}) {
  const { t } = useTranslation("forms");
  const selected = selectedEntryOptions(props.value);
  const find = (id: string) => choices.find((choice) => choice.id === id) ?? selected.find((choice) => choice.id === id);
  const placeholder = picker.placeholder ?? (!props.disabled ? t("formEditor.preview.chooseOption") : undefined);
  const common = { ...picker, placeholder, options: choices.map(pickerOption), selectedOptions: selected.map(pickerOption), disabled: props.disabled };
  return <FormField {...fieldProps(props)} warning={warning}>
    {props.question.type === "MultiChoice"
      ? <Picker {...common} multiple max={props.question.maxSelections ?? undefined} value={selected.map(({ id }) => id)}
        onChange={(ids) => props.onChange(ids.flatMap((id) => find(id) ?? []))} />
      : <Picker {...common} value={selected[0]?.id ?? null}
        first={!props.question.required && selected.length ? { value: "", label: t("records.unanswered") } : undefined}
        onChange={(id) => props.onChange(id === "" ? null : find(id))} />}
  </FormField>;
}

function CatalogEntryField({ props, source }: { props: EntryFieldProps; source: FormEntryOptionSource }) {
  const { t } = useTranslation("forms");
  const [open, setOpen] = useState(false);
  const { dependsOn, question } = props;
  const missing = dependsOn?.missingData ?? question.options?.missingData;
  const waiting = dependsOn !== undefined && !dependsOn.selected;
  const reason = missing ? t("forms:recordEntry.missingData", { name: missing })
    : waiting ? t("forms:recordEntry.chooseFirst", { name: dependsOn.label }) : undefined;
  const page = useResourceOptions(formEntryOptionPages(source, question.fieldId, dependsOn?.selected),
    open && !reason && !props.disabled);
  const warning = dependsOn?.changed ? t("forms:recordEntry.sourceChanged", { name: dependsOn.label }) : undefined;
  return <EntryChoices props={props} choices={page.items} warning={warning}
    picker={{ disabledReason: reason, remote: page.remote, onOpenChange: setOpen,
      placeholder: missing ? t("forms:recordEntry.listUnavailable") : reason,
      total: page.remote.search ? undefined : page.remote.total ?? dependsOn?.total ?? question.options?.total }} />;
}

function NumberEntryField(props: EntryFieldProps) {
  const { t } = useTranslation("common");
  const format = useFormat();
  const [touched, setTouched] = useState(false);
  const decimal = props.value && typeof props.value === "object" && "kind" in props.value ? props.value : undefined;
  const error = props.error ?? (!props.describedBy && touched && decimal?.problem ? t(`common:fields.${decimal.problem}`) : undefined);

  function change(text: string) {
    let next: EntryDecimal;
    try {
      next = { kind: "decimal", text, canonical: format.parseDecimalText(text) };
    } catch (error) {
      next = { kind: "decimal", text, canonical: null, problem: error instanceof NumberAmbiguousError ? "numberAmbiguous" : "invalidNumber" };
    }
    props.onChange(next);
    props.onValidityChange?.(!next.problem);
  }

  return <div className="w-42 max-w-full max-md:w-45">
    <FormField {...fieldProps(props)} error={error}>
      <Input disabled={props.disabled || format.isLoading} inputMode="decimal" className="text-right tabular-nums"
        value={decimal?.text ?? (typeof props.value === "string" ? props.value : "")}
        onBlur={() => setTouched(true)} onChange={(event) => change(event.target.value)} />
    </FormField>
  </div>;
}

export function EntryField(props: EntryFieldProps) {
  const { t } = useTranslation(["forms", "format"]);
  const { question, value, disabled, onChange, onValidityChange, formId, versionId, dependsOn } = props;
  const source = props.optionSource ?? (formId && versionId ? formEntryOptionSource(formId, versionId) : undefined);
  const field = fieldProps(props);
  const textValue = typeof value === "string" ? value : "";

  switch (question.type) {
    case "YesNo":
      return <FormField {...field}>
        <Picker disabled={disabled} value={typeof value === "boolean" ? String(value) : null}
          placeholder={disabled ? undefined : t("forms:formEditor.preview.chooseOption")}
          options={[{ value: "true", label: t("format:boolean.true") }, { value: "false", label: t("format:boolean.false") }]}
          onChange={(choice) => onChange(choice === "true")} />
      </FormField>;
    case "Choice":
    case "MultiChoice":
      return question.catalogId && source
        ? <CatalogEntryField key={dependsOn?.selected ?? ""} props={props} source={source} />
        : <EntryChoices props={props} choices={question.choices?.map(({ choiceId, label }) => ({ id: choiceId, text: label })) ?? []} />;
    case "Number":
      return <NumberEntryField {...props} />;
    case "Date":
      return <div className="w-42 max-w-full max-md:w-45">
        <FormField {...field}>
          <DateField disabled={disabled} value={textValue || null} onChange={(date) => onChange(date ?? undefined)}
            invalidMessage={props.describedBy ? null : undefined} onValidityChange={onValidityChange} />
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
    case "Email":
      return <FormField {...field}>
        <EmailField disabled={disabled} value={textValue || null} maxLength={question.maxLength ?? undefined}
          onChange={(email) => onChange(email ?? undefined)} />
      </FormField>;
    default:
      return <ReadOnlyField label={question.label}>{t("forms:records.unanswered")}</ReadOnlyField>;
  }
}
