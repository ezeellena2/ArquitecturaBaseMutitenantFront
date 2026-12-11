import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";
import { useRecordRowsView, type RecordRowsViewProps } from "./recordRowsView";

/** Las mismas columnas y el mismo contenedor para leer o cargar un bloque. */
export function RecordRowsTable(props: RecordRowsViewProps) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const { columns, rows } = useRecordRowsView(props);
  const editable = props.mode === "entry" && !props.readOnly;
  return <div className="min-w-0">
    <h3 className="mb-2 text-[0.8125rem] font-semibold">{props.label}</h3>
    <div className="overflow-hidden rounded-[0.5rem] border border-[var(--borde)]">
      <Table aria-label={props.label}>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10 text-right"><span className="sr-only">{t("forms:recordDetail.rows.itemColumn")}</span></TableHead>
            {columns.map((column) => <TableHead key={column.key}
              className={cn("min-w-24 border-l border-[var(--borde)] whitespace-normal", column.numeric && "text-right")}>
              <span className="inline-flex items-center gap-1">{column.label}{column.help}</span>
            </TableHead>)}
            {editable && <TableHead><span className="sr-only">{t("forms:recordEntry.rows.actions")}</span></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => <Fragment key={row.id}>
            <TableRow data-entry-row={editable ? row.id : undefined}>
              <TableCell className="text-right tabular-nums">{format.formatInteger(row.position + 1)}</TableCell>
              {columns.map((column, cell) => <TableCell key={column.key} className={cn(
                "border-l border-[var(--borde)] whitespace-normal wrap-break-word",
                editable && "align-top min-w-30",
                column.calculated && "bg-[var(--s2)] text-[var(--t2)]",
                column.numeric && "text-right",
              )}>
                {row.cells[cell]}
              </TableCell>)}
              {editable && <TableCell className="align-top">{row.actions}</TableCell>}
            </TableRow>
            {row.errors && <TableRow>
              <TableCell colSpan={columns.length + 2}>{row.errors}</TableCell>
            </TableRow>}
          </Fragment>)}
        </TableBody>
      </Table>
    </div>
  </div>;
}
