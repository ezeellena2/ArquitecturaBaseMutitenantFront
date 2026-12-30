import { useFormat, type FormatState } from "@/shared/format/useFormat";
import { asMoney, isObject, type FieldDefinition, type FieldProps, type FieldValue } from "./fields";

function cell(format: FormatState, column: FieldDefinition, value: unknown, label?: string) {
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

function displayRow(format: FormatState, field: FieldDefinition, entry: FieldValue) {
  const { value, rowLabels, label } = entry;
  if (!isObject(value) || !field.itemFields?.length || !field.itemKey) return;
  if (value.op === "remove") return label ? <p>{label}</p> : undefined;
  if ((value.op !== "change" && value.op !== "add") || !isObject(value.row)) return;
  const cells = [];
  for (const [key, data] of Object.entries(value.row)) {
    const column = field.itemFields.find((candidate) => candidate.name === key);
    if (!column?.fieldName) return;
    const shown = cell(format, column, data, rowLabels?.[key]);
    if (shown === undefined) return;
    cells.push(<div key={key} className="flex flex-wrap justify-between gap-x-3">
      <dt className="text-[var(--t2)]">{column.fieldName}</dt><dd>{shown}</dd>
    </div>);
  }
  return <>{label && <p className="font-semibold">{label}</p>}<dl>{cells}</dl></>;
}

/** Las filas en V1 son de lectura. Una referencia sin etiqueta impide mostrar la fila completa. */
export function ActionRows({ field, messages, values, error }: FieldProps) {
  const format = useFormat();
  const rows = values.map((entry) => displayRow(format, field, entry));
  if (rows.includes(undefined) || (field.maxItems != null && rows.length > field.maxItems))
    return <p role="alert">{messages.unavailable}</p>;
  return <fieldset className="min-w-0 rounded-xl border border-[var(--borde)] p-3 text-sm [overflow-wrap:anywhere]">
    <legend>{field.fieldName}</legend>
    {rows.map((row, index) => <div className="py-1" key={index}>{row}</div>)}
    <p className="text-[var(--t2)]">{messages.editRows}</p>
    {error && <p role="alert">{error}</p>}
  </fieldset>;
}
