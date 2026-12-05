import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { EmptyState } from "./EmptyState";
import {
  keepFocusedCellInView,
  pinnedColumnLines,
  pinnedLayout,
  pinnedLineOf,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./table";

type ColumnWidth =
  /** Un ancho que no cambia: la casilla, el número de la fila o las acciones. Vale también como mínimo. */
  | { width: string; minWidth?: never }
  /** Un dato: no baja de su mínimo (137) y toma el lugar que sobra. */
  | { minWidth: string; width?: never };

/**
 * Una columna de la tabla editable. A diferencia de `DataTable`, cada celda es su campo (`cell`): la tabla pone el lugar, el
 * ancho, la línea y lo fijo, y la pantalla pone el campo, con su error en el campo.
 */
export type EditableColumn<TRow> = ColumnWidth & {
  id: string;
  /** El título de la columna; en la de elegir, la casilla de «todas». */
  header: ReactNode;
  /** `number` y `actions` van a la derecha (137). */
  type?: "number" | "actions";
  /**
   * Fija al desplazar a lo ancho. Las fijas van juntas, al principio o al final, y una que tiene otra fija después, de su
   * mismo lado, necesita `width`: de ahí sale cuánto se corre la siguiente.
   */
  pinned?: "left" | "right";
  cell: (row: TRow, index: number) => ReactNode;
  className?: string;
};

interface EditableTableProps<TRow> {
  columns: readonly EditableColumn<TRow>[];
  rows: readonly TRow[];
  rowKey: (row: TRow) => string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
}

// Como `DataTable`: 16 px a los costados de la fila y 12 entre columnas (6 por celda).
function edgeClass<TRow>(column: EditableColumn<TRow>): string {
  return column.type === "actions" ? "px-1.5 first:pl-4 last:pr-3" : "px-1.5 first:pl-4 last:pr-4";
}

function alignClass<TRow>(column: EditableColumn<TRow>): string | undefined {
  return column.type === "number" || column.type === "actions" ? "text-right tabular-nums" : undefined;
}

/**
 * La tabla editable (E12, las opciones de un catálogo): sus filas no son de solo lectura, cada celda es un campo. No se
 * aplasta: cada columna tiene su ancho mínimo y, si no entran, la tabla se desplaza a lo ancho dentro de su caja, con las
 * fijas pegadas a su lado y sin ningún «hay más columnas a la derecha» (137). No ordena por columnas: su orden es un dato.
 */
export function EditableTable<TRow>({ columns, rows, rowKey, emptyTitle, emptyDescription, emptyAction }: EditableTableProps<TRow>) {
  const { t } = useTranslation();
  const pinned = pinnedLayout(columns, "EditableTable");
  const lastLeft = columns.findLastIndex((column) => column.pinned === "left");

  return (
    <Table className="text-[0.8125rem]" onFocus={keepFocusedCellInView}>
      <TableHeader>
        <TableRow className="bg-[var(--s2)] hover:bg-[var(--s2)]">
          {columns.map((column, index) => {
            const line = pinnedLineOf(index, lastLeft);
            return (
              <TableHead
                key={column.id}
                scope="col"
                pinned={pinned[index]}
                style={{ width: column.width, minWidth: column.width ?? column.minWidth }}
                className={cn(
                  "h-10 bg-[var(--cab)] py-0 text-[0.8125rem] font-semibold normal-case text-[var(--t2)] whitespace-normal",
                  edgeClass(column),
                  line && pinnedColumnLines.head[line],
                  column.className,
                  alignClass(column),
                )}
              >
                {column.header}
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 ? (
          <TableRow className="border-b-0 hover:bg-transparent">
            <TableCell colSpan={columns.length} className="p-0 whitespace-normal">
              <EmptyState title={emptyTitle ?? t("states.empty")} description={emptyDescription} action={emptyAction} framed={false} />
            </TableCell>
          </TableRow>
        ) : rows.map((row, rowIndex) => (
          <TableRow key={rowKey(row)} className="h-10">
            {columns.map((column, index) => {
              const line = pinnedLineOf(index, lastLeft);
              return (
                <TableCell
                  key={column.id}
                  pinned={pinned[index]}
                  className={cn(
                    "whitespace-normal [overflow-wrap:anywhere]",
                    column.type === "actions" ? "py-0" : "py-1.5",
                    edgeClass(column),
                    line && pinnedColumnLines.cell[line],
                    column.className,
                    alignClass(column),
                  )}
                >
                  {column.cell(row, rowIndex)}
                </TableCell>
              );
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
