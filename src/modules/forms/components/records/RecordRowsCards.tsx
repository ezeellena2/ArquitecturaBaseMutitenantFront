import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { recordRowColumns } from "../../lib/recordForm";
import { formatRecordValue } from "../../lib/values";
import type { RecordRowsViewProps } from "./RecordRowsTable";
import { RecordCalculationHelp } from "./RecordValues";

/** Un recuadro por ítem en la vista rápida y en el teléfono, sin desplazamiento lateral. */
export function RecordRowsCards({ label, rows, questions, definition }: RecordRowsViewProps) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const columns = recordRowColumns(questions);
  return <div className="flex min-w-0 flex-col gap-2">
    <h3 className="text-[0.8125rem] font-semibold">{label}</h3>
    {rows.map((row) => (
      <section key={row.position} className="overflow-hidden rounded-[0.5rem] border border-[var(--borde)]">
        <h4 className="border-b border-[var(--borde)] bg-[var(--cab)] px-3 py-2 text-[0.8125rem] font-semibold">
          {t("forms:recordDetail.rows.item", { n: format.formatInteger(row.position + 1) })}
        </h4>
        <DetailGrid flush phone items={columns.map((column) => ({
          key: column.key,
          label: column.label,
          value: column.type === "Calculation"
            ? <span className="inline-flex items-center gap-1 text-[var(--t2)]">
              {formatRecordValue(row.values[column.question.fieldId] ?? null, column, format, t)}
              <RecordCalculationHelp question={column.question} definition={definition} />
            </span>
            : formatRecordValue(row.values[column.question.fieldId] ?? null, column, format, t),
        }))} />
      </section>
    ))}
  </div>;
}
