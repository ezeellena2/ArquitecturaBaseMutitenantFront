// Presupuestos de clasificación de Plataforma, con la misma revisión y versión que los demás topes de Soporte.
import { Tag } from "lucide-react";
import { useId, useState } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { MoneyField } from "@/shared/ui/fields/MoneyField";
import { FormField } from "@/shared/ui/FormField";
import { Section } from "@/shared/ui/Section";
import type { HelpdeskSettingsResponse, UpdateHelpdeskSettingsHttpRequest } from "../api/types";

const exclusiveMaximum = 1_000_000_000_000;
const periods = ["dailyClassificationBudget", "monthlyClassificationBudget"] as const;
type Period = typeof periods[number];
type Budgets = Partial<Pick<UpdateHelpdeskSettingsHttpRequest, Period>>;
export type Draft = { [Key in keyof ReturnType<typeof editableLimits>]: number | null } & Budgets;

// Lista explícita de controles. La moneda y la versión son datos de lectura.
function editableLimits(data: HelpdeskSettingsResponse) {
  const { requestsPerHour, dailyIncidentLimit, maxCaptures, maxCaptureMegabytes,
    closedRetentionDays, inactiveRetentionDays, confirmationDays, videoMaxBytes, videoMaxDurationSeconds, videoGrantsPerHour } = data;
  return { requestsPerHour, dailyIncidentLimit, maxCaptures, maxCaptureMegabytes,
    closedRetentionDays, inactiveRetentionDays, confirmationDays, videoMaxBytes, videoMaxDurationSeconds, videoGrantsPerHour };
}

/** El servidor anterior no entrega moneda. La ausencia de un importe en el PUT conserva su valor. */
export function toDraft(data: HelpdeskSettingsResponse): Draft {
  const limits = editableLimits(data);
  const { classificationCurrency, dailyClassificationBudget, monthlyClassificationBudget } = data;
  return classificationCurrency
    ? { ...limits, dailyClassificationBudget: dailyClassificationBudget ?? null, monthlyClassificationBudget: monthlyClassificationBudget ?? null }
    : limits;
}

export function useClassificationBudget(form: UseFormReturn<Draft>, base: HelpdeskSettingsResponse, revision: number, disabled: boolean) {
  const { t } = useTranslation(["platformHelpdesk", "common"]);
  const format = useFormat();
  const amounts = useWatch({ control: form.control, name: periods });
  const [invalid, setInvalid] = useState<Partial<Record<Period, boolean>>>({});
  const [problem, setProblem] = useState<{ key: Period; message: string }>();
  const currency = base.classificationCurrency;
  const currencyId = useId();
  const dirty = periods.some((key, i) => base[key]?.amount !== amounts[i]?.amount || invalid[key]);
  const missing = amounts.some(value => value == null);
  const zero = amounts.some(value => value?.amount === 0);
  function validate(values: Draft) {
    if (!currency || !dirty) return true;
    for (const key of periods) {
      const value = values[key];
      const field = document.getElementById("support-" + key);
      let message: string | undefined;
      if (invalid[key]) {
        // MoneyField distingue un importe ambiguo de uno ilegible, incluso al revisar sin salir del campo.
        const detail = field instanceof HTMLInputElement ? field.validationMessage : "";
        message = detail || t("common:fields.invalidMoney");
      } else if (value == null) message = t("classification.missing");
      else if (value.amount < 0) message = t("classification.invalid");
      else if (value.amount >= exclusiveMaximum) message = t("classification.tooLarge", { max: format.formatInteger(exclusiveMaximum) });
      if (message) {
        setProblem({ key, message });
        field?.focus();
        return false;
      }
    }
    return true;
  }
  const status = dirty ? "dirty" : missing ? "unset" : zero ? "zero" : "set";
  const section = currency && <Section title={t("classification.title")} help={t("classification.help")}
    headingIcon={<Tag className="size-4" />} meta={<span className="rounded-full bg-[var(--s2)] px-2 py-1 text-xs">{t(`classification.${status}`)}</span>}>
    <div className="@container px-4 py-3">
      <div className="grid items-center gap-3 @2xl:grid-cols-[1fr_20rem]">
        <div><p className="text-sm font-semibold">{t("classification.owner")}</p>
          <p className="mt-1 text-xs text-[var(--t2)]">{t("classification.source")}</p></div>
        <div className="grid gap-3 @min-[18.75rem]:grid-cols-2">
          <span id={currencyId} className="sr-only">{currency}</span>
          {periods.map((key, i) => <FormField key={key} htmlFor={"support-" + key} label={t(`classification.${key}`)}
            describedBy={problem?.key === key ? undefined : currencyId} error={problem?.key === key ? problem.message : undefined}>
            <MoneyField key={revision} fixedCurrency currencyCode={currency} placeholder={t("classification.unset")}
              value={amounts[i] ?? null} disabled={disabled}
              onValidityChange={valid => setInvalid(current => ({ ...current, [key]: !valid }))}
              onChange={value => {
                setProblem(undefined);
                form.setValue(key, value, { shouldDirty: true });
              }} />
          </FormField>)}
        </div>
      </div>
      <p className="mt-3 rounded-lg bg-[var(--s2)] px-3 py-2 text-[0.8125rem] text-[var(--t2)]" role="status">
        {t(dirty && missing && !problem ? "classification.missing" : missing || zero ? "classification.off" : "classification.hint")}
      </p>
    </div>
  </Section>;
  // El servidor conserva los importes omitidos. Solo enviar lo que se mostró en la revisión.
  function toUpdate(draft: Draft) {
    const values = { ...draft };
    for (const key of periods) {
      if (!currency || values[key] == null || base[key]?.amount === values[key].amount) delete values[key];
    }
    return values;
  }
  const summary = (draft: Draft) => periods.flatMap(key => {
    const before = base[key];
    const after = draft[key];
    if (after == null) return [];
    return [{ key, label: t(`classification.review.${key}`), value: t("classification.change", {
      before: before ? format.formatMoney(before) : t("classification.unset"), after: format.formatMoney(after),
    }) }];
  });
  return { section, validate, dirty: !!currency && dirty, summary, toUpdate, reset: () => { setInvalid({}); setProblem(undefined); } };
}
