/** Formato autorizado compartido por las filas y el resumen de cambios. */
import { createElement } from "react";
import type { FormatState } from "@/shared/format/useFormat";
import { phoneDraftFromE164 } from "@/shared/phone/phoneInput";
import { taxIdMaxLength } from "@/shared/ui/fields/taxIdValidation";
import { PhoneText } from "@/shared/ui/format/PhoneText";
import { TaxIdText } from "@/shared/ui/format/TaxIdText";
import { asMoney, type FieldContext, type FieldDefinition } from "./fields";

/** H1 entrega el texto anterior autorizado. Si llegó un número sin formato, pasa por el mismo control que el nuevo. */
export function displayBefore(format: FormatState, column: FieldDefinition, text: string, taxType?: FieldContext["taxType"]) {
  if (column.type === "taxId") {
    if (!/^[\d .-]+$/.test(text)) return;
    return displayCell(format, column, text.replace(/\D/g, ""), undefined, taxType);
  }
  if (column.type === "phone" && /^\s*\+|^\d+$/.test(text)) return displayCell(format, column, text);
  return { text, node: text };
}

export function displayCell(format: FormatState, column: FieldDefinition, value: unknown, label?: string, taxType?: FieldContext["taxType"]) {
  if (column.type === "phone" && value !== null) {
    if (typeof value !== "string" || !phoneDraftFromE164(value)?.country) return;
    const text = format.formatPhone(value);
    return { text, node: createElement(PhoneText, { value }) };
  }
  if (column.type === "taxId" && value !== null) {
    const type = format.referenceData?.taxIdTypes.find((item) => item.isEnabled && item.code === taxType?.code);
    if (!taxType?.isEnabled || !type || typeof value !== "string" || !/^\d+$/.test(value) || value.length !== taxIdMaxLength(type)) return;
    const number = { type: type.code, number: value };
    return { text: format.formatTaxId(number), node: createElement(TaxIdText, { value: number }) };
  }
  const text = displayText(format, column, value, label);
  return text === undefined ? undefined : { text, node: text };
}

// K1 solo admite columnas simples. Un nulo tampoco vuelve compatible un tipo nuevo.
const nullableColumns = new Set<FieldDefinition["type"]>([
  "text", "longText", "email", "phone", "taxId", "integer", "decimal", "money", "date", "boolean", "record", "choice",
]);

function displayText(format: FormatState, column: FieldDefinition, value: unknown, label?: string) {
  if (value === null) return nullableColumns.has(column.type) ? format.formatEmpty() : undefined;
  switch (column.type) {
    case "record": case "choice": return typeof label === "string" && label.trim() ? label : undefined;
    case "integer": return typeof value === "number" ? format.formatInteger(value) : undefined;
    case "decimal": return typeof value === "number" ? format.formatQuantity(value) : undefined;
    case "date": return typeof value === "string" ? format.formatDate(value) : undefined;
    case "boolean": return typeof value === "boolean" ? format.formatBoolean(value) : undefined;
    case "money": {
      const amount = asMoney(value);
      return amount && format.referenceData?.currencies.some((c) => c.isEnabled && c.code === amount.currency && c.minorUnits != null)
        ? format.formatMoney(amount) : undefined;
    }
    case "text": case "longText": case "email":
      return typeof value === "string" ? value : undefined;
    default: return undefined;
  }
}
