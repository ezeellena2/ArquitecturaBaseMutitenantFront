/** Formato autorizado compartido por las filas y el resumen de cambios. */
import type { FormatState } from "@/shared/format/useFormat";
import { asMoney, type FieldDefinition } from "./fields";

export function displayCell(format: FormatState, column: FieldDefinition, value: unknown, label?: string) {
  if (value === null) return format.formatEmpty();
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
    case "text": case "longText": case "email": case "phone": case "taxId":
      return typeof value === "string" ? value : undefined;
    default: return undefined;
  }
}
