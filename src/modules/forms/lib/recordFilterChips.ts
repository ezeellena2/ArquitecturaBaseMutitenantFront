import { validationConstraints } from "@/shared/api/generated/validation";
import type { TFunction } from "i18next";
import type { FormatState } from "@/shared/format/useFormat";
import type { RemoteOptions } from "@/shared/hooks/useResourceOptions";
import type { FilterBarChip, MultipleFilter } from "@/shared/ui/FilterBar";
import type { FormRecordScope } from "../api/records";
import type { FormRecordColumnResponse, FormRecordFacetDimensionResponse, FormRecordFacetOptionResponse } from "../api/types";
import type { FormRecordViewState } from "../hooks/useFormRecordViewState";
import {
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

    if (col.type === "Choice" || col.type === "MultiChoice") {
      const condition = fieldConds[0];
      if (!condition?.values) continue;
      const values = condition.values;
      for (const value of values) {
        const name = view.knownItems[knownFieldOptionKey(col.fieldId, value)]
          ?? facetsMap.get(`field:${col.fieldId}`)?.options.find((opt) => opt.value === value)?.label;
        const label = name ? `${col.label}: ${name}` : col.label;
        chips.push({
          key: `field:${col.fieldId}:${value}`,
          label: block ? t("forms:records.filters.itemChip", { label, block: block.label }) : label,
          onRemove: () => {
            view.setCondition({ ...condition, values: values.filter((item) => item !== value) });
            view.bumpReset();
          },
        });
      }
      continue;
    }
    const val = fieldConds[0]?.values?.[0];
    if (!val) continue;

    let valueText = val;
    if (col.type === "YesNo") {
      valueText = val === "true" ? t("format:boolean.true") : t("format:boolean.false");
    }

    addChip(`${col.label}: ${valueText}`);
  }

  for (const respondent of view.respondents) {
    const encoded = encodeRespondentOption(respondent);
    const fromFacet = facetsMap.get("respondent")?.options.find((opt) => opt.value === encoded)?.label;
    const personLabel =
      view.knownItems[knownRespondentKey(encoded)]
      ?? respondentOptionLabel(encoded, fromFacet ?? "", t);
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
 * «Empresa» en la barra de filtros de la planilla y del tablero: se recuerda cada empresa con su nombre
 * (`companyOptionLabel`). Lo elegido de otra página del servidor se nombra con lo que se recordó al elegirlo o con lo que
 * trajo alguna búsqueda (`knownOptions`).
 */
export function buildRecordCompanyFilter(input: {
  readonly options: readonly FormRecordFacetOptionResponse[];
  readonly knownOptions: readonly FormRecordFacetOptionResponse[];
  readonly remote: RemoteOptions | undefined;
  readonly view: Pick<FormRecordViewState, "companies" | "knownItems" | "setCompanies">;
  readonly t: TFunction;
}): MultipleFilter {
  const { options, knownOptions, remote, view, t } = input;
  const nameOf = (option: FormRecordFacetOptionResponse) => companyOptionLabel(option.value, option.label, t);
  const nameFor = (value: string) => {
    const option = options.find((item) => item.value === value) ?? knownOptions.find((item) => item.value === value);
    return option ? nameOf(option) : view.knownItems[knownCompanyKey(value)] ?? companyOptionLabel(value, "", t);
  };
  return {
    key: "company",
    label: t("forms:records.filters.company"),
    menuLabel: t("forms:records.filters.companyMenu"),
    multiple: true,
    value: view.companies,
    active: view.companies.length > 0,
    filterClearLabel: t("forms:records.filters.clearSelection"),
    max: validationConstraints.FormRecordFiltersHttpRequest.companies.maxItems,
    options: options.map((option) => ({ value: option.value, label: nameOf(option) })),
    selectedOptions: view.companies.map((value) => ({ value, label: nameFor(value) })),
    remote,
    onChange: (next) => view.setCompanies(next, Object.fromEntries(next.map((value) => [knownCompanyKey(value), nameFor(value)]))),
  };
}
