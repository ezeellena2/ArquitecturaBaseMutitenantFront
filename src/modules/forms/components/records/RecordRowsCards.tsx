import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { useRecordRowsView, type RecordRowsViewProps } from "./recordRowsView";

/** Un recuadro por ítem en la vista rápida y en el teléfono, sin desplazamiento lateral. */
export function RecordRowsCards(props: RecordRowsViewProps) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const { columns, rows } = useRecordRowsView(props);
  const editable = props.mode === "entry" && !props.readOnly;
  return <div className="flex min-w-0 flex-col gap-2">
    <h3 className="text-[0.8125rem] font-semibold">{props.label}</h3>
    {rows.map((row) => (
      <section key={row.id} data-entry-row={editable ? row.id : undefined} className="overflow-hidden rounded-[0.5rem] border border-[var(--borde)]">
        <header className={cn("border-b border-[var(--borde)] bg-[var(--cab)] px-3 py-2", editable && "flex items-center justify-between gap-1 py-1")}>
          <h4 className="text-[0.8125rem] font-semibold">
            {t("forms:recordDetail.rows.item", { n: format.formatInteger(row.position + 1) })}
          </h4>
          {row.actions}
        </header>
        {editable ? <div className="flex min-w-0 flex-col gap-2.5 p-3">{row.cells.map((cell, position) =>
          <div key={columns[position].key}>{cell}</div>)}
          {row.errors}
        </div> : <DetailGrid flush phone items={columns.map((column, position) => ({
          key: column.key,
          label: column.label,
          value: column.calculated
            ? <span className="inline-flex items-center gap-1 text-[var(--t2)]">
              {row.cells[position]}{column.help}
            </span>
            : row.cells[position],
        }))} />}
      </section>
    ))}
  </div>;
}
