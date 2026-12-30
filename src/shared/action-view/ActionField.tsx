import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { phoneDraftFromE164 } from "@/shared/phone/phoneInput";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { FormField } from "@/shared/ui/FormField";
import { Picker } from "@/shared/ui/Picker";
import { DateField } from "@/shared/ui/fields/DateField";
import { EmailField } from "@/shared/ui/fields/EmailField";
import { MoneyField } from "@/shared/ui/fields/MoneyField";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { PhoneField } from "@/shared/ui/fields/PhoneField";
import { TaxIdNumberField } from "@/shared/ui/fields/TaxIdNumberField";
import { taxIdValidationMessage } from "@/shared/ui/fields/taxIdValidation";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import { ActionRows } from "./ActionRows";
import { asMoney, isObject, withinLimits, type FieldProps } from "./fields";

function picker(props: FieldProps) {
  const { field, values, selected = [], options = [], remote, onOpenChange, disabled, onChange } = props;
  const ids = new Set(selected.map((item) => item.value));
  const labels = new Map([...selected, ...options].map((item) => [item.value, item.label]));
  const multiple = field.type === "choices";
  for (const { value, label } of values) {
    if (value == null) continue;
    if (multiple && isObject(value) && value.op === "remove" && typeof value.id === "string") {
      ids.delete(value.id);
      continue;
    }
    const id = multiple && isObject(value) && value.op === "add" ? value.id : value;
    if (typeof id !== "string" || !(labels.get(id) || label)?.trim()) return null;
    if (label && !labels.has(id)) labels.set(id, label);
    ids.add(id);
  }
  const choices = [...ids].map((value) => ({ value, label: labels.get(value)! }));
  const common = { disabled, options, remote, onOpenChange, selectedOptions: choices };
  if (!multiple) return <Picker {...common} value={choices[0]?.value ?? null} onChange={onChange} />;
  return <Picker {...common} multiple max={field.maxItems} value={[...ids]} onChange={(next) => {
    const after = new Set(next);
    onChange([
      ...next.filter((id) => !ids.has(id)).map((id) => ({ op: "add" as const, id })),
      ...[...ids].filter((id) => !after.has(id)).map((id) => ({ op: "remove" as const, id })),
    ]);
  }} />;
}

function input(props: FieldProps, currencies: readonly string[]) {
  const { field, values, onChange, disabled, phoneDraft, taxType } = props;
  const value = values[0]?.value;
  const text = typeof value === "string" ? value : "";
  const common = { disabled, required: field.required };
  switch (field.type) {
    case "email": return <EmailField {...common} value={text} maxLength={field.maxLength} onChange={onChange} />;
    case "text": return <Input {...common} value={text} maxLength={field.maxLength} onChange={(e) => onChange(e.target.value)} />;
    case "longText": return <Textarea {...common} value={text} maxLength={field.maxLength} onChange={(e) => onChange(e.target.value)} />;
    case "date": return <DateField {...common} value={text || null} onChange={onChange} />;
    case "taxId": return taxType?.isEnabled
      ? <TaxIdNumberField {...common} value={text} taxIdType={taxType} onChange={onChange} /> : null;
    case "phone": return <PhoneField {...common} value={phoneDraft === undefined ? phoneDraftFromE164(text) : phoneDraft} onChange={onChange} />;
    case "money": {
      const money = asMoney(value);
      if (!currencies.length || (value != null && (!money || !currencies.includes(money.currency)))) return null;
      return <MoneyField {...common} value={money} onChange={onChange} />;
    }
    case "decimal": case "integer":
      return <NumberField {...common} value={typeof value === "number" ? value : null}
        digits={field.type === "integer" ? 0 : undefined} onChange={onChange} />;
    case "choice": case "choices": case "record": return picker(props);
    default: return null;
  }
}

/** Dibuja una definición ya autorizada. Solo comunica ediciones locales y nunca propone un consentimiento. */
export function ActionField(props: FieldProps) {
  const { field, values, messages, disabled, onChange } = props;
  const format = useFormat();
  const { t } = useTranslation();
  const value = values[0]?.value;
  const invalid = typeof value === "number" && !withinLimits(field, value);
  const taxError = field.type === "taxId" && typeof value === "string" && props.taxType
    ? taxIdValidationMessage(t, props.taxType, value) : undefined;
  const error = props.error || values.find((item) => item.doubt)?.doubt || taxError || (invalid ? messages.invalid : undefined);
  const label = field.fieldName;
  const help = field.help ?? undefined;
  if (!label?.trim()) return <p role="alert">{messages.unavailable}</p>;
  if (field.type === "items") return <ActionRows {...props} error={error} />;
  if (field.type === "boolean" || field.type === "consent")
    return <CheckboxField label={label} help={help} error={error} disabled={disabled}
      checked={field.type === "consent" ? props.consent === true : value === true} onCheckedChange={onChange} />;
  const currencies = field.type === "money" ? format.referenceData?.currencies
    .filter((item) => item.isEnabled && item.minorUnits != null).map((item) => item.code) : undefined;
  const control = input(props, currencies ?? []);
  if (!control) return <p role="alert">{messages.unavailable}</p>;
  return <FormField label={label} help={help} error={error} required={field.required}>{control}</FormField>;
}
