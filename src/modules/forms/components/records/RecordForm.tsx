import { useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { ChevronDownIcon } from "@/shared/ui/icons";
import { loadingBlock } from "@/shared/ui/PageLoading";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/shared/ui/tooltip";
import type { FormRecordDetailResponse, FormRecordVersionQuestionResponse } from "../../api/types";
import { buildRecordZones, columnsForZoneWidth, packZoneRows, type RecordFormZone, type RecordZoneColumns } from "../../lib/recordForm";
import type { RecordFileLocation } from "./RecordFiles";
import { RecordValueField } from "./RecordValues";
import { RecordRowsCards } from "./RecordRowsCards";
import { RecordRowsTable } from "./RecordRowsTable";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";

/** Mientras carga (tableros FRM-Respuesta y FRM-Respuesta-Completa, .esq): renglones de carga en lugar de las zonas. */
const loadingBars = ["w-[60%]", "w-[85%]", "w-[72%]", "w-[90%]", "w-[66%]"] as const;

export function RecordLoadingBars({ className }: { readonly className?: string }) {
  const { t } = useTranslation("common");
  return (
    <div role="status" aria-label={t("common:states.loading")} className={cn("flex flex-col gap-3.5", className)}>
      {loadingBars.map((width) => <span key={width} className={cn(loadingBlock, "h-3", width)} />)}
    </div>
  );
}

/**
 * Las columnas salen del ancho de la zona y no del de la pantalla (87), medido con `ResizeObserver`: la misma respuesta
 * va en dos columnas en la vista rápida, en tres a todo el ancho y en una en el teléfono. Se mide antes de pintar, para que
 * la lectura no salte de una grilla a otra; sin medida (jsdom), una columna.
 */
function useZoneColumns(ref: RefObject<HTMLElement | null>): RecordZoneColumns {
  const [columns, setColumns] = useState<RecordZoneColumns>(1);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = (width: number) => {
      if (width > 0) setColumns(columnsForZoneWidth(width, Number.parseFloat(getComputedStyle(document.documentElement).fontSize)));
    };
    measure(element.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => measure(entries[0]?.contentRect.width ?? 0));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return columns;
}

/**
 * Una zona (88, tablero FRM-Respuesta, .e15-z): el título en su banda arena y la flecha que la pliega; plegada, la banda
 * dice cuántas se respondieron («4 de 5 respondidas»). Arranca abierta. Los renglones se arman con las columnas en uso,
 * con una línea entre renglones.
 */
function RecordZone({ zone, location, compact, definition }: {
  readonly zone: RecordFormZone;
  readonly location: RecordFileLocation;
  readonly compact: boolean;
  readonly definition: readonly FormRecordVersionQuestionResponse[];
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(true);
  const columns = useZoneColumns(sectionRef);
  const rows = useMemo(() => packZoneRows(zone.groups, columns), [zone.groups, columns]);
  const Block = compact || columns === 1 ? RecordRowsCards : RecordRowsTable;
  const toggleLabel = t(open ? "forms:recordDetail.collapseZone" : "forms:recordDetail.expandZone", { zone: zone.title });

  return (
    <section ref={sectionRef} aria-labelledby={headingId}
      className="overflow-hidden rounded-[0.75rem] border border-[var(--borde)] bg-[var(--superficie)]">
      <header className={cn("flex min-h-11 items-center gap-2 bg-[var(--cab)] pr-2 pl-4", open && "border-b border-[var(--borde-cab)]")}>
        <h2 id={headingId} className="min-w-0 flex-1 py-2 text-[0.8125rem] font-semibold text-[var(--t1)] wrap-break-word">{zone.title}</h2>
        {open ? null : (
          <span className="shrink-0 text-[0.8125rem] whitespace-nowrap text-[var(--t2)]">
            {t("forms:recordDetail.answeredSummary", { answered: format.formatInteger(zone.answeredCount), total: format.formatInteger(zone.totalCount) })}
          </span>
        )}
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" aria-expanded={open} aria-label={toggleLabel} onClick={() => setOpen((previous) => !previous)}
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-[0.4375rem] text-[var(--t2)] hover:bg-[var(--s3)] hover:text-[var(--t1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]">
                {/* Abierta, la flecha mira para arriba; plegada, para abajo (.e15-zc .ib). */}
                <ChevronDownIcon strokeWidth={2} className={cn("size-4", open && "rotate-180")} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{toggleLabel}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </header>
      {open ? rows.map((row, index) => (
        <div key={row.map((item) => item.key).join("|")} data-zone-row="" data-columns={columns}
          className={cn("grid items-start gap-4 px-4 py-3", index > 0 && "border-t border-[var(--borde)]",
            columns === 3 ? "grid-cols-3" : columns === 2 ? "grid-cols-2" : "grid-cols-1")}>
          {row.map((item) => (
            <div key={item.key} className={cn("min-w-0", item.fullRow && "col-span-full")}>
              {item.kind === "rows"
                ? item.value?.rows?.length
                  ? <Block label={item.label} rows={item.value.rows} questions={item.questions} definition={definition} />
                  : <ReadOnlyField label={item.label}>{t("forms:records.unanswered")}</ReadOnlyField>
                : <RecordValueField item={item} location={location} definition={definition} />}
            </div>
          ))}
        </div>
      )) : null}
    </section>
  );
}

/**
 * La respuesta leída como el formulario (263, 266 y 269), en la versión con que se cargó: sus zonas, las preguntas en el
 * orden del autor y cada una su control de solo lectura. La usan la vista rápida y la pantalla completa.
 */
export function RecordForm({ detail, formId, scopeKey, compact = false }: {
  readonly detail: Pick<FormRecordDetailResponse, "id" | "questions" | "titles" | "values" | "submittedAtUtc">;
  readonly formId: string;
  readonly scopeKey: string;
  readonly compact?: boolean;
}) {
  const { t } = useTranslation("forms");
  const firstZoneTitle = t("forms:recordDetail.defaultZone");
  const filesZoneTitle = t("forms:recordDetail.filesZone");
  const zones = useMemo(() => buildRecordZones(detail, firstZoneTitle, filesZoneTitle), [detail, firstZoneTitle, filesZoneTitle]);
  const location = { scopeKey, formId, recordId: detail.id, submittedAtUtc: detail.submittedAtUtc };

  return (
    <div className="flex flex-col gap-2.5">
      {zones.map((zone) => <RecordZone key={`${detail.id}:${zone.id}`} zone={zone} location={location}
        compact={compact} definition={detail.questions} />)}
    </div>
  );
}
