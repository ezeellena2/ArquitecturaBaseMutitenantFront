/** Datos de presentación de K1. El adaptador resuelve las referencias y conserva la autoridad sobre cada edición. */
import type { AssistantActionContractField } from "@/shared/api/generated/assistant-actions";
import type { MoneyValue } from "@/shared/format/useFormat";
import type { RemoteOptions } from "@/shared/hooks/useResourceOptions";
import type { TaxIdTypeReference } from "@/shared/referenceData/referenceData";
import type { PhoneDraft } from "@/shared/ui/fields/PhoneField";
import type { PickerOption } from "@/shared/ui/pickerRows";

export interface FieldDefinition extends AssistantActionContractField {
  readonly fieldName: string;
  readonly help?: string | null;
  readonly itemFields?: readonly FieldDefinition[];
}

export interface FieldValue {
  readonly field: string;
  readonly value: unknown;
  readonly fieldName?: string | null;
  readonly label?: string | null;
  readonly before?: string | null;
  readonly doubt?: string | null;
  readonly rowLabels?: Readonly<Record<string, string>>;
}

// Un cambio local, nunca el cuerpo de una escritura. Las listas se corrigen por diferencias.
export type Edit = string | number | boolean | MoneyValue | PhoneDraft | null
  | readonly { op: "add" | "remove"; id: string }[];

export interface FieldContext {
  readonly noneLabel?: string;
  readonly options?: readonly PickerOption[];
  readonly selected?: readonly PickerOption[];
  readonly remote?: RemoteOptions;
  readonly onOpenChange?: (open: boolean) => void;
  readonly taxType?: TaxIdTypeReference;
  readonly rowTaxTypes?: Readonly<Record<string, TaxIdTypeReference>>;
  readonly consent?: boolean;
  readonly phoneDraft?: PhoneDraft | null;
}

export interface FieldProps extends FieldContext {
  readonly field: FieldDefinition;
  readonly values: readonly FieldValue[];
  readonly messages: { unavailable: string; invalid: string; editRows: string };
  readonly disabled?: boolean;
  readonly error?: string;
  readonly onChange: (value: Edit) => void;
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** El selector, sus dependientes y el resumen usan la misma selección con nombres autorizados. */
export function effectiveSelection(field: FieldDefinition, values: readonly FieldValue[], { selected = [], options = [] }: FieldContext = {}) {
  const multiple = field.type === "choices";
  const labels = new Map([...selected, ...options].map((item) => [item.value, item.label]));
  const ids = new Set(multiple || !values.length ? selected.map((item) => item.value) : []);
  for (const { value, label } of values) {
    if (value == null) continue;
    if (multiple && isObject(value) && value.op === "remove" && typeof value.id === "string") {
      ids.delete(value.id);
      continue;
    }
    if (multiple && (!isObject(value) || value.op !== "add")) return null;
    const id = multiple && isObject(value) ? value.id : value;
    if (typeof id !== "string") return null;
    if (label && !labels.has(id)) labels.set(id, label);
    ids.add(id);
  }
  if (!multiple && ids.size > 1) return null;
  if ([...ids].some((id) => !id.trim() || !labels.get(id)?.trim())) return null;
  return { ids, choices: [...ids].map((value) => ({ value, label: labels.get(value)! })) };
}

export function asMoney(value: unknown): MoneyValue | null {
  if (!isObject(value) || typeof value.currency !== "string") return null;
  const amount = typeof value.amount === "string" && value.amount.trim() ? Number(value.amount) : value.amount;
  return typeof amount === "number" && Number.isFinite(amount) ? { amount, currency: value.currency } : null;
}

export function withinLimits(field: FieldDefinition, value: number) {
  return (field.type !== "integer" || Number.isSafeInteger(value))
    && (field.minimum == null || value >= field.minimum) && (field.maximum == null || value <= field.maximum);
}
