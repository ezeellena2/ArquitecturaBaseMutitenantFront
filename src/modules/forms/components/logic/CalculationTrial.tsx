import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { AlertTriangleIcon, InfoIcon } from "@/shared/ui/icons";
import { noticeSurface, noticeTones } from "@/shared/ui/noticeTones";
import type { FormCalculation, FormFormulaToken } from "../../api/types";
import type { FormQuestionDraft } from "../../lib/formDraft";
import { formLimits } from "../../lib/formLimits";
import { tryFormula } from "../../lib/formula";
import { LogicNumberInput } from "./LogicNumberInput";
import { useCatalogDatumLabel } from "./useCatalogDatumLabel";

type DatumToken = Extract<FormFormulaToken, { kind: "question" | "catalogField" | "rowSum" }>;

const datumKey = (token: DatumToken) => `${token.kind}:${token.fieldId}:${token.kind === "catalogField" ? token.catalogFieldId : ""}`;

const warning = { tone: "warning", icon: AlertTriangleIcon } as const;

/**
 * «Probar cálculo»: un valor de ejemplo por cada dato de la fórmula y el resultado, con la misma cuenta que la vista previa
 * de la carga. No se guarda. La suma de un bloque se prueba con su total.
 */
export function CalculationTrial({ calculation, ready, label, catalogSource }: {
  calculation: FormCalculation;
  /** La fórmula está completa y todos sus datos existen. */
  ready: boolean;
  label: (token: DatumToken) => string;
  catalogSource: (fieldId: string) => FormQuestionDraft | undefined;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const [values, setValues] = useState<Readonly<Record<string, string | null>>>({});
  const data = new Map<string, DatumToken>();
  for (const token of calculation.tokens) {
    if (token.kind === "question" || token.kind === "catalogField" || token.kind === "rowSum") data.set(datumKey(token), token);
  }
  const read = (key: string) => values[key] ?? null;
  const result = ready ? tryFormula(calculation, {
    question: (fieldId) => read(`question:${fieldId}:`),
    catalogField: (fieldId, catalogFieldId) => read(`catalogField:${fieldId}:${catalogFieldId}`),
    rowSum: (fieldId) => [read(`rowSum:${fieldId}:`)],
  }) : null;
  const decimals = format.formatInteger(calculation.decimals);
  const notice = !result ? null
    : result.value === null
      ? result.reason === "zeroDivisor" ? { ...warning, text: t("formEditor.calculation.trial.zeroDivisor") }
        : result.reason === "outOfRange" ? { ...warning, text: t("formEditor.calculation.trial.outOfRange") }
          : { ...warning, text: t("formEditor.calculation.trial.missing") }
      : result.rounded ? { tone: "info" as const, icon: InfoIcon, text: t("formEditor.calculation.trial.rounded", { count: calculation.decimals, n: decimals }) } : null;

  return <fieldset className="min-w-0 rounded-[0.5rem] border border-[var(--borde)] p-3">
    <legend className="px-1 text-[0.8125rem] font-semibold">{t("formEditor.calculation.trial.title")}</legend>
    {!ready ? <p className="text-[0.8125rem] text-[var(--t2)]">{t("formEditor.calculation.trial.incomplete")}</p> : <div className="flex flex-col gap-3">
      {/* Rótulo, caja y error en renglones comunes: un rótulo largo o un error no desalinean las cajas. */}
      {data.size ? <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 @xs:grid-cols-2 [&_label]:self-end [&>div]:row-span-3 [&>div]:grid [&>div]:grid-rows-subgrid">
        {[...data].map(([key, token]) => {
          const field = { value: read(key), onChange: (value: string | null) => setValues((current) => ({ ...current, [key]: value })) };
          return token.kind === "catalogField"
            ? <CatalogDatumInput key={key} source={catalogSource(token.fieldId)} fieldId={token.catalogFieldId} {...field} />
            : <LogicNumberInput key={key} label={label(token)} decimals={formLimits.maxDecimals} {...field} />;
        })}
      </div> : null}
      <div role="status" className="flex flex-col gap-2">
        <p className="flex flex-col rounded-[0.5rem] bg-[var(--s2)] px-3 py-2">
          <span className="text-xs text-[var(--t2)]">{t("formEditor.calculation.trial.result")}</span>
          <strong className="text-base wrap-anywhere tabular-nums">{!result || result.value === null ? t("formEditor.calculation.trial.none")
            : calculation.currency ? format.formatMoneyDecimalText(result.value, calculation.currency, calculation.decimals)
              : format.formatDecimalText(result.value)}</strong>
        </p>
        {notice ? <p className={cn(noticeSurface, "flex items-start gap-2 rounded-[0.5rem] px-3 py-2 text-[0.8125rem]", noticeTones[notice.tone].edge)}>
          <notice.icon className={cn("mt-0.5 size-4 shrink-0", noticeTones[notice.tone].icon)} />{notice.text}
        </p> : null}
      </div>
    </div>}
  </fieldset>;
}

function CatalogDatumInput({ source, fieldId, value, onChange }: {
  source: FormQuestionDraft | undefined; fieldId: string; value: string | null; onChange: (value: string | null) => void;
}) {
  return <LogicNumberInput label={useCatalogDatumLabel(source, fieldId)} decimals={formLimits.maxDecimals} value={value} onChange={onChange} />;
}
