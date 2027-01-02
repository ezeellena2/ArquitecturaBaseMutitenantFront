import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { Check, ChartColumn, EyeOff, Hash, List, Plus, RotateCcw, Sigma, Table2 } from "lucide-react";
import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { countOf } from "@/shared/format/countOf";
import { useFormat, type FormatState } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { AppIconButton } from "@/shared/ui/app/AppBar";
import { AppBarTools } from "@/shared/ui/app/AppBarTools";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import type { Column } from "@/shared/ui/DataTable";
import { PagedTable } from "@/shared/ui/PagedTable";
import { DropdownMenu, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { EmptyState } from "@/shared/ui/EmptyState";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { NumberText } from "@/shared/ui/format/NumberText";
import { PercentText } from "@/shared/ui/format/PercentText";
import { loadingBlock } from "@/shared/ui/PageLoading";
import { ActionMenuItem, PhoneActionsSheet, RowActions, type RowAction } from "@/shared/ui/RowActions";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { toastError } from "@/shared/ui/sonner";
import { Surface } from "@/shared/ui/Surface";
import { sortRows } from "@/shared/ui/tableSort";
import {
  fetchFormDashboard,
  fetchFormDashboardSettings,
  formDashboardQueryKey,
  formDashboardSettingsQueryKey,
  updateFormDashboardSettings,
} from "../../api/records";
import type {
  FormDashboardBreakdownRowResponse,
  FormDashboardNumberCardResponse,
  FormDashboardPeriod,
  FormDashboardRequest,
  FormDashboardResponse,
  FormRecordFiltersRequest,
} from "../../api/types";
import {
  automaticSettings,
  axisMarks,
  barHeights,
  breakdownRows,
  canCountBy,
  countBarTop,
  countedNumber,
  dashboardCards,
  hideCard,
  isAutomatic,
  maxKpiNumbers,
  peakIndexes,
  pruneSettings,
  setCountBy,
  showCard,
  totalBarTop,
  type BreakdownRow,
  type DashboardCard,
  type DashboardSettings,
} from "../../lib/dashboard";
import { compareCanonicalDecimals } from "../../lib/recordFilters";
import { formatQuestionNumber, formatRespondentName } from "../../lib/values";

const periods: readonly FormDashboardPeriod[] = ["Day", "Week", "Month"];

/** Lo que la pestaña le devuelve a la planilla para armar su página: el cuerpo, el botón de la banda y cuántas hay. */
export interface FormDashboardFrame {
  readonly content: ReactNode;
  readonly actions?: ReactNode;
  /** Las respuestas que cuenta el tablero con los filtros de la planilla; `null` mientras no llegan. */
  readonly total: number | null;
}

/** El cartel de un período (205): el día completo, o el rango de la semana o del mes, nunca el mes en letras. */
function periodText(format: FormatState, period: FormDashboardPeriod, start: string): string {
  if (period === "Day") return format.formatDate(start);
  return period === "Week" ? format.formatWeek(start) : format.formatMonth(start.slice(0, 7));
}

function cardTitle(card: DashboardCard, period: FormDashboardPeriod, t: TFunction): string {
  switch (card.kind) {
    case "received":
      return t(`forms:dashboard.received.title.${period}`);
    case "number":
      return t(`forms:dashboard.number.title.${period}`, { label: card.number.label });
    case "choice":
      return card.choice.label;
    case "respondents":
      return t("forms:dashboard.respondents.title");
    case "states":
      return t("forms:dashboard.states.title");
  }
}

function cardSubtitle(card: DashboardCard, counted: FormDashboardNumberCardResponse | null, t: TFunction): string {
  switch (card.kind) {
    case "received":
      return t("forms:dashboard.received.subtitle");
    case "number":
      return t("forms:dashboard.number.subtitle", { label: card.number.label });
    case "respondents":
      return counted ? t("forms:dashboard.respondents.sum", { field: counted.label }) : t("forms:dashboard.respondents.count");
    case "states":
      return t("forms:dashboard.states.subtitle");
    case "choice": {
      const what = counted ? "sum" : card.choice.type === "MultiChoice" ? "multi" : "count";
      const catalog = card.choice.catalogName;
      return t(`forms:dashboard.choice.${what}${catalog ? "FromCatalog" : ""}`, { catalog, field: counted?.label });
    }
  }
}

function formatDashboardNumber(format: FormatState, value: string, number: FormDashboardNumberCardResponse): string {
  return number.currency
    ? format.formatMoneyDecimalText(value, number.currency, number.decimals)
    : formatQuestionNumber(format, value, number.decimals);
}

/**
 * El ancho de un gráfico, medido con `ResizeObserver`, y el tamaño de la letra de la página: con ellos se sabe cuántas
 * fechas entran en el eje sin pisarse y si cada barra tiene lugar para su número. Sin medida (jsdom), `null`.
 */
function useChartBox(ref: RefObject<HTMLElement | null>): { readonly width: number; readonly rem: number } | null {
  const [box, setBox] = useState<{ readonly width: number; readonly rem: number } | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const update = (width: number) => setBox(width > 0 ? { width, rem } : null);
    update(element.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => update(entries[0]?.contentRect.width ?? 0));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return box;
}

interface ChartBar {
  readonly start: string;
  readonly value: number;
  readonly decimal?: string;
  /** Lo que dice el cartel después del período: «1 respuesta» o «125.500,00». */
  readonly detail: string;
  /** La cifra arriba de la barra, si tiene lugar: la cantidad, o el total compacto en las más altas. */
  readonly figure: string;
}

/**
 * Las barras de un período (FRM-Tablero, .tb-barras): sin biblioteca. Cada barra se lee como un renglón de una lista
 * («26/09/2026 · 1 respuesta»), y el cartel aparece con el mouse, con un toque o con las flechas del teclado. El eje
 * lleva la fecha completa de las marcas que entran (205).
 */
function BarChart({ label, period, bars, wide, kind }: {
  label: string;
  period: FormDashboardPeriod;
  bars: readonly ChartBar[];
  wide: boolean;
  kind: "count" | "total";
}) {
  const format = useFormat();
  const { phone } = useAppChrome();
  const chartRef = useRef<HTMLDivElement>(null);
  const box = useChartBox(chartRef);
  const [active, setActive] = useState<number | null>(null);
  const count = bars.length;
  const heights = barHeights(bars.map((bar) => bar.value), kind === "count" ? countBarTop : totalBarTop);
  const columnWidth = box ? box.width / Math.max(1, count) : null;
  const maxMarks = box
    ? Math.max(2, Math.floor(box.width / ((phone ? 4.75 : 7) * box.rem)))
    : phone ? 4 : wide ? 10 : 5;
  const marks = axisMarks(bars.map((bar) => bar.start), period, { phone, maxMarks });
  // La cantidad va arriba de cada barra si entra; el total, compacto y más ancho, solo en las más altas (FRM-Tablero).
  const countsFit = box && columnWidth !== null ? columnWidth >= 1.5 * box.rem : count <= (phone ? 12 : wide ? 31 : 15);
  const peakGap = box && columnWidth !== null ? Math.ceil((4.5 * box.rem) / columnWidth) : 3;
  const figures = new Set(kind === "total"
    ? peakIndexes(bars.map((bar) => bar.value), peakGap)
    : countsFit ? bars.flatMap((bar, index) => (bar.value > 0 ? [index] : [])) : []);
  const gap = count <= 31 ? "gap-1.5" : count <= 92 ? "gap-0.5" : count <= 150 ? "gap-px" : "gap-0";
  const tipOf = (bar: ChartBar) => `${periodText(format, period, bar.start)} · ${bar.detail}`;

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = count - 1;
    const current = active ?? last;
    const next = event.key === "ArrowLeft" ? Math.max(0, current - 1)
      : event.key === "ArrowRight" ? Math.min(last, current + 1)
        : event.key === "Home" ? 0
          : event.key === "End" ? last : undefined;
    if (event.key === "Escape") setActive(null);
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
  };

  const activeBar = active !== null ? bars[active] : undefined;
  const activePosition = active !== null ? (active + 0.5) / count : 0;

  return (
    <div className="flex flex-col gap-1">
      <div
        ref={chartRef}
        role="list"
        aria-label={label}
        tabIndex={0}
        data-slot="dashboard-bars"
        onKeyDown={move}
        onFocus={() => setActive((current) => current ?? count - 1)}
        onBlur={() => setActive(null)}
        onPointerLeave={() => setActive(null)}
        className={cn("relative flex h-37.5 items-end rounded-[0.25rem] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--foco)]", gap)}
      >
        {bars.map((bar, index) => (
          <div
            key={bar.start}
            role="listitem"
            aria-label={tipOf(bar)}
            onPointerEnter={() => setActive(index)}
            onClick={() => setActive(index)}
            className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
          >
            {figures.has(index)
              ? <span aria-hidden="true" className="text-[0.6875rem] whitespace-nowrap text-[var(--t3)] tabular-nums">{bar.figure}</span>
              : null}
            <i
              aria-hidden="true"
              className={cn("block w-full max-w-7.5 rounded-t-[0.25rem] bg-[var(--marca)]", active === index && "bg-[var(--marca-h)]")}
              style={{ height: `${heights[index]! * 100}%` }}
            />
          </div>
        ))}
        {activeBar ? (
          <span
            aria-hidden="true"
            data-slot="dashboard-bar-tip"
            className={cn(
              "pointer-events-none absolute z-10 rounded-[0.375rem] bg-[var(--t1)] px-2 py-1.25 text-[0.75rem] leading-[1.35] whitespace-nowrap text-[var(--superficie)] tabular-nums shadow-[var(--sombra-menu)]",
              activePosition < 0.25 ? "" : activePosition > 0.75 ? "-translate-x-full" : "-translate-x-1/2",
            )}
            style={{
              bottom: `calc(${heights[active!]! * 100}% + 1.5rem)`,
              left: activePosition < 0.25 ? `${(active! / count) * 100}%` : activePosition > 0.75 ? `${((active! + 1) / count) * 100}%` : `${activePosition * 100}%`,
            }}
          >
            {tipOf(activeBar)}
          </span>
        ) : null}
      </div>
      <div aria-hidden="true" data-slot="dashboard-axis" className="relative h-4 text-[0.6875rem] text-[var(--t3)] tabular-nums">
        {marks.map((mark) => (
          <span
            key={mark.index}
            data-slot="dashboard-axis-mark"
            className={cn("absolute top-0 whitespace-nowrap", mark.align === "center" && "-translate-x-1/2")}
            style={mark.align === "end"
              ? { right: `${((count - mark.index - 1) / count) * 100}%` }
              : { left: `${((mark.align === "start" ? mark.index : mark.index + 0.5) / count) * 100}%` }}
          >
            {format.formatDate(bars[mark.index]!.start)}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * El reparto de una tarjeta (V4D-Tablero): el nombre a la izquierda, «14 · 64%» a la derecha y la barra debajo, a todo el
 * ancho, así entra en cualquier tarjeta y las barras de todas las filas miden lo mismo. Cada parte de la cifra no se corta
 * por dentro.
 */
function BreakdownBars({ rows, counted }: { rows: readonly BreakdownRow[]; counted: FormDashboardNumberCardResponse | null }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  // Una pregunta opcional que nadie contestó con estos filtros no tiene filas.
  if (rows.length === 0) return <p className="text-[0.8125rem] text-[var(--t3)]">{t("forms:records.unanswered")}</p>;
  // «Por estado» trae solo cantidades: su barra es la parte del total, sin sumar un porcentaje que la API no manda.
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const part = (row: BreakdownRow) => row.share ?? (counted || total === 0 ? 0 : row.count / total);
  return (
    <ul data-slot="dashboard-breakdown" className="flex flex-col gap-3 text-[0.8125rem]">
      {rows.map((row) => (
        <li key={row.key} className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className={cn("min-w-0 [overflow-wrap:anywhere]", row.others ? "text-[var(--t2)]" : "text-[var(--t1)]")}>{row.label}</span>
            <span data-slot="dashboard-breakdown-figure" className="ml-auto text-right text-[var(--t2)] tabular-nums">
              <span className="whitespace-nowrap">
                {counted
                  ? row.sum !== null ? formatDashboardNumber(format, row.sum, counted) : <EmptyValue />
                  : <NumberText value={row.count} />}
              </span>
              {row.share != null ? <>{" · "}<span className="whitespace-nowrap"><PercentText value={row.share} /></span></> : null}
            </span>
          </div>
          <span aria-hidden="true" className="h-2 overflow-hidden rounded-[0.3125rem] bg-[var(--s3)]">
            <i className="block h-full rounded-[0.3125rem] bg-[var(--marca)]" style={{ width: `${Math.min(1, part(row)) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** La tabla de un reparto (264): ordena en el navegador con la pieza común y «Otras» queda siempre al final. */
function BreakdownTable({ rows, counted, person }: {
  rows: readonly BreakdownRow[];
  counted: FormDashboardNumberCardResponse | null;
  person: boolean;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const [sort, setSort] = useState("-value");
  const ref = useRef<HTMLDivElement>(null);
  const box = useChartBox(ref);
  const longest = Math.max(0, ...rows.map((row) => counted && row.sum !== null ? formatDashboardNumber(format, row.sum, counted).length : 0));
  const valueRem = counted ? Math.max(9, longest * 0.5 + 2.25) : 7;
  // Si a la opción le quedan menos de 6rem, va solo la cifra: el porcentaje se lee en el gráfico.
  const narrow = box !== null && box.width / box.rem < valueRem + 12;
  const columns: Column<BreakdownRow>[] = [
    {
      id: "label",
      header: person ? t("forms:dashboard.table.person") : t("forms:dashboard.table.option"),
      type: "custom",
      mobile: "primary",
      sortable: true,
      cell: (row) => <span className={row.others ? "text-[var(--t2)]" : undefined}>{row.label}</span>,
      sortValue: (row) => row.label,
    },
    {
      id: "value",
      header: counted ? t("forms:dashboard.table.sum", { field: counted.label }) : t("forms:dashboard.table.count"),
      type: "custom",
      mobile: "status",
      sortable: true,
      sortAs: "number",
      width: `${valueRem}rem`,
      className: "text-right tabular-nums",
      cell: (row) => <>
        <span className="whitespace-nowrap">
          {counted
            ? row.sum !== null ? formatDashboardNumber(format, row.sum, counted) : <EmptyValue />
            : <NumberText value={row.count} />}
        </span>
      </>,
      sortValue: (row) => counted ? row.sum : row.count,
      compareSortText: compareCanonicalDecimals,
    },
    // A 6rem, «100,00%» entra en un renglón con el margen de la última columna; a 4.5rem se partía por la coma.
    ...(narrow ? [] : [{ id: "share", header: t("forms:dashboard.table.share"), type: "percent", mobile: "status", sortable: true, width: "6rem", value: (row) => row.share } satisfies Column<BreakdownRow>]),
  ];
  // Sin la columna del porcentaje, su orden no se ve: rige el de la cifra.
  const shownSort = columns.some(({ id }) => id === sort.replace(/^-/, "")) ? sort : "-value";
  const sorted = [...sortRows(rows.filter((row) => !row.others), columns, shownSort), ...rows.filter((row) => row.others)];
  return (
    <div ref={ref} className="overflow-hidden rounded-[0.5rem] border border-[var(--borde)]">
      <PagedTable columns={columns} rows={sorted} rowKey={(row) => row.key} sort={shownSort} onSortChange={setSort} />
    </div>
  );
}

/** La tabla de un gráfico por período: el período con su cartel y la cantidad o el total, en orden de fecha. */
function PeriodTable({ period, bars, valueHeader }: { period: FormDashboardPeriod; bars: readonly ChartBar[]; valueHeader: string }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const [sort, setSort] = useState("period");
  const columns: Column<ChartBar>[] = [
    {
      id: "period",
      header: t(`forms:dashboard.periods.${period}`),
      type: "custom",
      mobile: "primary",
      sortable: true,
      sortAs: "date",
      cell: (bar) => periodText(format, period, bar.start),
      sortValue: (bar) => bar.start,
    },
    {
      id: "value",
      header: valueHeader,
      type: "custom",
      mobile: "status",
      sortable: true,
      sortAs: "number",
      width: "9rem",
      className: "text-right tabular-nums",
      cell: (bar) => <span className="whitespace-nowrap">{bar.detail}</span>,
      sortValue: (bar) => bar.decimal ?? bar.value,
      compareSortText: compareCanonicalDecimals,
    },
  ];
  return (
    <div className="overflow-hidden rounded-[0.5rem] border border-[var(--borde)]">
      <PagedTable columns={columns} rows={sortRows(bars, columns, sort)} rowKey={(bar) => bar.start} sort={sort} onSortChange={setSort} />
    </div>
  );
}

/**
 * Las cuatro cifras van en un renglón, de a dos o de a una según el ancho de su tarjeta y el largo de la más larga, para que
 * un importe no se parta. Los cortes son los de `@container`: el ancho disponible y no el de la pantalla.
 */
function kpiGridClass(texts: readonly string[]): string {
  const longest = Math.max(...texts.map((text) => text.length));
  if (longest > 15) return "@2xl:grid-cols-2";
  return cn("@3xl:grid-cols-4 @3xl:gap-x-0 @3xl:[&>*]:px-4 @3xl:[&>*]:shadow-[inset_1px_0_0_var(--borde)] @3xl:[&>*:first-child]:pl-0 @3xl:[&>*:first-child]:shadow-none",
    longest > 12 ? "@2xs:grid-cols-2" : "grid-cols-2");
}

/** Arriba (263): «Respuestas» y, de cada una de las tres primeras preguntas de número, sus cuatro cifras. */
function DashboardKpis({ data }: { data: FormDashboardResponse }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  return (
    <div data-slot="dashboard-kpis" className="flex flex-col gap-2.5 @3xl:flex-row @3xl:flex-wrap @3xl:gap-4">
      <Surface data-slot="dashboard-kpi" className="flex items-center justify-between gap-3 px-4 py-2.5 @3xl:flex-[0_0_12.5rem] @3xl:flex-col @3xl:items-start @3xl:justify-start @3xl:gap-1 @3xl:py-3.5">
        <span className="text-[0.8125rem] text-[var(--t2)]">{t("forms:dashboard.kpi.received")}</span>
        <NumberText value={data.total} className="text-left text-[1.25rem] font-bold tracking-[-0.02em] text-[var(--t1)] @3xl:text-[1.375rem]" />
      </Surface>
      {data.numbers.slice(0, maxKpiNumbers).map((number) => {
        const figures = ([
          ["sum", number.sum],
          ["average", number.average],
          ["min", number.min],
          ["max", number.max],
        ] as const).map(([key, value]) => ({ key, text: value != null ? formatDashboardNumber(format, value, number) : null }));
        return (
          <Surface key={number.fieldId} role="group" aria-label={number.label} data-slot="dashboard-kpi-group"
            className="@container flex min-w-0 flex-col px-4 py-2.5 @3xl:flex-[1_1_35rem] @3xl:py-3.5">
            <span className="text-[0.8125rem] font-semibold [overflow-wrap:anywhere] text-[var(--t1)]">{number.label}</span>
            <div className={cn("mt-1 grid gap-x-3.5 gap-y-2", kpiGridClass(figures.map(({ text }) => text ?? "")))}>
              {figures.map(({ key, text }) => (
                <div key={key} data-slot="dashboard-kpi-cell" className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[0.8125rem] text-[var(--t2)]">{t(`forms:dashboard.kpi.${key}`)}</span>
                  <b className="text-[1.125rem] font-bold tracking-[-0.02em] [overflow-wrap:anywhere] text-[var(--t1)] tabular-nums @3xl:text-[1.375rem]">
                    {text ?? <EmptyValue />}
                  </b>
                </div>
              ))}
            </div>
          </Surface>
        );
      })}
    </div>
  );
}

/** Mientras carga (FRM-Tablero, «Cargando»): la caja con cuatro bloques. */
function DashboardLoading() {
  const { t } = useTranslation();
  return (
    <Surface role="status" aria-label={t("states.loading")} data-slot="dashboard-loading" className="flex flex-col gap-3.5 px-5 py-5">
      {["w-[70%]", "w-[55%]", "w-[80%]", "w-[62%]"].map((width) => <span key={width} className={cn(loadingBlock, "h-3.5", width)} />)}
    </Surface>
  );
}

/**
 * La pestaña «Tablero» de un formulario (E15, F8; tableros FRM-Tablero y M-FRM-Tablero): arriba, las cifras (263) y,
 * abajo, una tarjeta por gráfico, armada sola desde las preguntas de la versión activa (57). Usa los filtros de la
 * planilla, que llegan del estado del módulo; agrupa por día, semana o mes, y cada persona quita tarjetas, las ve como
 * tabla (264) y elige qué cuentan las de opciones y personas, ajustes que se guardan en el servidor.
 */
export function FormDashboard({ formId, filters, filtered, onClearFilters, toolbar, frame }: {
  formId: string;
  filters: FormRecordFiltersRequest | undefined;
  /** Hay algún filtro puesto en la planilla (también la búsqueda que todavía no salió). */
  filtered: boolean;
  onClearFilters: () => void;
  /** La barra de filtros de la planilla, con lo que va a su derecha en la compu: «Día | Semana | Mes». */
  toolbar: (trailing: ReactNode | undefined) => ReactNode;
  frame: (parts: FormDashboardFrame) => ReactNode;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const queryClient = useQueryClient();
  const reasonId = useId();
  const [period, setPeriod] = useState<FormDashboardPeriod>("Day");
  const [tables, setTables] = useState<ReadonlySet<string>>(() => new Set());
  const [addSheetOpen, setAddSheetOpen] = useState(false);

  const request = useMemo<FormDashboardRequest>(() => ({ period, ...(filters ? { filters } : {}) }), [period, filters]);
  const dashboardQuery = useQuery({
    queryKey: formDashboardQueryKey(formId, request),
    queryFn: ({ signal }) => fetchFormDashboard(formId, request, signal),
    placeholderData: keepPreviousData,
    meta: { silent: true, blocksView: true },
  });
  const settingsKey = formDashboardSettingsQueryKey(formId);
  const settingsQuery = useQuery({
    queryKey: settingsKey,
    queryFn: ({ signal }) => fetchFormDashboardSettings(formId, signal),
    meta: { silent: true, blocksView: true },
  });

  // Cada cambio se ve enseguida y los PUT salen de a uno, en orden: el último reemplaza todo. Si el último sale bien, lo
  // guardado vuelve a la caché (una relectura que salió durante el PUT pudo traer lo de antes); si falla, se vuelve a leer
  // lo guardado. El aviso va sin «Reintentar»: repetir un PUT viejo pisaría lo que se cambió después.
  const saveKey = [...settingsKey, "save"];
  const save = useMutation({
    mutationKey: saveKey,
    scope: { id: `form-dashboard-settings:${formId}` },
    mutationFn: (next: DashboardSettings) => updateFormDashboardSettings(formId, next),
    meta: { handlesError: true },
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: settingsKey });
      queryClient.setQueryData(settingsKey, next);
    },
    onSuccess: async (_saved, next) => {
      if (queryClient.isMutating({ mutationKey: saveKey }) > 1) return;
      await queryClient.cancelQueries({ queryKey: settingsKey });
      queryClient.setQueryData(settingsKey, next);
    },
    onError: (error) => {
      const message = apiErrorMessage(error, t);
      if (message) toastError(message);
      if (queryClient.isMutating({ mutationKey: saveKey }) <= 1) void queryClient.invalidateQueries({ queryKey: settingsKey });
    },
  });

  const data = dashboardQuery.data;
  const settings = settingsQuery.data ?? automaticSettings;
  const cards = useMemo(() => (data ? dashboardCards(data) : []), [data]);
  const change = (update: (current: DashboardSettings) => DashboardSettings) => {
    const current = queryClient.getQueryData<DashboardSettings>(settingsKey) ?? automaticSettings;
    save.mutate(pruneSettings(update(current), cards));
  };
  const reset = () => {
    if (!isAutomatic(queryClient.getQueryData<DashboardSettings>(settingsKey) ?? automaticSettings)) change(() => automaticSettings);
  };

  const shown = data?.period ?? period;
  const hidden = cards.filter((card) => settings.hiddenCards.includes(card.key));
  const visible = cards.filter((card) => !settings.hiddenCards.includes(card.key));
  // Lo que se ve es de otro pedido mientras llega el de ahora: el de antes de cambiar los filtros, o el de la búsqueda borrada,
  // que sigue en el pedido hasta que sale. Un vacío de ahí no dice que el formulario no tiene respuestas: se ve la carga.
  const stale = dashboardQuery.isPlaceholderData || (!filtered && filters !== undefined);
  const empty = data !== undefined && data.total === 0;
  const total = data && !stale ? data.total : null;
  const emptyForm = empty && !stale && !filtered;
  const noMatch = empty && !stale && filtered;

  // «Día | Semana | Mes» son vistas del mismo tablero y quedan en el segmentado, como lo dibujan FRM-Tablero y M-FRM-Tablero
  // (la spec de la E15 las deja afuera de la 262, en `twoViews` de picker-usage.test.ts).
  const groupBy = (
    <SegmentedControl
      aria-label={t("forms:dashboard.groupBy")}
      fullWidth
      options={periods.map((key) => ({
        key,
        label: t(`forms:dashboard.periods.${key}`),
        pressed: period === key,
        onSelect: () => setPeriod(key),
      }))}
    />
  );

  const resetItem = { key: "reset", label: t("forms:dashboard.reset"), icon: RotateCcw, onSelect: reset };
  const addItems = [
    ...hidden.map((card) => ({
      key: card.key,
      label: cardTitle(card, shown, t),
      icon: card.kind === "choice" || card.kind === "respondents" || card.kind === "states" ? List : ChartColumn,
      onSelect: () => change((current) => showCard(current, card.key)),
    })),
    resetItem,
  ];
  const ready = data !== undefined && settingsQuery.data !== undefined;

  const actions = !phone && ready ? (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline"><Plus />{t("forms:dashboard.addChart")}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label={t("forms:dashboard.addChart")}>
        {addItems.slice(0, -1).map((item, index) => (
          <ActionMenuItem key={item.key} id={`${reasonId}-${index}`} label={item.label} icon={item.icon} onSelect={item.onSelect} />
        ))}
        {hidden.length > 0 ? <DropdownMenuSeparator /> : null}
        <ActionMenuItem id={`${reasonId}-reset`} label={resetItem.label} icon={resetItem.icon} onSelect={resetItem.onSelect} />
      </DropdownMenuContent>
    </DropdownMenu>
  ) : undefined;

  const phoneAdd = phone && ready ? (
    <>
      <AppBarTools>
        <AppIconButton label={t("forms:dashboard.addChart")} aria-haspopup="dialog" aria-expanded={addSheetOpen} onClick={() => setAddSheetOpen(true)}>
          <Plus />
        </AppIconButton>
      </AppBarTools>
      <PhoneActionsSheet
        open={addSheetOpen}
        onOpenChange={setAddSheetOpen}
        label={t("forms:dashboard.addChart")}
        title={t("forms:dashboard.addChart")}
        regular={addItems.map((item) => ({ ...item, accessibleName: item.label }))}
        destructive={[]}
        reasonId={reasonId}
        onSelect={(item) => {
          setAddSheetOpen(false);
          item.onSelect();
        }}
      />
    </>
  ) : null;

  const retry = () => {
    void dashboardQuery.refetch();
    void settingsQuery.refetch();
  };
  const failure = (!data && dashboardQuery.error) || (!settingsQuery.data && settingsQuery.error) || null;

  let body: ReactNode;
  if (failure) {
    body = (
      <Surface>
        <EmptyState framed={false} className="min-h-60 justify-center" title={t("forms:dashboard.loadError")}
          description={apiErrorMessage(failure, t)}
          action={<Button type="button" variant="outline" onClick={retry}>{t("common:actions.retry")}</Button>} />
      </Surface>
    );
  } else if (!ready || format.isLoading || (empty && stale)) {
    body = <DashboardLoading />;
  } else if (emptyForm || noMatch) {
    body = (
      <Surface>
        <EmptyState framed={false} className="min-h-105 justify-center"
          title={emptyForm ? t("forms:dashboard.empty.all") : t("forms:dashboard.empty.filtered")}
          action={noMatch ? <Button type="button" variant="link" onClick={onClearFilters}>{t("common:actions.clearFilters")}</Button> : undefined} />
      </Surface>
    );
  } else {
    body = (
      <div aria-busy={dashboardQuery.isPlaceholderData || undefined}
        className={cn("@container flex flex-col gap-2.5 transition-opacity md:gap-4", dashboardQuery.isPlaceholderData && "opacity-60")}>
        <DashboardKpis data={data} />
        <div data-slot="dashboard-grid" className="grid grid-cols-1 gap-2.5 @3xl:grid-cols-2 @3xl:gap-4">
          {visible.map((card) => (
            <DashboardCardView
              key={card.key}
              card={card}
              data={data}
              period={shown}
              settings={settings}
              table={tables.has(card.key)}
              onToggleTable={() => setTables((current) => {
                const next = new Set(current);
                if (!next.delete(card.key)) next.add(card.key);
                return next;
              })}
              onHide={() => change((current) => hideCard(current, card.key))}
              onCountBy={(fieldId) => change((current) => setCountBy(current, card.key, fieldId))}
            />
          ))}
        </div>
      </div>
    );
  }

  const content = (
    <div className="flex flex-col gap-3 max-md:mx-3 max-md:mt-3 md:gap-3.5">
      {phone && ready && !emptyForm && !noMatch ? groupBy : null}
      {/* En la barra no se encoge (`.tb-seg` del tablero: 192 y flex-shrink 0) y crece a lo que pide «Semana», que con el margen
          de cada botón no entra en un tercio de 192: las tres partes iguales y cada nombre en un renglón. */}
      {toolbar(!phone ? <div data-slot="dashboard-group-by" className="w-max min-w-48 shrink-0">{groupBy}</div> : undefined)}
      {body}
      {phoneAdd}
    </div>
  );

  return frame({ content, actions, total });
}

/** Una tarjeta del tablero (FRM-Tablero, .tb-card): su título, lo que cuenta, el ⋮ con sus acciones y el gráfico o la tabla. */
function DashboardCardView({ card, data, period, settings, table, onToggleTable, onHide, onCountBy }: {
  card: DashboardCard;
  data: FormDashboardResponse;
  period: FormDashboardPeriod;
  settings: DashboardSettings;
  table: boolean;
  onToggleTable: () => void;
  onHide: () => void;
  onCountBy: (fieldId: string | null) => void;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const titleId = useId();
  const counted = canCountBy(card) ? countedNumber(settings, card.key, data.numbers) : null;
  const title = cardTitle(card, period, t);

  const countActions: RowAction[] = canCountBy(card)
    ? [
        {
          label: t("forms:dashboard.actions.countByCount"),
          accessibleName: counted ? t("forms:dashboard.actions.countByCount") : t("forms:dashboard.actions.chosen", { label: t("forms:dashboard.actions.countByCount") }),
          icon: counted ? Hash : Check,
          onSelect: () => onCountBy(null),
        },
        ...data.numbers.map((number): RowAction => {
          const label = t("forms:dashboard.actions.countBySum", { field: number.label });
          const chosen = counted?.fieldId === number.fieldId;
          return {
            label,
            accessibleName: chosen ? t("forms:dashboard.actions.chosen", { label }) : label,
            icon: chosen ? Check : Sigma,
            onSelect: () => onCountBy(number.fieldId),
          };
        }),
      ]
    : [];
  const actions: RowAction[] = [
    ...countActions,
    table
      ? { label: t("forms:dashboard.actions.showChart"), accessibleName: t("forms:dashboard.actions.showChart"), icon: ChartColumn, onSelect: onToggleTable }
      : { label: t("forms:dashboard.actions.showTable"), accessibleName: t("forms:dashboard.actions.showTable"), icon: Table2, onSelect: onToggleTable },
    { label: t("forms:dashboard.actions.hide"), accessibleName: t("forms:dashboard.actions.hide"), icon: EyeOff, onSelect: onHide },
  ];

  let body: ReactNode;
  if (card.kind === "received" || card.kind === "number") {
    const number = card.kind === "number" ? card.number : null;
    const bars: ChartBar[] = number
      ? number.buckets.map((bucket) => {
          const value = Number(bucket.total);
          return {
            start: bucket.start,
            value,
            decimal: bucket.total,
            detail: formatDashboardNumber(format, bucket.total, number),
            figure: format.formatCompact(value),
          };
        })
      : data.buckets.map((bucket) => ({
          start: bucket.start,
          value: bucket.count,
          detail: t("forms:records.phoneSummaryTotal", countOf(format, bucket.count)),
          figure: format.formatInteger(bucket.count),
        }));
    body = table
      ? <PeriodTable period={period} bars={bars} valueHeader={number ? t("forms:dashboard.table.total") : t("forms:dashboard.table.count")} />
      : <BarChart label={title} period={period} bars={bars} wide={card.kind === "received"} kind={number ? "total" : "count"} />;
  } else {
    const yesNo = card.kind === "choice" && card.choice.type === "YesNo";
    const labelOf = (row: FormDashboardBreakdownRowResponse, others: boolean) => {
      if (others) return t("forms:dashboard.others");
      if (yesNo && (row.label === "true" || row.label === "false")) return format.formatBoolean(row.label === "true");
      if (card.kind === "respondents") return formatRespondentName({ kind: row.kind, name: row.label }, t);
      return row.label;
    };
    const rows = card.kind === "states"
      ? breakdownRows((data.states ?? []).map(({ state, count }) => ({ label: t(`forms:recordStates.${state}`), count, sums: {}, sumShares: {} })),
        undefined, null, (row) => row.label)
      : card.kind === "choice"
      ? breakdownRows(card.choice.options, card.choice.others, counted, labelOf)
      : breakdownRows(data.respondents, data.respondentsOthers, counted, labelOf);
    body = table
      ? <BreakdownTable rows={rows} counted={counted} person={card.kind === "respondents"} />
      : <BreakdownBars rows={rows} counted={counted} />;
  }

  return (
    <Surface role="region" aria-labelledby={titleId} data-slot="dashboard-card" data-card={card.key}
      className={cn("flex min-w-0 flex-col", card.kind === "received" && "@3xl:col-span-2")}>
      <div className="flex items-start justify-between gap-2 pt-3 pr-2 pb-1 pl-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id={titleId} className="text-[0.875rem] font-semibold [overflow-wrap:anywhere] text-[var(--t1)]">{title}</h2>
          <p className="text-[0.78125rem] text-[var(--t3)]">{cardSubtitle(card, counted, t)}</p>
        </div>
        <RowActions label={t("forms:dashboard.actions.menu", { title })} title={title} actions={actions} />
      </div>
      <div className="px-4 pt-2 pb-4">{body}</div>
    </Surface>
  );
}
