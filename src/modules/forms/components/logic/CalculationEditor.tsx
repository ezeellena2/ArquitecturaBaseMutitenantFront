import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { currencyLabel, enabledOptions } from "@/shared/referenceData/referenceData";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/lib/utils";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { FormField } from "@/shared/ui/FormField";
import { IconButton } from "@/shared/ui/IconButton";
import { CloseIcon } from "@/shared/ui/icons";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { catalogQueryKey, fetchCatalog } from "../../api/catalogs";
import type { FormCalculation, FormFormulaToken } from "../../api/types";
import { editorItemKey, parseDecimalPlaces, type FormEditorItem, type FormQuestionDraft } from "../../lib/formDraft";
import { questionReferenceId } from "../../lib/formDraftLogic";
import { formLimits } from "../../lib/formLimits";
import { brokenFormulaTokens, compileFormula, formulaSources, operatorSymbols, type FormulaOperator } from "../../lib/formula";
import { indexAfterBlock, rowsBlock } from "../../lib/rows";
import { LogicNumberInput } from "./LogicNumberInput";

type Datum = "number" | "question" | "catalogField" | "rowSum";
const operators = ["+", "-", "*", "/"] as const;
const emptyCalculation: FormCalculation = { tokens: [], decimals: 0 };

interface Props {
  readonly question: FormQuestionDraft;
  readonly items: readonly FormEditorItem[];
  readonly inRows: boolean;
  readonly editable: boolean;
  readonly error?: string;
  readonly onChange: (calculation: FormCalculation, wantsCurrency?: boolean, decimalsInput?: string | null) => void;
}

export function CalculationEditor({ question, items, inRows, editable, error, onChange }: Props) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const [datum, setDatum] = useState<Datum | null>(null);
  const [number, setNumber] = useState<string | null>(null);
  const [catalogQuestion, setCatalogQuestion] = useState<string | null>(null);
  const calculation = question.calculation ?? emptyCalculation;
  const wantsCurrency = question.calculationAmount ?? Boolean(calculation.currency);
  // Mientras la hoja móvil está abierta, el borrador todavía tiene la posición y el bloque originales.
  const changingBlock = inRows !== Boolean(question.rowsOf);
  const block = changingBlock ? rowsBlock(items) : undefined;
  const rowsOf = inRows ? (block ? questionReferenceId(block) : question.rowsOf) : undefined;
  const sourceItems = block
    ? items.slice(0, indexAfterBlock(items, block)).filter((item) => editorItemKey(item) !== question.localKey)
    : items;
  const sources = formulaSources(inRows && !rowsOf ? [] : sourceItems, { ...question, rowsOf });
  const syntax = compileFormula(calculation.tokens);
  const broken = brokenFormulaTokens(calculation.tokens, sources);
  const questionLabel = (source: FormQuestionDraft | undefined) =>
    source?.label.trim() || t(source ? "formEditor.questions.untitled" : "formEditor.calculation.missingDatum");
  const catalogSource = sources.catalogs.find((source) => questionReferenceId(source) === catalogQuestion);
  const catalogId = catalogSource?.catalogId ?? "";
  const catalog = useQuery({
    queryKey: catalogQueryKey(catalogId),
    queryFn: ({ signal }) => fetchCatalog(catalogId, signal),
    enabled: Boolean(catalogId),
    meta: { silent: true },
  });

  const stopAdding = () => { setDatum(null); setNumber(null); setCatalogQuestion(null); };
  const append = (token: FormFormulaToken) => {
    onChange({ ...calculation, tokens: [...calculation.tokens, token] });
    stopAdding();
  };
  const makeOptions = (questions: readonly FormQuestionDraft[]) =>
    questions.map((source) => ({ value: questionReferenceId(source), label: questionLabel(source) }));
  const sumLabel = (source: FormQuestionDraft | undefined) => !source ? questionLabel(undefined)
    : t("formEditor.calculation.sumOf", {
      block: questionLabel(sources.blocks.find((block) => questionReferenceId(block) === source.rowsOf)),
      question: questionLabel(source),
    });
  const canAddDatum = syntax.state === "operand";
  const scale = question.calculationDecimalsInput ?? String(calculation.decimals);
  const invalidScale = parseDecimalPlaces(scale) === null;
  const currency = calculation.currency;
  const currencies = enabledOptions(format.referenceData?.currencies ?? []).filter((option) => option.minorUnits != null);
  const problem = syntax.state === "operand" && syntax.operator
    ? t("formEditor.calculation.afterOperator", { op: operatorSymbols[syntax.operator] })
    : syntax.state === "close" ? t("formEditor.calculation.closeParenthesis")
      : syntax.state === "invalid" ? t("formEditor.calculation.invalidFormula") : undefined;

  function tokenLabel(token: FormFormulaToken) {
    switch (token.kind) {
      case "open": return "(";
      case "close": return ")";
      case "op": return operatorSymbols[token.op];
      case "number": return format.formatDecimalText(token.value);
      case "question": return questionLabel(sources.questions.find((source) => questionReferenceId(source) === token.fieldId));
      case "rowSum": return sumLabel(sources.rowSums.find((source) => questionReferenceId(source) === token.fieldId));
      default: return null;
    }
  }

  return <div className="flex min-w-0 flex-col gap-3">
    <fieldset className="min-w-0 rounded-[0.5rem] border border-[var(--borde)] p-3">
      <legend className="px-1 text-[0.8125rem] font-semibold">{t("formEditor.calculation.formula")}</legend>
      {calculation.tokens.length ? <ol className="flex flex-wrap items-center gap-2">
        {calculation.tokens.map((token, index) => {
          const label = tokenLabel(token);
          return <li key={index} className={cn("flex min-h-8 max-w-full items-center gap-1 rounded-[0.375rem] border pl-2 text-[0.8125rem]",
            broken.has(index) ? "border-[var(--peligro-tx)] bg-[var(--peligro-t)] text-[var(--peligro-tx)]" : "border-[var(--borde)] bg-[var(--s2)]")}>
            <span className="min-w-0 wrap-break-word">{token.kind === "catalogField"
              ? <CatalogTokenLabel source={sources.catalogs.find((source) => questionReferenceId(source) === token.fieldId)} fieldId={token.catalogFieldId} />
              : label}</span>
            {editable ? <IconButton label={t("formEditor.calculation.removeDatum", { n: format.formatInteger(index + 1) })}
              onClick={() => onChange({ ...calculation, tokens: calculation.tokens.filter((_, i) => i !== index) })}>
              <CloseIcon aria-hidden="true" />
            </IconButton> : null}
          </li>;
        })}
      </ol> : null}
      {problem || error ? <p role="alert" className="mt-2 text-[0.8125rem] text-[var(--peligro-tx)]">{error ?? problem}</p> : null}
      {editable ? <div className="mt-2 flex flex-wrap items-center gap-2">
        <Picker label={t("formEditor.calculation.addDatum")} placeholder={t("formEditor.calculation.addDatum")} value={inRows && datum === "rowSum" ? null : datum}
          className="w-auto" disabled={!canAddDatum}
          options={[
            { value: "number", label: t("formEditor.calculation.number") },
            { value: "question", label: t("formEditor.logic.question"), disabledReason: sources.questions.length ? undefined : t("formEditor.logic.noSources") },
            { value: "catalogField", label: t("formEditor.calculation.catalogField"), disabledReason: sources.catalogs.length ? undefined : t("formEditor.logic.noSources") },
            ...(!inRows ? [{ value: "rowSum", label: t("formEditor.calculation.rowSum"), disabledReason: sources.rowSums.length ? undefined : t("formEditor.calculation.noRows") }] : []),
          ]}
          onChange={(next) => { stopAdding(); setDatum(next as Datum); }} />
        {operators.map((operator: FormulaOperator) => <Button key={operator} type="button" variant="outline" size="sm"
          aria-label={t(`formEditor.calculation.operation.${operator}`)} disabled={canAddDatum || syntax.state === "invalid"}
          onClick={() => append({ kind: "op", op: operator })}>{operatorSymbols[operator]}</Button>)}
        <Button type="button" variant="outline" size="sm" aria-label={t("formEditor.calculation.open")} disabled={!canAddDatum}
          onClick={() => append({ kind: "open" })}>{"("}</Button>
        <Button type="button" variant="outline" size="sm" aria-label={t("formEditor.calculation.close")} disabled={syntax.state !== "close"}
          onClick={() => append({ kind: "close" })}>{")"}</Button>
      </div> : null}
      {datum && canAddDatum ? <div className="mt-2 flex flex-wrap items-end gap-2">
        {datum === "number" ? <>
          <LogicNumberInput label={t("formEditor.calculation.number")} value={number} decimals={formLimits.maxDecimals} onChange={setNumber} />
          <Button type="button" variant="outline" size="sm" disabled={number === null}
            onClick={() => { if (number !== null) append({ kind: "number", value: number }); }}>{t("formEditor.calculation.insert")}</Button>
        </> : null}
        {datum === "question" ? <FormField label={t("formEditor.logic.question")}>
          <Picker value={null} options={makeOptions(sources.questions)} onChange={(fieldId) => append({ kind: "question", fieldId })} />
        </FormField> : null}
        {datum === "rowSum" && !inRows ? <FormField label={t("formEditor.calculation.rowSum")}>
          <Picker value={null} options={sources.rowSums.map((source) => ({ value: questionReferenceId(source), label: sumLabel(source) }))}
            onChange={(fieldId) => append({ kind: "rowSum", fieldId })} />
        </FormField> : null}
        {datum === "catalogField" ? <>
          <FormField label={t("formEditor.logic.question")}><Picker value={catalogQuestion} options={makeOptions(sources.catalogs)} onChange={setCatalogQuestion} /></FormField>
          {catalogQuestion ? <FormField label={t("formEditor.calculation.catalogField")}>
            <Picker value={null} disabled={!catalog.data} options={(catalog.data?.fields ?? [])
              .filter((field) => field.isActive && (field.type === "WholeNumber" || field.type === "DecimalNumber"))
              .map((field) => ({ value: field.id, label: field.name }))}
              onChange={(catalogFieldId) => append({ kind: "catalogField", fieldId: catalogQuestion, catalogFieldId })} />
          </FormField> : null}
        </> : null}
      </div> : null}
    </fieldset>
    <CheckboxField label={t("formEditor.calculation.isMoney")} checked={wantsCurrency} disabled={!editable}
      onCheckedChange={(checked) => {
        onChange(checked ? calculation : { ...calculation, currency: undefined, decimals: Math.min(calculation.decimals, formLimits.maxDecimals) }, checked, null);
      }} />
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {wantsCurrency ? <FormField label={t("formEditor.calculation.currency")} required={editable}>
        <Picker value={currency ?? null} placeholder={t("formEditor.calculation.chooseCurrency")} disabled={!editable || format.isLoading}
          options={currencies.map((option) => ({ value: option.code, label: currencyLabel(option) }))} onChange={(code) => {
          const minorUnits = currencies.find((option) => option.code === code)?.minorUnits;
          if (minorUnits != null) onChange({ ...calculation, currency: code, decimals: minorUnits }, true);
        }} />
      </FormField> : null}
      {editable && !wantsCurrency ? <FormField label={t("formEditor.questions.fields.decimals")}
        error={invalidScale ? t("formEditor.errors.decimalsRange", { max: format.formatInteger(formLimits.maxDecimals) }) : undefined}>
        <Input inputMode="numeric" value={scale} onChange={(event) => {
          const next = event.target.value;
          const decimals = parseDecimalPlaces(next);
          onChange(decimals === null ? calculation : { ...calculation, decimals }, undefined, next);
        }} />
      </FormField> : <ReadOnlyField label={t("formEditor.questions.fields.decimals")}>
        {format.formatInteger(calculation.decimals)}
      </ReadOnlyField>}
    </div>
  </div>;
}

function CatalogTokenLabel({ source, fieldId }: { source: FormQuestionDraft | undefined; fieldId: string }) {
  const { t } = useTranslation("forms");
  const catalogId = source?.catalogId ?? "";
  const detail = useQuery({
    queryKey: catalogQueryKey(catalogId),
    queryFn: ({ signal }) => fetchCatalog(catalogId, signal),
    enabled: Boolean(catalogId),
    meta: { silent: true },
  });
  const field = detail.data?.fields?.find((candidate) => candidate.id === fieldId);
  return source ? `${source.label} · ${field?.name ?? t("formEditor.calculation.missingDatum")}` : t("formEditor.calculation.missingDatum");
}
