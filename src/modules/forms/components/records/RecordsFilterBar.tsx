import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { FilterBar, type FilterBarChip, type MultipleFilter, type FilterBarSort } from "@/shared/ui/FilterBar";
import type { FormRecordColumnsResponse, FormRecordFacetDimensionResponse } from "../../api/types";
import type { FormRecordViewState } from "../../hooks/useFormRecordViewState";
import type { RecordFilterDimension } from "../../lib/recordFilterChips";
import { maxRecordSearchLength, recordChannels, visibleRecordStates } from "../../lib/recordFilters";
import { formatChannel } from "../../lib/values";
import { RecordFiltersMenu, RecordPhoneFilters } from "./RecordFiltersMenu";

export interface RecordsFilterBarProps {
  readonly formId: string;
  readonly columns: Pick<FormRecordColumnsResponse, "formName" | "searchLabels" | "versions">;
  readonly view: FormRecordViewState;
  readonly companyFilter: MultipleFilter;
  readonly dimensions: readonly RecordFilterDimension[];
  readonly facetsMap: ReadonlyMap<string, FormRecordFacetDimensionResponse>;
  readonly facetsError: boolean;
  readonly chips: readonly FilterBarChip[];
  readonly onFiltersMenuOpenChange: (open: boolean) => void;
  readonly onActiveFacet: (key: string | undefined) => void;
  /** Lo que va a la derecha en la compu: «Columnas» en la planilla y «Día | Semana | Mes» en el tablero. */
  readonly trailing?: ReactNode;
  /** «Ordenar por», solo en la planilla. */
  readonly sort?: FilterBarSort;
}

/**
 * La barra de filtros de las respuestas, la misma en la planilla y en el tablero (estado del módulo por formulario): la
 * búsqueda en textos largos si el formulario tiene alguno, «Empresa», «Filtros» y los chips de lo aplicado.
 */
export function RecordsFilterBar({
  formId,
  columns,
  view,
  companyFilter,
  dimensions,
  facetsMap,
  facetsError,
  chips,
  onFiltersMenuOpenChange,
  onActiveFacet,
  trailing,
  sort,
}: RecordsFilterBarProps) {
  const { t } = useTranslation(["forms", "common"]);
  const { phone } = useAppChrome();
  const hasLongTextSearch = columns.searchLabels.length > 0;
  const filters = [companyFilter];
  const filterClearLabel = t("forms:records.filters.clearSelection");
  const state = dimensions.find((dimension) => dimension.kind === "state");
  if (!phone && state?.approvals) {
    const states = visibleRecordStates(true);
    filters.unshift({
      key: state.key, label: state.label, menuLabel: state.label, active: state.active,
      multiple: true, filterClearLabel, value: view.states,
      options: states.map((value) => ({ value, label: t(`forms:recordStates.${value}`) })),
      onChange: (next) => view.setStates(states.filter((value) => next.includes(value))),
    });
  }
  const channelDimension = dimensions.find(({ kind }) => kind === "channel");
  if (!phone && channelDimension) filters.push({
    key: channelDimension.key,
    label: channelDimension.label,
    menuLabel: channelDimension.label,
    active: channelDimension.active,
    multiple: true, filterClearLabel, value: view.channels,
    options: recordChannels.map((channel) => ({ value: channel, label: formatChannel(channel, t) })),
    onChange: (values) => view.setChannels(recordChannels.filter((channel) => values.includes(channel))),
  });
  const menuProps = {
    formId,
    dimensions: dimensions.filter((item) => !filters.some((filter) => filter.key === item.key)),
    versions: columns.versions,
    facetsMap,
    facetsError,
    view,
    onOpenChange: onFiltersMenuOpenChange,
    onActiveFacet,
  };
  return (
    <FilterBar
      label={t("forms:records.filters.label")}
      searchLabel={hasLongTextSearch ? t("forms:records.filters.search") : undefined}
      searchValue={view.search}
      onSearchChange={hasLongTextSearch ? view.setSearch : undefined}
      searchMaxLength={maxRecordSearchLength}
      phoneTools={hasLongTextSearch ? "search-and-filter" : "filter"}
      screen={columns.formName}
      filters={filters}
      extraFilters={!phone ? <RecordFiltersMenu {...menuProps} /> : undefined}
      phoneFiltersContent={<RecordPhoneFilters {...menuProps} />}
      extraChips={chips.filter((chip) => !filters.some((filter) => chip.key.startsWith(`${filter.key}:`)))}
      hasExtraFilters={chips.length > 0}
      clearLabel={t("common:actions.clear")}
      onClear={view.clearAllFilters}
      trailing={trailing}
      sort={sort}
    />
  );
}
