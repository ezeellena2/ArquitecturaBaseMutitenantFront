/** Valores visibles de una revisión, con formato del acceso y etiquetas autorizadas en las filas. */
import { displayCell } from "./displayCell";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { useFormat, type FormatState } from "@/shared/format/useFormat";
import { isObject, type FieldDefinition, type FieldProps, type FieldValue } from "./fields";

function displayRow(format: FormatState, field: FieldDefinition, entry: FieldValue, rowTaxTypes: FieldProps["rowTaxTypes"]) {
  const { value, rowLabels, label } = entry;
  if (!isObject(value) || !field.itemFields?.length || !field.itemKey) return;
  if (value.op === "remove") return label ? <p>{label}</p> : undefined;
  if ((value.op !== "change" && value.op !== "add") || !isObject(value.row)) return;
  const cells = [];
  for (const [key, data] of Object.entries(value.row)) {
    const column = field.itemFields.find((candidate) => candidate.name === key);
    if (!column?.fieldName) return;
    const shown = displayCell(format, column, data, rowLabels?.[key], rowTaxTypes?.[key]);
    if (shown === undefined) return;
    cells.push({ key, label: column.fieldName, value: shown.node });
  }
  return <>{label && <p className="font-semibold">{label}</p>}<DetailGrid layout="summary" items={cells} /></>;
}

/** Las filas en V1 son de lectura. Una referencia sin etiqueta impide mostrar la fila completa. */
export function ActionRows({ field, messages, values, error, rowTaxTypes }: FieldProps) {
  const format = useFormat();
  const rows = values.map((entry) => displayRow(format, field, entry, rowTaxTypes));
  if (rows.includes(undefined) || (field.maxItems != null && rows.length > field.maxItems))
    return <p role="alert">{messages.unavailable}</p>;
  return <fieldset className="min-w-0 rounded-xl border border-[var(--borde)] p-3 text-sm [overflow-wrap:anywhere]">
    <legend>{field.fieldName}</legend>
    {rows.map((row, index) => <div className="py-1" key={index}>{row}</div>)}
    <p className="text-[var(--t2)]">{messages.editRows}</p>
    {error && <p role="alert">{error}</p>}
  </fieldset>;
}
