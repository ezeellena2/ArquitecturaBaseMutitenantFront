import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { StatusTones } from "@/shared/format/statusTones";
import type { DateRangeValue, MoneyValue } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { useAppChrome } from "./app/AppChrome";
import { Button } from "./button";
import { EmptyState } from "./EmptyState";
import { Spinner } from "./Spinner";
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
  TableNotice,
  TableRow,
} from "./table";
import { BooleanText } from "./format/BooleanText";
import { CultureText } from "./format/CultureText";
import { DateRangeText } from "./format/DateRangeText";
import { DateText } from "./format/DateText";
import { DurationText } from "./format/DurationText";
import { EmptyValue } from "./format/EmptyValue";
import { EnumText } from "./format/EnumText";
import { FileSizeText } from "./format/FileSizeText";
import { MoneyText } from "./format/MoneyText";
import { NumberText } from "./format/NumberText";
import { PercentText } from "./format/PercentText";
import { PhoneText } from "./format/PhoneText";
import { StatusBadge } from "./format/StatusBadge";
import { TaxIdText } from "./format/TaxIdText";
import { TimeZoneText } from "./format/TimeZoneText";
import { nextSort, parseSort, type SortKind } from "./tableSort";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";

type OptionalValue<T> = T | null | undefined;
type MobileRole = "primary" | "status";

interface ColumnBase {
  /** Campo del backend usado también para el orden. */
  id: string;
  header: string;
  /** Toda columna con un dato ordena (264), salvo las acciones, un ícono o varios valores. */
  sortable?: boolean;
  /** Cómo ordena una columna `custom` (por defecto, como texto) o una que no ordena como su tipo. */
  sortAs?: SortKind;
  /** Solo `low` desaparece también en tablet. */
  priority?: "low";
  mobile?: MobileRole;
  /** Fija al desplazar a lo ancho (137), como `N°` en la planilla de respuestas. */
  pinned?: "left" | "right";
  width?: string;
  minWidth?: string;
  className?: string;
}

type ValueColumn<TRow, TType extends string, TValue> = TType extends string ? ColumnBase & {
  type: TType;
  value: (row: TRow) => OptionalValue<TValue>;
} : never;

type DateColumn<TRow> = ValueColumn<TRow, "date" | "dateTime" | "time", string>;
type NumberColumn<TRow> = ValueColumn<TRow, "integer" | "quantity" | "compact" | "percent" | "fileSize" | "duration", number>;
type StringColumn<TRow> = ValueColumn<TRow, "text" | "phone" | "timeZone" | "culture", string>;

export type Column<TRow> =
  | DateColumn<TRow>
  | NumberColumn<TRow>
  | StringColumn<TRow>
  | (ValueColumn<TRow, "decimal", number> & { digits: number })
  | (ValueColumn<TRow, "money", MoneyValue> & { precision?: "currency" | "technical-tariff" })
  | ValueColumn<TRow, "dateRange", DateRangeValue>
  | ValueColumn<TRow, "taxId", { country?: string; type: string; number: string }>
  | ValueColumn<TRow, "boolean", boolean>
  | (ValueColumn<TRow, "enum", string> & { enum: string })
  // Un estado: el punto del tono que registró la feature (`defineStatusTones`) y la palabra de su enum.
  | (ValueColumn<TRow, "status", string> & { tones: StatusTones })
  // `sortValue`: lo que compara el navegador en una tabla que llega entera (264).
  | (ColumnBase & {
    type: "custom";
    cell: (row: TRow) => ReactNode;
    sortValue?: (row: TRow) => string | number | boolean | null | undefined;
    /** Orden de un dato con representación textual técnica, por ejemplo un decimal canónico. */
    compareSortText?: (left: string, right: string) => number;
  })
  | (ColumnBase & { type: "actions"; cell: (row: TRow) => ReactNode });

export interface DataTableProps<TRow> {
  columns: readonly Column<TRow>[];
  rows: readonly TRow[];
  rowKey: (row: TRow) => string;
  isLoading?: boolean;
  /** `placeholderData` mantiene filas previas durante una nueva consulta. */
  isFetching?: boolean;
  /** Lo que falló. Sin texto (`apiErrorMessage`, si ya lo dice la app entera) dice «Algo salió mal»: igual no cargó. */
  error?: string;
  errorDescription?: string;
  onRetry?: () => void;
  /** El error de la consulta: si es un límite de uso (429), «Reintentar» dice «Reintentá en 0:41» y espera (P2). */
  failure?: unknown;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  /** El orden de la dirección: `campo` o `-campo` (264). */
  sort?: string;
  /** Recibe el orden nuevo ya armado: el sentido útil al primer toque y el inverso al segundo. */
  onSortChange?: (sort: string) => void;
  /** En el teléfono, cada fila es una fila de borde a borde (`ListRow`) en lugar de una fila de tabla (tableros M-*). */
  mobileRow?: (row: TRow) => ReactNode;
  /** Permite usar la misma fila en un panel de escritorio estrecho. */
  preferList?: boolean;
  /** Vistas previas: un encabezado de columnas y grupos con su total y salida al listado completo. */
  rowGroups?: readonly { key: string; rows: readonly TRow[]; header: ReactNode; footer?: ReactNode }[];
  /**
   * La fila abierta: la de la vista rápida o la que espera una decisión («Criterio · Tablas», 142). Lleva el tinte de la
   * marca y una barra de 3 px al inicio, y el lector la anuncia como la actual.
   */
  openRowKey?: string | null;
}

/** También valida las columnas de features que todavía no existen en E1. */
function assertOneMobilePrimary<TRow>(columns: readonly Column<TRow>[]): void {
  if (columns.filter((column) => column.mobile === "primary").length !== 1) {
    throw new Error('DataTable necesita exactamente una columna mobile: "primary".');
  }
}

function columnVisibility<TRow>(column: Column<TRow>): string | undefined {
  if (column.type === "actions" || column.mobile === "primary" || column.mobile === "status") return undefined;
  return column.priority === "low" ? "hidden lg:table-cell" : "hidden md:table-cell";
}

function ariaSort<TRow>(column: Column<TRow>, sort: string | undefined): "ascending" | "descending" | "none" | undefined {
  if (!column.sortable || column.type === "actions") return undefined;
  const current = parseSort(sort);
  return current?.field === column.id ? current.direction : "none";
}

function columnCell<TRow>(column: Column<TRow>, row: TRow): ReactNode {
  if (column.type === "custom" || column.type === "actions") return column.cell(row);

  switch (column.type) {
    case "text": {
      // El texto largo se ve entero (174): la celda baja de renglón y la fila crece, sin «…» ni tooltip.
      const value = column.value(row);
      return value == null ? <EmptyValue /> : value;
    }
    case "date":
    case "dateTime":
    case "time":
      return <DateText value={column.value(row)} kind={column.type} />;
    case "dateRange":
      return <DateRangeText value={column.value(row)} />;
    case "integer":
    case "quantity":
    case "compact":
      return <NumberText value={column.value(row)} kind={column.type} />;
    case "decimal":
      return <NumberText value={column.value(row)} kind="decimal" digits={column.digits} />;
    case "money":
      return <MoneyText precision={column.precision} value={column.value(row)} />;
    case "percent":
      return <PercentText value={column.value(row)} />;
    case "fileSize":
      return <FileSizeText value={column.value(row)} />;
    case "duration":
      return <DurationText value={column.value(row)} />;
    case "phone":
      return <PhoneText value={column.value(row)} />;
    case "timeZone":
      return <TimeZoneText value={column.value(row)} />;
    case "culture":
      return <CultureText value={column.value(row)} />;
    case "taxId":
      return <TaxIdText value={column.value(row)} />;
    case "enum":
      return <EnumText enum={column.enum} value={column.value(row)} />;
    case "status":
      return <StatusBadge tones={column.tones} value={column.value(row)} />;
    case "boolean":
      return <BooleanText value={column.value(row)} />;
  }
}

function isNumericColumn<TRow>(column: Column<TRow>): boolean {
  return column.type === "integer" || column.type === "decimal" || column.type === "quantity"
    || column.type === "compact" || column.type === "percent" || column.type === "money"
    || column.type === "fileSize" || column.type === "duration";
}

// Tablero «Criterio · Tablas»: 16 px a los costados de la fila y 12 entre columnas (6 por celda), iguales en el
// encabezado y en las filas. El ⋮ va en una columna de 50, a 12 del borde, como en los tableros.
function edgeClass<TRow>(column: Column<TRow>): string {
  return column.type === "actions" ? "w-12.5 px-1.5 first:pl-4 last:pr-3" : "px-1.5 first:pl-4 last:pr-4";
}

// «Criterio · Tablas» (137): una línea fina entre columnas, del tono de la que separa las filas, en el encabezado y en el
// cuerpo. Es una línea interior de la celda y no un borde: una columna fija se la lleva al desplazar.
const headLine = "not-first:shadow-[inset_1px_0_0_var(--borde-cab)]";
const cellLine = "not-first:shadow-[inset_1px_0_0_var(--borde)]";

/** La primera carga (160): el encabezado y el aro en el alto de ocho filas de 40, sin filas esqueleto. */
const firstLoadHeight = "h-80";

// Números y montos a la derecha; el estado, como el resto del texto, a la izquierda.
function alignClass<TRow>(column: Column<TRow>): string | undefined {
  return isNumericColumn(column) || column.type === "actions" ? "text-right tabular-nums" : undefined;
}

/** Tabla de datos tipados: el componente de formato y la visibilidad salen de cada columna. */
export function DataTable<TRow>({
  columns,
  rows,
  rowKey,
  isLoading,
  isFetching,
  error,
  errorDescription,
  onRetry,
  failure,
  emptyTitle,
  emptyDescription,
  emptyAction,
  sort,
  onSortChange,
  mobileRow,
  preferList,
  rowGroups,
  openRowKey,
}: DataTableProps<TRow>) {
  const { t } = useTranslation();
  const { phone } = useAppChrome();
  const limit = useRetryAfterOf(failure);
  assertOneMobilePrimary(columns);

  const list = (phone || preferList) && mobileRow;
  const failed = error !== undefined;
  const firstLoad = !failed && isLoading === true;
  // El aviso de una lista vacía o que no cargó. En la compu va en la tabla, debajo de sus encabezados y sin recuadro
  // propio («Criterio · Tablas», «Ninguno coincide»; tablero Roles); en una lista del teléfono, solo.
  const notice = failed
    ? <EmptyState title={error || t("states.error")} description={errorDescription} action={onRetry ? <Button type="button" variant="outline" disabled={limit.isRunning} onClick={onRetry}>{limit.label ?? t("actions.retry")}</Button> : undefined} framed={Boolean(list)} />
    : rows.length === 0 && !isLoading ? <EmptyState title={emptyTitle ?? t("states.empty")} description={emptyDescription} action={emptyAction} framed={Boolean(list)} />
      : null;
  // La primera carga de una lista del teléfono: el aro en el lugar de la lista, debajo de la barra (160).
  if (firstLoad && list) return <div data-slot="first-load" className="flex min-h-90 items-center justify-center"><Spinner /></div>;
  // «Criterio · Tablas», Cuando vuelve a leer: lo que estaba queda atenuado y fuera de alcance, con la línea que corre.
  const refreshing = isFetching === true;
  if (list) return notice ?? <ul aria-busy={refreshing || undefined} inert={refreshing || undefined} data-line="top"
    className={cn("m-0 list-none p-0", refreshing && "tabla-relee [&>li]:opacity-50")}>
    {rowGroups ? rowGroups.map((group) => <Fragment key={group.key}>
      <li className="bg-[var(--s2)] px-5 py-2.5">{group.header}</li>
      {group.rows.map((row) => <Fragment key={rowKey(row)}>{mobileRow(row)}</Fragment>)}
      {group.footer ? <li className="px-5 py-3">{group.footer}</li> : null}
    </Fragment>) : rows.map((row) => <Fragment key={rowKey(row)}>{mobileRow(row)}</Fragment>)}
  </ul>;
  // «Criterio · Tablas»: un dato por celda y las filas de 40 como mínimo; un texto largo baja de renglón y la fila crece
  // (174). Un código con guiones no se parte (`TaxIdText`) y lo demás se corta solo donde no entra.
  const scrollable = columns.some((column) => column.pinned != null || column.width != null || column.minWidth != null);
  const pinned = scrollable ? pinnedLayout(columns, "DataTable") : undefined;
  const lastLeft = scrollable ? columns.findLastIndex((column) => column.pinned === "left") : -1;
  const sizeStyle = (column: Column<TRow>) =>
    column.width || column.minWidth ? { width: column.width, minWidth: column.width ?? column.minWidth } : undefined;
  const cellShadow = (index: number, open: boolean) => {
    if (!scrollable) return cn(cellLine, open && index === 0 && "shadow-[inset_3px_0_0_var(--marca)]");
    const line = pinnedLineOf(index, lastLeft);
    if (open && index === 0) {
      // La barra de 3 de lo abierto y, si la fija cierra a la derecha, su línea: cada una en su sombra de Tailwind, que se
      // suman en el mismo `box-shadow`.
      return cn("shadow-[inset_3px_0_0_var(--marca)]", line === "right" && "inset-shadow-[-1px_0_0_var(--borde)]");
    }
    return line && pinnedColumnLines.cell[line];
  };
  const renderRow = (row: TRow) => {
    const key = rowKey(row);
    const open = openRowKey != null && key === openRowKey;
    return <TableRow key={key} aria-current={open ? "true" : undefined} data-open={open || undefined}
      className={cn("h-10", open && "bg-[var(--marca-t)] hover:bg-[var(--marca-t)]")}>
      {columns.map((column, index) => <TableCell key={column.id} pinned={pinned?.[index]} style={sizeStyle(column)}
        className={cn("whitespace-normal [overflow-wrap:anywhere]", column.type === "actions" ? "py-0" : "py-2",
          edgeClass(column), cellShadow(index, open), column.className, columnVisibility(column), alignClass(column))}>
        {columnCell(column, row)}
      </TableCell>)}
    </TableRow>;
  };
  return (
    <Table refreshing={refreshing} onFocus={scrollable ? keepFocusedCellInView : undefined} className={cn(!scrollable && "table-fixed", "text-[0.8125rem]")}>
      <TableHeader refreshing={refreshing}>
        <TableRow className="bg-[var(--s2)] hover:bg-[var(--s2)]">
          {columns.map((column, index) => {
            const line = scrollable ? pinnedLineOf(index, lastLeft) : undefined;
            return (
              <TableHead
                key={column.id}
                scope="col"
                pinned={pinned?.[index]}
                style={sizeStyle(column)}
                aria-sort={ariaSort(column, sort)}
                className={cn(
                  "h-10 bg-[var(--cab)] py-0 text-[0.8125rem] font-semibold normal-case text-[var(--t2)] whitespace-normal",
                  edgeClass(column),
                  scrollable ? line && pinnedColumnLines.head[line] : headLine,
                  column.className,
                  columnVisibility(column),
                  alignClass(column),
                )}
              >
                {column.sortable && column.type !== "actions" && onSortChange ? (
                  <SortButton column={column} direction={ariaSort(column, sort)} onClick={() => onSortChange(nextSort(column, sort))} />
                ) : column.type === "actions" ? <span className="sr-only">{column.header}</span> : column.header}
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody refreshing={refreshing}>
        {firstLoad ? <TableNotice colSpan={columns.length} className={firstLoadHeight}>
          <div data-slot="first-load" className="flex h-full items-center justify-center"><Spinner /></div>
        </TableNotice> : notice ? <TableNotice colSpan={columns.length}>{notice}</TableNotice> : rowGroups ? rowGroups.map((group) => <Fragment key={group.key}>
          <TableRow className="hover:bg-[var(--s2)]"><TableCell colSpan={columns.length} className="bg-[var(--s2)] px-5 py-2.5">{group.header}</TableCell></TableRow>
          {group.rows.map(renderRow)}
          {group.footer ? <TableRow><TableCell colSpan={columns.length} className="bg-[var(--superficie)] px-5 py-3">{group.footer}</TableCell></TableRow> : null}
        </Fragment>) : rows.map(renderRow)}
      </TableBody>
    </Table>
  );
}

/**
 * El encabezado de una columna que ordena (264, «Criterio · Tablas · base 2»): un botón con su texto. La que ordena muestra
 * ↑ o ↓ en el color de la marca, después del título y antes en una de números; las demás, ↕ al pasar el mouse o con el
 * foco. La zona para tocar mide 44 px de alto aunque el encabezado sea más bajo. `aria-sort` del encabezado lo anuncia.
 */
function SortButton<TRow>({ column, direction, onClick }: { column: Column<TRow>; direction: ReturnType<typeof ariaSort>; onClick: () => void }) {
  const numeric = isNumericColumn(column);
  const sorted = direction === "ascending" || direction === "descending";
  // La ↕ de las demás se dibuja con CSS: no es texto del encabezado, solo una pista al pasar el mouse o con el foco.
  const arrow = sorted
    ? <span data-slot="sort-arrow" aria-hidden="true" className={cn(numeric ? "mr-1" : "ml-1", "font-bold text-[var(--cab-acento)]")}>{direction === "ascending" ? "↑" : "↓"}</span>
    : <span data-slot="sort-hint" aria-hidden="true" className={cn(numeric ? "mr-1" : "ml-1", "font-normal text-[var(--t2)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 before:content-['↕']")} />;
  return <button type="button" onClick={onClick}
    className="group relative -mx-1 inline-flex items-center rounded-[0.375rem] px-1 text-[0.8125rem] font-semibold normal-case hover:text-[var(--t1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)] after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2">
    {numeric ? arrow : null}
    {column.header}
    {numeric ? null : arrow}
  </button>;
}
