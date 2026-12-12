import { useContext, useId, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { validationConstraints } from "@/shared/api/generated/validation";
import { NumberAmbiguousError } from "@/shared/format/parsers";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { cn } from "@/shared/lib/utils";
import { DateField } from "@/shared/ui/fields/DateField";
import { FormField } from "@/shared/ui/FormField";
import { InfoTip } from "@/shared/ui/InfoTip";
import { Input } from "@/shared/ui/input";
import { Picker, type PickerOption } from "@/shared/ui/Picker";
import { FACET_OPTIONS_PAGE_SIZE, facetResourceOptions } from "../../api/records";
import { FormRecordScopeContext } from "../../hooks/formRecordScope";
import type {
  FormRecordColumnResponse,
  FormRecordConditionInput,
  FormRecordFacetDimensionResponse,
  FormRecordReceivedPreset,
} from "../../api/types";
import {
  ALL_FILTER_OPTION,
  compareCanonicalDecimals,
  decodeRespondentOption,
  encodeRespondentOption,
  knownFieldOptionKey,
  knownRespondentKey,
  locationPresenceOperators,
  respondentOptionLabel,
  recordChannels,
  visibleRecordStates,
} from "../../lib/recordFilters";
import type { FormRecordViewState } from "../../hooks/useFormRecordViewState";
import type { RecordFilterDimension } from "../../lib/recordFilterChips";

import { formatChannel } from "../../lib/values";

const maxContainsLength = validationConstraints.FormRecordFiltersHttpRequest.search.maxLength;
const receivedPresets: readonly NonNullable<FormRecordReceivedPreset>[] = ["Today", "Last7Days", "ThisMonth"];

export interface RecordFacetControlProps {
  readonly formId: string;
  readonly dimension: RecordFilterDimension;
  readonly versions: readonly number[];
  readonly facetsMap: ReadonlyMap<string, FormRecordFacetDimensionResponse>;
  readonly facetsError: boolean;
  readonly view: FormRecordViewState;
  readonly phone: boolean;
}

/**
 * Control de una dimensión dentro de «Filtros» (FRM-Respuestas-Filtros y M-FRM-Respuestas, decisiones 143 y 262):
 * cada cambio se aplica enseguida; las opciones nunca muestran cantidades y, cuando superan diez o vienen del servidor,
 * buscan adentro con «Mostrar 20 más».
 */
export function RecordFacetControl({
  formId,
  dimension,
  versions,
  facetsMap,
  facetsError,
  view,
  phone,
}: RecordFacetControlProps) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const pickerId = useId();

  const wrapperClass = cn("flex flex-col", phone ? "gap-2 px-4 pt-5" : "gap-2");
  const titleClass = phone
    ? "text-[0.8125rem] font-semibold text-[var(--t3)]"
    : "text-[0.8125rem] font-semibold text-[var(--t1)]";

  if (dimension.kind === "received") {
    const current = view.received?.preset ?? ALL_FILTER_OPTION;
    const options: PickerOption[] = receivedPresets.map((preset) => ({
      value: preset,
      label:
        preset === "Today"
          ? t("forms:records.filters.receivedPresets.Today")
          : preset === "Last7Days"
            ? t("forms:records.filters.receivedPresets.Last7Days")
            : t("forms:records.filters.receivedPresets.ThisMonth"),
    }));
    return (
      <div className={wrapperClass}>
        <span id={`${pickerId}-label`} className={titleClass}>{dimension.label}</span>
        <Picker
          id={pickerId}
          first={{ value: ALL_FILTER_OPTION, label: t("forms:records.filters.allDates") }}
          options={options}
          value={current}
          onChange={(next) => {
            if (next === current) return;
            if (next === ALL_FILTER_OPTION) {
              view.setReceived(null);
              return;
            }
            view.setReceived({ preset: next as FormRecordReceivedPreset });
          }}
        />
      </div>
    );
  }

  if (dimension.kind === "state") {
    const states = visibleRecordStates(dimension.approvals);
    return <div className={wrapperClass}>
      <span id={`${pickerId}-label`} className={titleClass}>{dimension.label}</span>
      <Picker id={pickerId} value={view.states[0] ?? ALL_FILTER_OPTION}
        first={{ value: ALL_FILTER_OPTION, label: t("forms:records.filters.allStates") }}
        options={states.map((state) => ({ value: state, label: t(`forms:recordStates.${state}`) }))}
        onChange={(next) => view.setStates(states.filter((state) => state === next))} />
    </div>;
  }

  if (dimension.kind === "channel") {
    return (
      <div className={wrapperClass}>
        <span id={`${pickerId}-label`} className={titleClass}>{dimension.label}</span>
        <Picker id={pickerId} value={view.channels[0] ?? ALL_FILTER_OPTION}
          first={{ value: ALL_FILTER_OPTION, label: t("forms:records.filters.allOptions") }}
          options={recordChannels.map((channel) => ({ value: channel, label: formatChannel(channel, t) }))}
          onChange={(next) => {
            const selected = recordChannels.find((channel) => channel === next);
            view.setChannels(selected ? [selected] : []);
          }} />
      </div>
    );
  }

  if (dimension.kind === "version") {
    const current = view.versions[0] !== undefined ? String(view.versions[0]) : ALL_FILTER_OPTION;
    const mergedVersions = [...new Set([...versions, ...view.versions])];
    const options: PickerOption[] = mergedVersions.map((ver) => ({
      value: String(ver),
      label: t("forms:records.filters.versionOption", {
        n: format.isLoading ? String(ver) : format.formatInteger(ver),
      }),
    }));
    return (
      <div className={wrapperClass}>
        <span id={`${pickerId}-label`} className={titleClass}>{dimension.label}</span>
        <Picker
          id={pickerId}
          first={{ value: ALL_FILTER_OPTION, label: t("forms:records.filters.allOptions") }}
          options={options}
          value={current}
          onChange={(next) => {
            if (next === current) return;
            if (next === ALL_FILTER_OPTION) {
              view.setVersions([]);
              return;
            }
            const parsed = Number(next);
            if (Number.isSafeInteger(parsed) && parsed >= 1) {
              view.setVersions([parsed]);
            }
          }}
        />
      </div>
    );
  }

  if (dimension.kind === "respondent") {
    const current = view.respondents[0] ? encodeRespondentOption(view.respondents[0]) : ALL_FILTER_OPTION;
    return (
      <div className={wrapperClass}>
        <span id={`${pickerId}-label`} className={titleClass}>{dimension.label}</span>
        <ServerFacetPicker
          pickerId={pickerId}
          formId={formId}
          dimensionKey="respondent"
          currentValue={current}
          knownLabel={current !== ALL_FILTER_OPTION ? view.knownItems[knownRespondentKey(current)] : undefined}
          labelOf={(value, label) => respondentOptionLabel(value, label, t)}
          facetsMap={facetsMap}
          facetsError={facetsError}
          view={view}
          onSelect={(next, chosenLabel) => {
            if (next === ALL_FILTER_OPTION) {
              view.setRespondents([]);
              return;
            }
            const decoded = decodeRespondentOption(next);
            if (decoded) {
              view.setRespondents([decoded], chosenLabel ? { [knownRespondentKey(next)]: chosenLabel } : undefined);
            }
          }}
        />
      </div>
    );
  }

  const { column, block } = dimension;
  const scopeHelp = block && t("forms:records.filters.itemScope", { block: block.label });
  const questionLabel = (
    <div className="flex items-center gap-1">
      <span id={`${pickerId}-label`} className={titleClass}>{dimension.label}</span>
      {scopeHelp && !phone ? <InfoTip title={dimension.label} text={scopeHelp} /> : null}
    </div>
  );

  if (column.type === "Location") {
    const current = view.conditions.find((cond) => cond.fieldId === column.fieldId)?.operator ?? ALL_FILTER_OPTION;
    return <div className={wrapperClass}>
      {questionLabel}
      <Picker id={pickerId} value={current}
        first={{ value: ALL_FILTER_OPTION, label: t("forms:records.filters.allOptions") }}
        options={locationPresenceOperators.map((operator) => ({ value: operator, label: t(`forms:records.filters.presence.${operator}`) }))}
        onChange={(next) => {
          const operator = locationPresenceOperators.find((candidate) => candidate === next);
          if (operator) view.setCondition({ fieldId: column.fieldId, operator, values: [] });
          else view.setFieldConditions(column.fieldId, []);
        }} />
    </div>;
  }

  if (column.type === "YesNo") {
    const activeCond = view.conditions.find((cond) => cond.fieldId === column.fieldId);
    const current = activeCond?.values?.[0] ?? ALL_FILTER_OPTION;
    const options: PickerOption[] = [
      { value: "true", label: t("format:boolean.true") },
      { value: "false", label: t("format:boolean.false") },
    ];
    return (
      <div className={wrapperClass}>
        {questionLabel}
        <Picker
          id={pickerId}
          first={{ value: ALL_FILTER_OPTION, label: t("forms:records.filters.allOptions") }}
          options={options}
          value={current}
          onChange={(next) => {
            if (next === current) return;
            if (next === ALL_FILTER_OPTION) {
              view.setFieldConditions(column.fieldId, []);
              return;
            }
            view.setCondition({ fieldId: column.fieldId, operator: "in", values: [next] });
          }}
        />
      </div>
    );
  }

  if (column.type === "Choice" || column.type === "MultiChoice") {
    const activeCond = view.conditions.find((cond) => cond.fieldId === column.fieldId);
    const current = activeCond?.values?.[0] ?? ALL_FILTER_OPTION;
    const operator = column.type === "MultiChoice" ? "anyOf" : "in";
    const dimensionKey = `field:${column.fieldId}`;
    return (
      <div className={wrapperClass}>
        {questionLabel}
        <ServerFacetPicker
          pickerId={pickerId}
          formId={formId}
          dimensionKey={dimensionKey}
          currentValue={current}
          knownLabel={current !== ALL_FILTER_OPTION ? view.knownItems[knownFieldOptionKey(column.fieldId, current)] : undefined}
          facetsMap={facetsMap}
          facetsError={facetsError}
          view={view}
          onSelect={(next, chosenLabel) => {
            if (next === ALL_FILTER_OPTION) {
              view.setFieldConditions(column.fieldId, []);
              return;
            }
            view.setCondition(
              { fieldId: column.fieldId, operator, values: [next] },
              chosenLabel ? { [knownFieldOptionKey(column.fieldId, next)]: chosenLabel } : undefined,
            );
          }}
        />
      </div>
    );
  }

  if (column.type === "Number" || column.type === "Calculation") {
    return (
      <DecimalRangeFilter
        key={`num:${column.fieldId}:${view.resetSeq}`}
        column={column}
        label={dimension.label}
        scopeHelp={scopeHelp}
        view={view}
        phone={phone}
      />
    );
  }

  if (column.type === "Date") {
    return (
      <DateRangeFilter
        key={`date:${column.fieldId}:${view.resetSeq}`}
        column={column}
        label={dimension.label}
        scopeHelp={scopeHelp}
        view={view}
        phone={phone}
      />
    );
  }

  return (
    <TextRecordFilter
      key={`txt:${column.fieldId}:${view.resetSeq}`}
      column={column}
      label={dimension.label}
      scopeHelp={scopeHelp}
      view={view}
      phone={phone}
    />
  );
}

function ServerFacetPicker({
  pickerId,
  formId,
  dimensionKey,
  currentValue,
  knownLabel,
  labelOf = (_value, label) => label,
  facetsMap,
  facetsError,
  view,
  onSelect,
}: {
  readonly pickerId: string;
  readonly formId: string;
  readonly dimensionKey: string;
  readonly currentValue: string;
  readonly knownLabel: string | undefined;
  /** El nombre que se muestra de cada opción; «Cargó» nombra a quien llega sin nombre. */
  readonly labelOf?: (value: string, label: string) => string;
  readonly facetsMap: ReadonlyMap<string, FormRecordFacetDimensionResponse>;
  readonly facetsError: boolean;
  readonly view: FormRecordViewState;
  readonly onSelect: (nextValue: string, chosenLabel: string | undefined) => void;
}) {
  const { t } = useTranslation("forms");
  const [open, setOpen] = useState(false);
  const scope = useContext(FormRecordScopeContext);

  const facet = facetsMap.get(dimensionKey);
  const useServer = Boolean(facet?.hasMore) || (facetsError && !facet);

  const resource = useMemo(
    () => facetResourceOptions(formId, dimensionKey, view.apiFilters, scope),
    [formId, dimensionKey, view.apiFilters, scope],
  );
  const resourceQuery = useResourceOptions(resource, useServer && open);

  const named = (item: { readonly value: string; readonly label: string } | undefined) =>
    item ? labelOf(item.value, item.label) : undefined;
  const options: PickerOption[] = (useServer ? resourceQuery.items : (facet?.options ?? [])).map((item) => ({
    value: item.value,
    label: labelOf(item.value, item.label),
  }));

  const resolvedSelectedLabel =
    currentValue !== ALL_FILTER_OPTION
      ? knownLabel
        ?? named(resourceQuery.knownItems.find((item) => item.value === currentValue))
        ?? named(facet?.options.find((item) => item.value === currentValue))
      : undefined;

  const selectedOptions: PickerOption[] =
    currentValue !== ALL_FILTER_OPTION && resolvedSelectedLabel && !options.some((opt) => opt.value === currentValue)
      ? [{ value: currentValue, label: resolvedSelectedLabel }]
      : [];

  return (
    <Picker
      id={pickerId}
      first={{ value: ALL_FILTER_OPTION, label: t("forms:records.filters.allOptions") }}
      options={options}
      selectedOptions={selectedOptions}
      value={currentValue}
      remote={useServer ? resourceQuery.remote : undefined}
      pageSize={useServer ? FACET_OPTIONS_PAGE_SIZE : undefined}
      onOpenChange={setOpen}
      onChange={(next) => {
        if (next === currentValue) return;
        const chosen =
          options.find((opt) => opt.value === next)?.label
          ?? named(resourceQuery.knownItems.find((item) => item.value === next))
          ?? named(facet?.options.find((item) => item.value === next));
        onSelect(next, chosen);
      }}
    />
  );
}

function DecimalRangeFilter({
  column,
  label,
  scopeHelp,
  view,
  phone,
}: {
  readonly column: FormRecordColumnResponse;
  readonly label: string;
  readonly scopeHelp?: string;
  readonly view: FormRecordViewState;
  readonly phone: boolean;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const fromId = useId();
  const toId = useId();
  const alertId = useId();

  const { existingGte, existingLte } = rangeBounds(view, column.fieldId);

  const [fromDraft, setFromDraft] = useState<string | null>(null);
  const [toDraft, setToDraft] = useState<string | null>(null);
  const [fromValue, setFromValue] = useState<string | null>(existingGte);
  const [toValue, setToValue] = useState<string | null>(existingLte);
  const [fromProblem, setFromProblem] = useState<"invalidNumber" | "numberAmbiguous" | null>(null);
  const [toProblem, setToProblem] = useState<"invalidNumber" | "numberAmbiguous" | null>(null);
  const [fromTouched, setFromTouched] = useState(false);
  const [toTouched, setToTouched] = useState(false);

  const displayedFrom = !format.isLoading && fromValue !== null ? format.formatDecimalText(fromValue) : "";
  const displayedTo = !format.isLoading && toValue !== null ? format.formatDecimalText(toValue) : "";

  const inverted =
    fromProblem === null
    && toProblem === null
    && fromValue !== null
    && toValue !== null
    && compareCanonicalDecimals(fromValue, toValue) > 0;

  function applyRange(nextFrom: string | null, nextTo: string | null, hasParseProblem: boolean) {
    if (hasParseProblem) return;
    if (nextFrom !== null && nextTo !== null && compareCanonicalDecimals(nextFrom, nextTo) > 0) {
      return;
    }
    view.setFieldConditions(column.fieldId, rangeConditions(column.fieldId, nextFrom, nextTo));
  }

  function handleFromChange(raw: string) {
    setFromDraft(raw);
    try {
      const parsed = format.parseDecimalText(raw);
      setFromProblem(null);
      setFromValue(parsed);
      applyRange(parsed, toValue, toProblem !== null);
    } catch (err) {
      const problem = err instanceof NumberAmbiguousError ? "numberAmbiguous" : "invalidNumber";
      setFromProblem(problem);
    }
  }

  function handleToChange(raw: string) {
    setToDraft(raw);
    try {
      const parsed = format.parseDecimalText(raw);
      setToProblem(null);
      setToValue(parsed);
      applyRange(fromValue, parsed, fromProblem !== null);
    } catch (err) {
      const problem = err instanceof NumberAmbiguousError ? "numberAmbiguous" : "invalidNumber";
      setToProblem(problem);
    }
  }

  const showFromProblem = fromProblem !== null && fromTouched;
  const showToProblem = toProblem !== null && toTouched;
  const problemText = (kind: "invalidNumber" | "numberAmbiguous") =>
    kind === "numberAmbiguous" ? t("common:fields.numberAmbiguous") : t("common:fields.invalidNumber");
  const errorMessage = inverted
    ? t("forms:records.filters.invalidNumberRange")
    : showFromProblem
      ? problemText(fromProblem)
      : showToProblem
        ? problemText(toProblem)
        : null;

  return (
    <RangeFilterGroup
      label={label}
      scopeHelp={scopeHelp}
      phone={phone}
      fromId={fromId}
      toId={toId}
      alertId={alertId}
      errorMessage={errorMessage}
      from={
        <Input
          id={fromId}
          type="text"
          inputMode="decimal"
          value={fromDraft ?? displayedFrom}
          disabled={format.isLoading}
          aria-invalid={inverted || showFromProblem || undefined}
          aria-describedby={errorMessage ? alertId : undefined}
          onBlur={() => {
            if (fromProblem !== null) setFromTouched(true);
            else setFromDraft(null);
          }}
          onChange={(event) => handleFromChange(event.target.value)}
        />
      }
      to={
        <Input
          id={toId}
          type="text"
          inputMode="decimal"
          value={toDraft ?? displayedTo}
          disabled={format.isLoading}
          aria-invalid={inverted || showToProblem || undefined}
          aria-describedby={errorMessage ? alertId : undefined}
          onBlur={() => {
            if (toProblem !== null) setToTouched(true);
            else setToDraft(null);
          }}
          onChange={(event) => handleToChange(event.target.value)}
        />
      }
    />
  );
}

function DateRangeFilter({
  column,
  label,
  scopeHelp,
  view,
  phone,
}: {
  readonly column: FormRecordColumnResponse;
  readonly label: string;
  readonly scopeHelp?: string;
  readonly view: FormRecordViewState;
  readonly phone: boolean;
}) {
  const { t } = useTranslation("forms");
  const fromId = useId();
  const toId = useId();
  const alertId = useId();

  const { existingGte, existingLte } = rangeBounds(view, column.fieldId);

  const [fromDate, setFromDate] = useState<string | null>(existingGte);
  const [toDate, setToDate] = useState<string | null>(existingLte);

  const inverted = fromDate !== null && toDate !== null && fromDate > toDate;

  function applyDates(nextFrom: string | null, nextTo: string | null) {
    if (nextFrom !== null && nextTo !== null && nextFrom > nextTo) return;
    view.setFieldConditions(column.fieldId, rangeConditions(column.fieldId, nextFrom, nextTo));
  }

  return (
    <RangeFilterGroup
      label={label}
      scopeHelp={scopeHelp}
      phone={phone}
      fromId={fromId}
      toId={toId}
      alertId={alertId}
      errorMessage={inverted ? t("forms:records.filters.invalidDateRange") : null}
      from={
        <DateField
          id={fromId}
          value={fromDate}
          aria-invalid={inverted || undefined}
          aria-describedby={inverted ? alertId : undefined}
          onChange={(next) => {
            setFromDate(next);
            applyDates(next, toDate);
          }}
        />
      }
      to={
        <DateField
          id={toId}
          value={toDate}
          aria-invalid={inverted || undefined}
          aria-describedby={inverted ? alertId : undefined}
          onChange={(next) => {
            setToDate(next);
            applyDates(fromDate, next);
          }}
        />
      }
    />
  );
}

/** Los límites «desde» (`gte`) y «hasta» (`lte`) que la vista ya tiene para una pregunta de rango. */
function rangeBounds(view: FormRecordViewState, fieldId: string) {
  const bound = (operator: "gte" | "lte") =>
    view.conditions.find((c) => c.fieldId === fieldId && c.operator === operator)?.values?.[0] ?? null;
  return { existingGte: bound("gte"), existingLte: bound("lte") };
}

/** Las condiciones de un rango, con solo los límites escritos. */
function rangeConditions(fieldId: string, from: string | null, to: string | null): FormRecordConditionInput[] {
  const conditions: FormRecordConditionInput[] = [];
  if (from !== null) conditions.push({ fieldId, operator: "gte", values: [from] });
  if (to !== null) conditions.push({ fieldId, operator: "lte", values: [to] });
  return conditions;
}

/**
 * Marco común de los rangos de número y de fecha: título, «Desde» y «Hasta» con sus controles, y el aviso.
 * «Desde» y «Hasta» se repiten en cada pregunta (en el teléfono van apiladas): el grupo lleva el nombre de la suya.
 */
function RangeFilterGroup({
  label,
  scopeHelp,
  phone,
  fromId,
  toId,
  alertId,
  errorMessage,
  from,
  to,
}: {
  readonly label: string;
  readonly scopeHelp?: string;
  readonly phone: boolean;
  readonly fromId: string;
  readonly toId: string;
  readonly alertId: string;
  readonly errorMessage: string | null;
  readonly from: ReactNode;
  readonly to: ReactNode;
}) {
  const { t } = useTranslation("forms");
  const titleId = useId();

  return (
    <div role="group" aria-labelledby={titleId} className={cn("flex flex-col", phone ? "gap-2 pt-5" : "gap-2")}>
      <div className={cn("flex items-center gap-1 text-[0.8125rem] font-semibold", phone ? "px-4 text-[var(--t3)]" : "text-[var(--t1)]")}>
        <span id={titleId}>{label}</span>
        {scopeHelp && !phone ? <InfoTip title={label} text={scopeHelp} /> : null}
      </div>
      <div className={cn("grid grid-cols-2", phone ? "gap-3 px-4" : "gap-2")}>
        <div className="flex flex-col gap-1">
          <label htmlFor={fromId} className="text-[0.8125rem] text-[var(--t2)]">
            {t("forms:records.filters.from")}
          </label>
          {from}
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={toId} className="text-[0.8125rem] text-[var(--t2)]">
            {t("forms:records.filters.to")}
          </label>
          {to}
        </div>
      </div>
      {errorMessage ? (
        <p id={alertId} role="alert" className={cn("text-[0.8125rem] text-[var(--peligro)]", phone && "px-4")}>
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}

function TextRecordFilter({
  column,
  label,
  scopeHelp,
  view,
  phone,
}: {
  readonly column: FormRecordColumnResponse;
  readonly label: string;
  readonly scopeHelp?: string;
  readonly view: FormRecordViewState;
  readonly phone: boolean;
}) {
  const { t } = useTranslation("forms");
  const inputId = useId();
  const email = column.type === "Email";
  const existing = view.conditions.find((condition) => condition.fieldId === column.fieldId
    && (condition.operator === "contains" || email && condition.operator === "equals"));
  const [operator, setOperator] = useState<"contains" | "equals">(existing?.operator === "equals" ? "equals" : "contains");
  const [text, setText] = useState(existing?.values?.[0] ?? "");
  const labelOf = (mode: "contains" | "equals") => t(`forms:rules.operators.${mode}`);

  function apply(next: string, mode: "contains" | "equals") {
    const trimmed = next.trim();
    const value = email ? trimmed.toLowerCase().normalize("NFC") : trimmed;
    view.setFieldConditions(column.fieldId, value ? [{ fieldId: column.fieldId, operator: mode, values: [value] }] : []);
  }

  return (
    <div className={cn("flex flex-col", phone ? "gap-2 px-4 pt-5" : "gap-2")}>
      <div className={cn("flex items-center gap-1 text-[0.8125rem] font-semibold", phone ? "text-[var(--t3)]" : "text-[var(--t1)]")}>
        <span>{label}</span>
        {scopeHelp && !phone ? <InfoTip title={label} text={scopeHelp} /> : null}
      </div>
      {email ? <FormField label={t("forms:formEditor.logic.condition")}>
        <Picker value={operator} options={[
          { value: "contains", label: labelOf("contains") }, { value: "equals", label: labelOf("equals") },
        ]} onChange={(choice) => {
          const next = choice === "equals" ? "equals" : "contains";
          setOperator(next);
          apply(text, next);
        }} />
      </FormField> : null}
      <div className="flex flex-col gap-1">
        <label htmlFor={inputId} className="text-[0.8125rem] text-[var(--t2)]">
          {email ? t("forms:formEditor.logic.value") : t("forms:records.filters.contains")}
        </label>
        <Input
          id={inputId}
          type="text"
          value={text}
          maxLength={maxContainsLength}
          placeholder={email ? undefined : t("forms:records.filters.containsPlaceholder")}
          onChange={(event) => {
            const next = event.target.value.slice(0, maxContainsLength);
            setText(next);
            apply(next, operator);
          }}
        />
      </div>
    </div>
  );
}
