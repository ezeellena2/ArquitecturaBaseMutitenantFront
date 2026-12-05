import type { TFunction } from "i18next";
import type { FormatState } from "@/shared/format/useFormat";
import type { FilterBarChip } from "@/shared/ui/FilterBar";
import type { FormRecordColumnResponse, FormRecordFacetDimensionResponse } from "../api/types";
import type { FormRecordViewState } from "../hooks/useFormRecordViewState";
import {
  encodeRespondentOption,
  filterableQuestionColumns,
  knownFieldOptionKey,
  knownRespondentKey,
  respondentOptionLabel,
} from "./recordFilters";

export type RecordFilterDimension =
  | { readonly key: "received"; readonly kind: "received"; readonly label: string; readonly active: boolean }
  | {
      readonly key: string;
      readonly kind: "question";
      readonly column: FormRecordColumnResponse;
      readonly label: string;
      readonly active: boolean;
    }
  | { readonly key: "respondent"; readonly kind: "respondent"; readonly label: string; readonly active: boolean }
  | { readonly key: "version"; readonly kind: "version"; readonly label: string; readonly active: boolean };

/** Dimensiones de «Filtros» en el orden exacto de FRM-Respuestas-Filtros: Recibida, preguntas, Cargó, Versión. */
export function buildRecordFilterDimensions(
  columns: readonly FormRecordColumnResponse[],
  view: Pick<FormRecordViewState, "received" | "conditions" | "respondents" | "versions">,
  t: TFunction,
): RecordFilterDimension[] {
  const questions = filterableQuestionColumns(columns);
  return [
    {
      key: "received",
      kind: "received",
      label: t("forms:records.columns.submittedAtUtc"),
      active: Boolean(view.received?.preset || view.received?.fromUtc || view.received?.toUtc),
    },
    ...questions.map((column): RecordFilterDimension => ({
      key: `field:${column.fieldId}`,
      kind: "question",
      column,
      label: column.label,
      active: view.conditions.some(
        (cond) => cond.fieldId === column.fieldId && (cond.values?.length ?? 0) > 0,
      ),
    })),
    {
      key: "respondent",
      kind: "respondent",
      label: t("forms:records.columns.respondent"),
      active: view.respondents.length > 0,
    },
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

  for (const col of filterableQuestionColumns(columns)) {
    const fieldConds = view.conditions.filter(
      (cond) => cond.fieldId === col.fieldId && (cond.values?.length ?? 0) > 0,
    );
    if (fieldConds.length === 0) continue;

    if (col.type === "Number" || col.type === "Date") {
      const gte = fieldConds.find((c) => c.operator === "gte")?.values?.[0];
      const lte = fieldConds.find((c) => c.operator === "lte")?.values?.[0];
      if (!gte && !lte) continue;
      const fmt = (val: string) =>
        format.isLoading
          ? val
          : col.type === "Number"
            ? format.formatDecimalText(val)
            : format.formatDate(val);
      const label =
        gte && lte
          ? t("forms:records.filters.rangeChipBetween", { field: col.label, min: fmt(gte), max: fmt(lte) })
          : gte
            ? t("forms:records.filters.rangeChipFrom", { field: col.label, min: fmt(gte) })
            : t("forms:records.filters.rangeChipTo", { field: col.label, max: fmt(lte!) });
      chips.push({
        key: `field:${col.fieldId}`,
        label,
        onRemove: () => {
          view.setFieldConditions(col.fieldId, []);
          view.bumpReset();
        },
      });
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

    chips.push({
      key: `field:${col.fieldId}`,
      label: `${col.label}: ${valueText}`,
      onRemove: () => {
        view.setFieldConditions(col.fieldId, []);
        view.bumpReset();
      },
    });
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
