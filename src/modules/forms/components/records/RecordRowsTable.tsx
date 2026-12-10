import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";
import type { FormRecordRowItem, FormRecordVersionQuestionResponse } from "../../api/types";
import { recordRowColumns } from "../../lib/recordForm";
import { formatRecordValue } from "../../lib/values";
import { RecordCalculationHelp } from "./RecordValues";

export interface RecordRowsViewProps {
  readonly label: string;
  readonly rows: readonly FormRecordRowItem[];
  readonly questions: readonly FormRecordVersionQuestionResponse[];
  readonly definition: readonly FormRecordVersionQuestionResponse[];
}

/** La planilla del bloque. Se lee en el mismo orden de la versión, sin controles de edición ni de orden. */
export function RecordRowsTable({ label, rows, questions, definition }: RecordRowsViewProps) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const columns = recordRowColumns(questions);
  return <div className="min-w-0">
    <h3 className="mb-2 text-[0.8125rem] font-semibold">{label}</h3>
    <div className="overflow-hidden rounded-[0.5rem] border border-[var(--borde)]">
      <Table aria-label={label}>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10 text-right"><span className="sr-only">{t("forms:recordDetail.rows.itemColumn")}</span></TableHead>
            {columns.map((column) => <TableHead key={column.key}
              className={cn("min-w-24 border-l border-[var(--borde)] whitespace-normal", !column.catalogField
                && (column.type === "Calculation" || column.type === "Number") && "text-right")}>
              <span className="inline-flex items-center gap-1">{column.label}
                {column.type === "Calculation" && !column.catalogField
                  ? <RecordCalculationHelp question={column.question} definition={definition} /> : null}
              </span>
            </TableHead>)}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => <TableRow key={row.position}>
            <TableCell className="text-right tabular-nums">{format.formatInteger(row.position + 1)}</TableCell>
            {columns.map((column) => <TableCell key={column.key} className={cn(
              "border-l border-[var(--borde)] whitespace-normal wrap-break-word",
              column.type === "Calculation" && "bg-[var(--s2)] text-[var(--t2)]",
              !column.catalogField && (column.type === "Calculation" || column.type === "Number") && "text-right",
            )}>
              {formatRecordValue(row.values[column.question.fieldId] ?? null, column, format, t)}
            </TableCell>)}
          </TableRow>)}
        </TableBody>
      </Table>
    </div>
  </div>;
}
