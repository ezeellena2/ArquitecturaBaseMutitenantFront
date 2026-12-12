import type { TFunction } from "i18next";
import type { FormatState } from "@/shared/format/useFormat";
import type { RemoteOptions } from "@/shared/hooks/useResourceOptions";
import type { FilterBarChip, FilterBarFilter } from "@/shared/ui/FilterBar";
import type { FormRecordScope } from "../api/records";
import type { FormRecordColumnResponse, FormRecordFacetDimensionResponse, FormRecordFacetOptionResponse } from "../api/types";
import type { FormRecordViewState } from "../hooks/useFormRecordViewState";
import {
  ALL_FILTER_OPTION,
  companyOptionLabel,
  encodeRespondentOption,
  filterableRecordQuestions,
  isActiveRecordCondition,
  isRecordPresenceOperator,
  knownCompanyKey,
  knownFieldOptionKey,
  knownRespondentKey,
  respondentOptionLabel,
  type RecordFilterQuestion,
} from "./recordFilters";

import { formatChannel } from "./values";

export type RecordFilterDimension =
  | { readonly key: "received"; readonly kind: "received"; readonly label: string; readonly active: boolean }
  | (RecordFilterQuestion & {
      readonly key: string;
      readonly kind: "question";
      readonly label: string;
      readonly active: boolean;
    })
  | { readonly key: "respondent"; readonly kind: "respondent"; readonly label: string; readonly active: boolean }
  | { readonly key: "channel"; readonly kind: "channel"; readonly label: string; readonly active: boolean }
  | { readonly key: "state"; readonly kind: "state"; readonly label: string; readonly active: boolean; readonly approvals: boolean }
  | { readonly key: "version"; readonly kind: "version"; readonly label: string; readonly active: boolean };

/** Dimensiones de «Filtros» en el orden exacto de FRM-Respuestas-Filtros: Recibida, preguntas, Cargó, Versión. */
export function buildRecordFilterDimensions(
  columns: readonly FormRecordColumnResponse[],
  view: Pick<FormRecordViewState, "received" | "conditions" | "respondents" | "versions"> & Partial<Pick<FormRecordViewState, "channels" | "states">>,
  t: TFunction,
  scope?: FormRecordScope,
  showChannel = false,
  approvals?: boolean,
): RecordFilterDimension[] {
  const questions = filterableRecordQuestions(columns);
  return [
    {
      key: "received",
      kind: "received",
      label: t("forms:records.columns.submittedAtUtc"),
      active: Boolean(view.received?.preset || view.received?.fromUtc || view.received?.toUtc),
    },
    ...questions.map(({ column, block }): RecordFilterDimension => ({
      key: `field:${column.fieldId}`,
      kind: "question",
      column,
      block,
      label: column.label,
      active: view.conditions.some(
        (cond) => cond.fieldId === column.fieldId && isActiveRecordCondition(cond),
      ),
    })),
    ...(scope === "own" ? [] : [{
      key: "respondent",
      kind: "respondent",
      label: t("forms:records.columns.respondent"),
      active: view.respondents.length > 0,
    } as const]),
    ...(showChannel || view.channels?.length ? [{
      key: "channel", kind: "channel", label: t("forms:records.columns.channel"), active: Boolean(view.channels?.length),
    } as const] : []),
    ...(approvals === undefined ? [] : [{
      key: "state", kind: "state", label: t("forms:records.columns.state"), active: Boolean(view.states?.length), approvals,
    } as const]),
    {
      key: "version",
      kind: "version",
      label: t("forms:records.filters.versionTitle"),
      active: view.versions.length > 0,
    },
  ];
}

/** Chips de los filtros aplicados dentro de «Filtros» (con `knownItems` para lo elegido fuera de la página). */
export function buildRecordFilterChips(input: {
  readonly columns: readonly FormRecordColumnResponse[];
  readonly view: FormRecordViewState;
  readonly facetsMap: ReadonlyMap<string, FormRecordFacetDimensionResponse>;
  readonly format: FormatState;
  readonly t: TFunction;
}): FilterBarChip[] {
  const { columns, view, facetsMap, format, t } = input;
  const chips: FilterBarChip[] = [];

  if (view.received?.preset) {
    const label =
      view.received.preset === "Today"
        ? t("forms:records.filters.receivedChipToday")
        : view.received.preset === "Last7Days"
          ? t("forms:records.filters.receivedChipLast7Days")
          : t("forms:records.filters.receivedChipThisMonth");
    chips.push({
      key: "received",
      label,
      onRemove: () => {
        view.setReceived(null);
        view.bumpReset();
      },
    });
  }

  for (const { column: col, block } of filterableRecordQuestions(columns)) {
    const fieldConds = view.conditions.filter(
      (cond) => cond.fieldId === col.fieldId && isActiveRecordCondition(cond),
    );
    if (fieldConds.length === 0) continue;

    const addChip = (label: string) => {
      chips.push({
        key: `field:${col.fieldId}`,
        label: block ? t("forms:records.filters.itemChip", { label, block: block.label }) : label,
        onRemove: () => {
          view.setFieldConditions(col.fieldId, []);
          view.bumpReset();
        },
      });
    };

    const presence = fieldConds.find((cond) => isRecordPresenceOperator(cond.operator))?.operator;
    if (isRecordPresenceOperator(presence)) {
      addChip(`${col.label}: ${t(`forms:records.filters.presence.${presence}`)}`);
      continue;
    }

    if (col.type === "Number" || col.type === "Calculation" || col.type === "Date") {
      const gte = fieldConds.find((c) => c.operator === "gte")?.values?.[0];
      const lte = fieldConds.find((c) => c.operator === "lte")?.values?.[0];
      if (!gte && !lte) continue;
      const fmt = (val: string) =>
        format.isLoading
          ? val
          : col.type === "Date"
            ? format.formatDate(val)
            : format.formatDecimalText(val);
      const label =
        gte && lte
          ? t("forms:records.filters.rangeChipBetween", { field: col.label, min: fmt(gte), max: fmt(lte) })
          : gte
            ? t("forms:records.filters.rangeChipFrom", { field: col.label, min: fmt(gte) })
            : t("forms:records.filters.rangeChipTo", { field: col.label, max: fmt(lte!) });
      addChip(label);
      continue;
    }

    const val = fieldConds[0]?.values?.[0];
    if (!val) continue;

    let valueText = val;
    if (col.type === "YesNo") {
      valueText = val === "true" ? t("format:boolean.true") : t("format:boolean.false");
    } else if (col.type === "Choice" || col.type === "MultiChoice") {
      const fromFacet = facetsMap.get(`field:${col.fieldId}`)?.options.find((opt) => opt.value === val)?.label;
      valueText = view.knownItems[knownFieldOptionKey(col.fieldId, val)] ?? fromFacet ?? val;
    }

    addChip(`${col.label}: ${valueText}`);
  }

  for (const respondent of view.respondents) {
    const encoded = encodeRespondentOption(respondent);
    const fromFacet = facetsMap.get("respondent")?.options.find((opt) => opt.value === encoded)?.label;
    const personLabel =
      view.knownItems[knownRespondentKey(encoded)]
      ?? (fromFacet !== undefined ? respondentOptionLabel(encoded, fromFacet, t) : encoded);
    chips.push({
      key: `respondent:${encoded}`,
      label: `${t("forms:records.columns.respondent")}: ${personLabel}`,
      onRemove: () => {
        view.setRespondents(view.respondents.filter((item) => encodeRespondentOption(item) !== encoded));
        view.bumpReset();
      },
    });
  }

  for (const channel of view.channels ?? []) {
    chips.push({
      key: `channel:${channel}`,
      label: `${t("forms:records.columns.channel")}: ${formatChannel(channel, t)}`,
      onRemove: () => { view.setChannels(view.channels.filter((item) => item !== channel)); view.bumpReset(); },
    });
  }

  for (const state of view.states ?? []) {
    chips.push({
      key: `state:${state}`,
      label: `${t("forms:records.columns.state")}: ${t(`forms:recordStates.${state}`)}`,
      onRemove: () => { view.setStates(view.states.filter((item) => item !== state)); view.bumpReset(); },
    });
  }

  for (const ver of view.versions) {
    chips.push({
      key: `version:${ver}`,
      label: t("forms:records.filters.versionChip", {
        n: format.isLoading ? String(ver) : format.formatInteger(ver),
      }),
      onRemove: () => {
        view.setVersions(view.versions.filter((item) => item !== ver));
        view.bumpReset();
      },
    });
  }

  return chips;
}

/**
 * «Empresa» en la barra de filtros de la planilla y del tablero: «Todas las empresas» primero y cada empresa con su nombre
 * (`companyOptionLabel`). Lo elegido de otra página del servidor se nombra con lo que se recordó al elegirlo o con lo que
 * trajo alguna búsqueda (`knownOptions`).
 */
export function buildRecordCompanyFilter(input: {
  readonly options: readonly FormRecordFacetOptionResponse[];
  readonly knownOptions: readonly FormRecordFacetOptionResponse[];
  readonly remote: RemoteOptions | undefined;
  readonly view: Pick<FormRecordViewState, "companies" | "knownItems" | "setCompanies">;
  readonly t: TFunction;
}): FilterBarFilter {
  const { options, knownOptions, remote, view, t } = input;
  const nameOf = (option: FormRecordFacetOptionResponse) => companyOptionLabel(option.value, option.label, t);
  const filterOptions = [
    { value: ALL_FILTER_OPTION, label: t("forms:records.filters.allCompanies") },
    ...options.map((option) => ({ value: option.value, label: nameOf(option) })),
  ];
  const selected = view.companies[0] ?? "";
  const known = knownOptions.find((option) => option.value === selected);
  return {
    key: "company",
    label: t("forms:records.filters.company"),
    menuLabel: t("forms:records.filters.companyMenu"),
    value: selected,
    active: selected !== "",
    options: filterOptions,
    remote,
    selectedLabel: selected ? view.knownItems[knownCompanyKey(selected)] ?? (known ? nameOf(known) : undefined) : undefined,
    onChange: (next) => {
      if (!next || next === ALL_FILTER_OPTION) {
        view.setCompanies([]);
        return;
      }
      const chosen = filterOptions.find((option) => option.value === next)?.label
        ?? knownOptions.find((option) => option.value === next)?.label;
      view.setCompanies([next], chosen ? { [knownCompanyKey(next)]: chosen } : undefined);
    },
  };
}

/** Lo elegido en un filtro de la barra, como lo dice su chip: la opción de la lista o lo recordado al elegirla. */
export function selectedFilterLabel(filter: FilterBarFilter): string {
  return filter.options.find((option) => option.value === filter.value)?.label ?? filter.selectedLabel ?? "";
}
