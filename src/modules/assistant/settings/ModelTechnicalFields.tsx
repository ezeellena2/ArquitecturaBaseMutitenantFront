import { Controller, useWatch, type FieldPath, type UseFormReturn } from "react-hook-form";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Banner } from "@/shared/ui/Banner";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { FormField } from "@/shared/ui/FormField";
import { MoneyField } from "@/shared/ui/fields/MoneyField";
import { NumberField } from "@/shared/ui/fields/NumberField";
import type { ModelFormOutput, ModelFormValues } from "./modelForm";

type ModelForm = UseFormReturn<ModelFormValues, unknown, ModelFormOutput>;
interface ModelLimitProps {
  form: ModelForm; currency: string; changed: () => void;
  validity: (name: FieldPath<ModelFormValues>, valid: boolean) => void;
}
const capabilities = ["supportsText", "supportsTools", "supportsImages", "supportsPdf", "supportsAdaptiveThinking"] as const;
const efforts = ["low", "medium", "high"] as const;
const cachePrices = ["cacheReadPricePerMillion", "cacheWrite5MinutesPricePerMillion", "cacheWrite1HourPricePerMillion"] as const;
const longContextPrices = ["inputPricePerMillion", "outputPricePerMillion", ...cachePrices] as const;
const checksClass = "grid gap-2 md:grid-cols-2 md:gap-x-4 [&>div]:bg-[var(--s2)]";
const fieldsClass = "grid gap-3.5 md:grid-cols-2 md:gap-x-5";

/// F064 (V2G-Capacidades y su M-): qué sabe hacer el modelo, con qué esfuerzos, y lo que eso le impide.
export function ModelCapabilityFields({ form, changed }: Pick<ModelLimitProps, "form" | "changed">) {
  const { t } = useTranslation(["assistant", "enums"]);
  const effortsErrorId = useId();
  const errors = form.formState.errors.technical;
  const [tools, pdf] = useWatch({ control: form.control, name: ["technical.supportsTools", "technical.supportsPdf"] });
  return <div className="flex flex-col gap-4">
    <fieldset className="min-w-0"><legend className="mb-2 font-semibold">{t("assistant:settings.technical.capabilities")}</legend>
      <div className={checksClass}>
        {capabilities.map((name) => <Controller key={name} control={form.control} name={`technical.${name}`} render={({ field }) =>
          <CheckboxField label={t(`assistant:settings.technical.${name}`)} checked={field.value}
            onCheckedChange={(value) => { changed(); field.onChange(value); }} error={errors?.[name]?.message} />} />)}
      </div>
    </fieldset>
    {/* `data-invalid`: el error es del grupo, así que el foco va a su primera casilla. */}
    <Controller control={form.control} name="technical.efforts" render={({ field }) =>
      <fieldset className="min-w-0" data-invalid={errors?.efforts ? true : undefined} aria-describedby={errors?.efforts?.message ? effortsErrorId : undefined}>
        <legend className="mb-2 font-semibold">{t("assistant:settings.technical.efforts")}</legend>
        <div className={checksClass}>
          {efforts.map((effort) => <CheckboxField key={effort} label={t(`enums:AssistantEffort.${effort}`)} checked={field.value.includes(effort)}
            onCheckedChange={(checked) => {
              changed();
              // Mantiene un orden estable para que marcar y desmarcar sea volver a la lectura original.
              field.onChange(efforts.filter((item) => item === effort ? checked : field.value.includes(item)));
            }} />)}
        </div>
        {errors?.efforts?.message ? <p id={effortsErrorId} role="alert" className="mt-1.5 text-[0.8125rem] text-[var(--peligro)]">{errors.efforts.message}</p> : null}
      </fieldset>} />
    {tools ? null : <Banner>{t("assistant:settings.technical.noTools")}</Banner>}
    {pdf ? null : <Banner>{t("assistant:settings.technical.noPdf")}</Banner>}
  </div>;
}

/// F065 (V2G-Tokens y su M-): tokens, caché y, si el modelo lo cobra aparte, el tramo de contexto largo. La casilla esconde
/// sus campos sin desmontarlos: lo escrito, aunque esté a medias, vuelve al prenderla otra vez.
export function ModelLimitFields({ form, currency, changed, validity }: ModelLimitProps) {
  const { t } = useTranslation("assistant");
  const errors = form.formState.errors.technical;
  const longContext = useWatch({ control: form.control, name: "technical.longContext.enabled" });
  const tokens = (name: "technical.maxInputTokens" | "technical.maxOutputTokens" | "technical.longContext.inputTokensThreshold", label: string, error?: string) =>
    <Controller key={name} control={form.control} name={name} render={({ field }) => <FormField label={label} required error={error}>
      <NumberField value={field.value} onValidityChange={(valid) => validity(name, valid)} onChange={(value) => { changed(); field.onChange(value); }} />
    </FormField>} />;
  const price = (name: `technical.${typeof cachePrices[number]}` | `technical.longContext.${typeof longContextPrices[number]}`, label: string, error?: string) =>
    <Controller key={name} control={form.control} name={name} render={({ field }) => <FormField label={label} required error={error}>
      <MoneyField fixedCurrency precision="technical-tariff" currencyCode={currency} value={field.value} onValidityChange={(valid) => validity(name, valid)}
        onChange={(value) => { changed(); field.onChange(value); }} />
    </FormField>} />;
  return <div className="flex flex-col gap-4">
    <div className={fieldsClass}>
      {tokens("technical.maxInputTokens", t("settings.technical.maxInputTokens"), errors?.maxInputTokens?.message)}
      {tokens("technical.maxOutputTokens", t("settings.technical.maxOutputTokens"), errors?.maxOutputTokens?.message)}
    </div>
    <fieldset className="min-w-0"><legend className="mb-3 font-semibold">{t("settings.technical.cache")}</legend>
      <div className={fieldsClass}>{cachePrices.map((name) => price(`technical.${name}`, t(`settings.technical.${name}`), errors?.[name]?.message))}</div>
    </fieldset>
    <Controller control={form.control} name="technical.longContext.enabled" render={({ field }) => <div className="[&>div]:bg-[var(--s2)]">
      <CheckboxField label={t("settings.technical.longContext")} checked={field.value} onCheckedChange={(value) => { changed(); field.onChange(value); }} />
    </div>} />
    <fieldset hidden={!longContext} aria-label={t("settings.technical.longContext")} className={`min-w-0 ${fieldsClass}`}>
      {tokens("technical.longContext.inputTokensThreshold", t("settings.technical.inputTokensThreshold"), errors?.longContext?.inputTokensThreshold?.message)}
      {longContextPrices.map((name) => price(`technical.longContext.${name}`, t(`settings.technical.${name}`), errors?.longContext?.[name]?.message))}
    </fieldset>
  </div>;
}
