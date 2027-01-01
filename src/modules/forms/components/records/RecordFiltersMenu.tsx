import { ListFilter } from "lucide-react";
import { Fragment, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { NumberText } from "@/shared/ui/format/NumberText";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";
import type { FormRecordFacetDimensionResponse } from "../../api/types";
import type { FormRecordViewState } from "../../hooks/useFormRecordViewState";
import type { RecordFilterDimension } from "../../lib/recordFilterChips";
import { RecordFacetControl } from "./RecordFacetControl";

export interface RecordFiltersMenuProps {
  readonly formId: string;
  readonly dimensions: readonly RecordFilterDimension[];
  readonly versions: readonly number[];
  readonly facetsMap: ReadonlyMap<string, FormRecordFacetDimensionResponse>;
  readonly facetsError: boolean;
  readonly view: FormRecordViewState;
  readonly onOpenChange?: (open: boolean) => void;
  readonly onActiveFacet?: (key: string | undefined) => void;
}

function blockOf(dimension: RecordFilterDimension | undefined) {
  return dimension?.kind === "question" ? dimension.block : undefined;
}

/**
 * «Filtros» de la planilla de respuestas en escritorio (FRM-Respuestas-Filtros, decisiones 143, 144 y 262):
 * a la izquierda `Recibida`, cada pregunta filtrable en orden, `Cargó` y `Versión del formulario` con punto de activo;
 * a la derecha el control de la dimensión marcada, aplicando cada cambio enseguida.
 */
export function RecordFiltersMenu({
  formId,
  dimensions,
  versions,
  facetsMap,
  facetsError,
  view,
  onOpenChange,
  onActiveFacet,
}: RecordFiltersMenuProps) {
  const { t } = useTranslation(["common", "forms"]);
  const baseId = useId();
  const [open, setOpen] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string>(dimensions[0]?.key ?? "received");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const currentIndex = Math.max(
    0,
    dimensions.findIndex((item) => item.key === selectedKey),
  );
  const current = dimensions[currentIndex] ?? dimensions[0];
  useEffect(() => {
    onActiveFacet?.(open ? current?.key : undefined);
  }, [open, current?.key, onActiveFacet]);
  if (!current) return null;

  const appliedCount = dimensions.filter((item) => item.active).length;
  const panelId = `${baseId}-panel`;

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (dimensions.length === 0) return;
    let nextIndex = -1;
    if (event.key === "ArrowDown") {
      nextIndex = (index + 1) % dimensions.length;
    } else if (event.key === "ArrowUp") {
      nextIndex = (index - 1 + dimensions.length) % dimensions.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = dimensions.length - 1;
    }
    if (nextIndex >= 0) {
      event.preventDefault();
      const target = dimensions[nextIndex];
      if (target) {
        setSelectedKey(target.key);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        onOpenChange?.(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            "h-8 rounded-[0.5rem] px-3 text-[0.8125rem] shadow-none",
            appliedCount > 0
              ? "border-[var(--marca)] bg-[var(--marca-t)] font-medium text-[var(--marca-tx)]"
              : "border-[var(--borde)] bg-[var(--superficie)] font-normal text-[var(--t2)]",
          )}
        >
          <ListFilter aria-hidden="true" className="size-3.5" />
          {t("common:filters.title")}
          {appliedCount > 0 ? (
            <span data-slot="filter-count" className="text-[var(--marca-tx)]">
              <NumberText value={appliedCount} />
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={4}
        collisionPadding={8}
        role="dialog"
        aria-label={t("common:filters.title")}
        className="z-50 flex max-h-[min(28rem,var(--radix-popover-content-available-height))] w-130 max-w-[calc(100vw-2rem)] overflow-hidden rounded-[0.625rem] border border-[var(--borde2)] bg-[var(--superficie)] text-[0.8125rem] text-[var(--t1)] shadow-[var(--sombra-menu)]"
      >
        <div
          role="tablist"
          aria-orientation="vertical"
          aria-label={t("common:filters.title")}
          className="flex w-55 shrink-0 flex-col overflow-y-auto border-r border-[var(--borde)]"
        >
          {dimensions.map((item, index) => {
            const selected = item.key === current.key;
            const block = blockOf(item);
            const startsBlock = block && blockOf(dimensions[index - 1])?.fieldId !== block.fieldId;
            return (
              <Fragment key={item.key}>
                {startsBlock ? (
                  <div aria-hidden="true" className="border-t border-[var(--borde)] bg-[var(--s2)] px-3.5 py-2 font-semibold text-[var(--t2)]">
                    {block.label}
                  </div>
                ) : null}
                <button
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`${baseId}-tab-${index}`}
                  type="button"
                  role="tab"
                  aria-label={item.kind === "state" ? t("forms:correction.responseState") : undefined}
                  tabIndex={selected ? 0 : -1}
                  aria-selected={selected}
                  aria-controls={panelId}
                  aria-describedby={block ? `${baseId}-scope-${index}` : undefined}
                  onClick={() => setSelectedKey(item.key)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={cn(
                    "flex min-h-9.5 items-center justify-between gap-2 px-3.5 py-2 text-left text-[var(--t1)] not-first:border-t not-first:border-[var(--borde)] hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--foco)]",
                    block && "pl-7",
                    selected &&
                      "bg-[var(--marca-t)] font-semibold text-[var(--marca-tx)] shadow-[inset_3px_0_0_var(--marca)] hover:bg-[var(--marca-t)]",
                  )}
                >
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item.label}</span>
                  {item.active ? (
                    <span
                      data-slot="filter-dot"
                      aria-hidden="true"
                      className="size-1.5 shrink-0 rounded-full bg-[var(--marca)]"
                    />
                  ) : null}
                </button>
                {block ? (
                  <span id={`${baseId}-scope-${index}`} hidden>{t("forms:records.filters.itemScope", { block: block.label })}</span>
                ) : null}
              </Fragment>
            );
          })}
        </div>
        <div
          id={panelId}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${currentIndex}`}
          className="flex min-w-0 flex-1 flex-col overflow-y-auto p-3.5"
        >
          <RecordFacetControl
            key={current.key}
            formId={formId}
            dimension={current}
            versions={versions}
            facetsMap={facetsMap}
            facetsError={facetsError}
            view={view}
            phone={false}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Controles apilados de «Filtros» a pantalla completa en el teléfono (M-FRM-Respuestas, debajo de «Empresa»):
 * mientras está montado avisa al dueño para que hidrate las facetas visibles.
 */
export function RecordPhoneFilters({
  formId,
  dimensions,
  versions,
  facetsMap,
  facetsError,
  view,
  onOpenChange,
}: RecordFiltersMenuProps) {
  useEffect(() => {
    onOpenChange?.(true);
    return () => {
      onOpenChange?.(false);
    };
  }, [onOpenChange]);

  return (
    <>
      {dimensions.map((dimension, index) => {
        const block = blockOf(dimension);
        return (
          <Fragment key={dimension.key}>
            {block && blockOf(dimensions[index - 1])?.fieldId !== block.fieldId ? (
              <div className="mt-5 border-y border-[var(--borde)] bg-[var(--s2)] px-4 py-2.5 text-[0.8125rem] font-semibold text-[var(--t2)]">
                {block.label}
              </div>
            ) : null}
            <RecordFacetControl
              formId={formId}
              dimension={dimension}
              versions={versions}
              facetsMap={facetsMap}
              facetsError={facetsError}
              view={view}
              phone
            />
          </Fragment>
        );
      })}
    </>
  );
}
