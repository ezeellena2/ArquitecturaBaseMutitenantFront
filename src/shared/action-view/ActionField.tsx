import { useId } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { phoneDraftFromE164 } from "@/shared/phone/phoneInput";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { Checkbox } from "@/shared/ui/checkbox";
import { InfoTip } from "@/shared/ui/InfoTip";
import { Label } from "@/shared/ui/label";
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
import { asMoney, effectiveSelection, withinLimits, type FieldProps } from "./fields";

function picker(props: FieldProps) {
  const { field, values, options = [], remote, onOpenChange, disabled, onChange } = props;
  const selection = effectiveSelection(field, values, props);
  if (!selection) return null;
  const { ids, choices } = selection;
  const common = { disabled, options, remote, onOpenChange, selectedOptions: choices };
  if (field.type !== "choices") {
    const current = choices[0]?.value ?? null;
    const first = !field.required && props.noneLabel ? { value: "", label: props.noneLabel } : undefined;
    return <Picker {...common} first={first} value={current} onChange={(value) => {
      const next = value === first?.value ? null : value;
      if (next !== current) onChange(next);
    }} />;
  }
  const resolvedEmpty = ids.size === 0 && options.length > 0 && !remote?.loading && !remote?.error && !values.some((item) => item.doubt);
  const placeholder = resolvedEmpty ? props.noneLabel : undefined;
  return <Picker {...common} multiple max={field.maxItems} placeholder={placeholder} value={[...ids]} onChange={(next) => {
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
  const id = useId();
  const format = useFormat();
  const { t } = useTranslation();
  const value = values[0]?.value;
  const amount = field.type === "money" ? asMoney(value)?.amount : value;
  const invalid = typeof amount === "number" && !withinLimits(field, amount);
  const taxError = field.type === "taxId" && typeof value === "string" && props.taxType
    ? taxIdValidationMessage(t, props.taxType, value) : undefined;
  const error = props.error || values.find((item) => item.doubt)?.doubt || taxError || (invalid ? messages.invalid : undefined);
  const label = field.fieldName;
  const help = field.help ?? undefined;
  if (!label?.trim()) return <p role="alert">{messages.unavailable}</p>;
  if (field.type === "items") return <ActionRows {...props} error={error} />;
  if (field.type === "boolean") {
    const description = [help && id + "-help", error && id + "-error"].filter(Boolean).join(" ");
    return <div>
      <div className="flex items-center gap-2">
        <Checkbox id={id} disabled={disabled} aria-invalid={!!error} aria-describedby={description || undefined}
          checked={typeof value === "boolean" ? value : "indeterminate"} onCheckedChange={(next) => onChange(next === true)} />
        <Label htmlFor={id}>{label}</Label>
        {help && <InfoTip id={id + "-help"} title={label} text={help} />}
      </div>
      {error && <p role="alert" id={id + "-error"} className="text-[var(--peligro)]">{error}</p>}
    </div>;
  }
  if (field.type === "consent")
    return <CheckboxField label={label} help={help} error={error} disabled={disabled}
      checked={props.consent === true} onCheckedChange={onChange} />;
  const currencies = field.type === "money" ? format.referenceData?.currencies
    .filter((item) => item.isEnabled && item.minorUnits != null).map((item) => item.code) : undefined;
  const control = field.type === "phone" && format.isLoading
    ? input({ ...props, phoneDraft: null }, [])
    : input(props, currencies ?? []);
  if (!control) return <p role="alert">{messages.unavailable}</p>;
  return <FormField label={label} help={help} error={error} required={field.required}>{control}</FormField>;
}
