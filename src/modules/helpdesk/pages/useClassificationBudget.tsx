// Presupuestos de clasificación de Plataforma, con la misma revisión y versión que los demás topes de Soporte.
import { Tag } from "lucide-react";
import { useState } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { MoneyValue } from "@/shared/format/formatters";
import { useFormat } from "@/shared/format/useFormat";
import { MoneyField } from "@/shared/ui/fields/MoneyField";
import { FormField } from "@/shared/ui/FormField";
import { Section } from "@/shared/ui/Section";
import type { HelpdeskSettingsResponse } from "../api/types";

const exclusiveMaximum = 1_000_000_000_000;
const periods = ["dailyClassificationBudget", "monthlyClassificationBudget"] as const;
type Period = typeof periods[number];
type Budgets = Partial<Record<Period, MoneyValue | null>>;
type Settings = HelpdeskSettingsResponse & Budgets & { classificationCurrency?: string | null };
export type Draft = { [Key in keyof ReturnType<typeof editableLimits>]: number | null } & Budgets;

// Solo se revisan los siete controles de esta pantalla. Los límites de video quedan en el servidor.
function editableLimits(data: HelpdeskSettingsResponse) {
  const { requestsPerHour, dailyIncidentLimit, maxCaptures, maxCaptureMegabytes,
    closedRetentionDays, inactiveRetentionDays, confirmationDays } = data;
  return { requestsPerHour, dailyIncidentLimit, maxCaptures, maxCaptureMegabytes,
    closedRetentionDays, inactiveRetentionDays, confirmationDays };
}

/** El servidor anterior no entrega moneda. La ausencia de un importe en el PUT conserva su valor. */
export function toDraft(data: Settings): Draft {
  const limits = editableLimits(data);
  const { classificationCurrency, dailyClassificationBudget, monthlyClassificationBudget } = data;
  return classificationCurrency
    ? { ...limits, dailyClassificationBudget: dailyClassificationBudget ?? null, monthlyClassificationBudget: monthlyClassificationBudget ?? null }
    : limits;
}

export function useClassificationBudget(form: UseFormReturn<Draft>, base: Settings, revision: number, disabled: boolean) {
  const { t } = useTranslation("platformHelpdesk");
  const format = useFormat();
  const amounts = useWatch({ control: form.control, name: periods });
  const [invalid, setInvalid] = useState<Partial<Record<Period, boolean>>>({});
  const currency = base.classificationCurrency;
  const dirty = periods.some((key, i) => base[key]?.amount !== amounts[i]?.amount || invalid[key]);
  const missing = amounts.some(value => value == null);
  const zero = amounts.some(value => value?.amount === 0);
  function error(value: MoneyValue | null | undefined) {
    if (value == null) return undefined;
    if (value.amount < 0) return t("classification.invalid");
    if (value.amount >= exclusiveMaximum) return t("classification.tooLarge", { max: format.formatInteger(exclusiveMaximum) });
    return undefined;
  }
  const blocked = !!currency && dirty && (missing || amounts.some(error) || periods.some(key => invalid[key]));
  const status = dirty ? "dirty" : missing ? "unset" : zero ? "zero" : "set";
  const section = currency && <Section title={t("classification.title")} help={t("classification.help")}
    headingIcon={<Tag className="size-4" />} meta={<span className="rounded-full bg-[var(--s2)] px-2 py-1 text-xs">{t(`classification.${status}`)}</span>}>
    <div className="@container px-4 py-3">
      <div className="grid items-center gap-3 @2xl:grid-cols-[1fr_20rem]">
        <div><p className="text-sm font-semibold">{t("classification.owner")}</p>
          <p className="mt-1 text-xs text-[var(--t2)]">{t("classification.source")}</p></div>
        <div className="grid gap-3 @min-[300px]:grid-cols-2">
          {periods.map((key, i) => <FormField key={key} label={t(`classification.${key}`)}
            error={error(amounts[i])}>
            <MoneyField key={revision} fixedCurrency currencyCode={currency} placeholder={t("classification.unset")}
              value={amounts[i] ?? null} disabled={disabled}
              onValidityChange={valid => setInvalid(current => ({ ...current, [key]: !valid }))}
              onChange={value => form.setValue(key, value, { shouldDirty: true })} />
          </FormField>)}
        </div>
      </div>
      <p className="mt-3 rounded-lg bg-[var(--s2)] px-3 py-2 text-[0.8125rem] text-[var(--t2)]" role="status">
        {t(blocked && missing ? "classification.missing" : missing || zero ? "classification.off" : "classification.hint")}
      </p>
    </div>
  </Section>;
  const summary = (draft: Draft) => periods.flatMap(key => {
    const before = base[key];
    const after = draft[key];
    if (!currency || after == null || before?.amount === after.amount) return [];
    return [{ key, label: t(`classification.review.${key}`), value: t("classification.change", {
      before: before ? format.formatMoney(before) : t("classification.unset"), after: format.formatMoney(after),
    }) }];
  });
  return { section, blocked, dirty: !!currency && dirty, summary, reset: () => setInvalid({}) };
}
