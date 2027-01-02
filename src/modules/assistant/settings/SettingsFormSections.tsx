import { Boxes, ChevronRight, Coins, Gauge, KeyRound, Layers, ListChecks, LockKeyhole, MessageCircle, UserRound } from "lucide-react";
import { useId, type ComponentType, type ReactNode } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { Trans, useTranslation } from "react-i18next";
import type { AssistantModelPriceResponse, OrganizationAssistantSettingsResponse } from "@/modules/assistant/api/types";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { RemoteOptions } from "@/shared/hooks/useResourceOptions";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { MoneyField } from "@/shared/ui/fields/MoneyField";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { MoneyText } from "@/shared/ui/format/MoneyText";
import { NumberText } from "@/shared/ui/format/NumberText";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Picker, type PickerOption } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Switch } from "@/shared/ui/switch";
import { ModelSelect } from "./ModelSelect";
import { turnPlaceConstraints, turnPlaceFields, whatsappLimitConstraints, whatsappLimitFields, type SettingsValues } from "./settingsForm";
import type { FormSection } from "./settingsSections";

const icon = "size-4";
const stacked = "flex flex-col gap-3.5";
/** Dos columnas en la compu, la primera más ancha (V2G-Global); en el teléfono, una debajo de la otra. */
export function SettingsColumns({ children }: { children: ReactNode }) {
  return <div className="grid items-start gap-3.5 max-md:mx-3 max-md:mt-3 lg:grid-cols-[3fr_2fr]">{children}</div>;
}

/** Lo que cada sección necesita del editor: el formulario, sus errores y cómo avisar que un campo cambió. */
export interface SettingsEditing {
  form: UseFormReturn<SettingsValues>;
  values: Partial<SettingsValues>;
  epoch: number;
  changed: (field?: keyof SettingsValues) => void;
  currency?: string;
  onBudgetValidity: (field: "monthlyBudget" | "monthlyPersonalBudget", valid: boolean) => void;
}
export interface SettingsModels {
  options: readonly AssistantModelPriceResponse[];
  known: readonly AssistantModelPriceResponse[];
  /** Lo que se muestra en lugar del nombre de un modelo guardado que no está en `known`. */
  nameless: string;
  remote?: RemoteOptions;
}

export function SettingsKeyRow({ label, value, issue, error, saved, onOpen }: {
  label: string; value: string; issue?: string; error?: string; saved: boolean; onOpen: () => void;
}) {
  const { t } = useTranslation("assistant");
  const problem = error ?? issue;
  return <div><ReadOnlyField label={label} muted={!saved} action={issue ? <Button type="button" size="sm" onClick={onOpen}>{t("settings.replaceKey")}</Button>
    : <Button type="button" variant="link" className="relative h-auto p-0 max-md:after:absolute max-md:after:-inset-3" onClick={onOpen}>{t(saved ? "settings.changeKey" : "settings.addKeyShort")}</Button>}>{value}</ReadOnlyField>
    {problem ? <p role="alert" className="mt-1.5 text-[0.78125rem] text-[var(--peligro)]">{problem}</p> : null}
  </div>;
}

export function KeyAndModelSection({ children }: { children: ReactNode }) {
  const { t } = useTranslation("assistant");
  return <Section headingIcon={<KeyRound className={icon} />} title={t("settings.keyAndModel")} phone="inset"><SectionFields className={stacked}>{children}</SectionFields></Section>;
}

export function ModelField({ editing, models, label, issue }: { editing: SettingsEditing; models: SettingsModels; label: string; issue?: string }) {
  const { form, values, changed } = editing;
  return <FormField label={label} error={form.formState.errors.modelId?.message ?? issue}>
    <ModelSelect models={models.options} selected={models.known.find((model) => model.id === values.modelId)} nameless={models.nameless} remote={models.remote}
      value={values.modelId ?? ""} onChange={(value) => { changed("modelId"); form.setValue("modelId", value, { shouldDirty: true }); }} />
  </FormField>;
}

/** F049: el esfuerzo que admite el modelo elegido; los demás se ven, con el motivo por el que no se pueden elegir. */
export function EffortField({ editing, models }: { editing: SettingsEditing; models: SettingsModels }) {
  const { t } = useTranslation(["assistant", "enums"]);
  const { form, values, changed } = editing;
  const allowed = models.known.find((model) => model.id === values.modelId)?.technical?.efforts;
  return <FormField label={t("assistant:settings.effort")} help={t("assistant:settings.effortHelp")} error={form.formState.errors.effort?.message ?? (values.effort && allowed && !allowed.includes(values.effort) ? t("assistant:settings.effortUnavailable") : undefined)}><Picker value={values.effort ?? null}
    options={(["low", "medium", "high"] as const).map((effort) => ({ value: effort, label: t(`enums:AssistantEffort.${effort}`),
      disabledReason: allowed && !allowed.includes(effort) ? t("assistant:settings.effortUnavailable") : undefined }))}
    onChange={(value) => { if (value === values.effort) return; changed("effort"); form.setValue("effort", value as SettingsValues["effort"], { shouldDirty: true }); }} /></FormField>;
}

function SummaryRow({ icon: Icon, label, value, issue, onOpen }: { icon: ComponentType<{ className?: string }>; label: string; value: ReactNode; issue?: string; onOpen: () => void }) {
  return <button type="button" onClick={onOpen} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--foco)] md:px-5">
    <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--marca-t)] text-[var(--marca-tx)]"><Icon className={icon} /></span>
    <span className="min-w-0 flex-1"><span className="block text-[0.8125rem] font-semibold wrap-anywhere">{label}</span>{" "}<span className="block text-[0.8125rem] text-[var(--t2)] wrap-anywhere">{value}</span>{issue ? <span className="block text-[0.78125rem] text-[var(--peligro)] wrap-anywhere">{issue}</span> : null}</span>
    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-[var(--t3)]" />
  </button>;
}

/** V2G-Global: General resume lo que se edita en las otras secciones y lleva a cada una. */
export function PlatformSummary({ editing, models, modelIssue, onOpen }: { editing: SettingsEditing; models: SettingsModels; modelIssue?: string; onOpen: (section: FormSection) => void }) {
  const { t } = useTranslation(["assistant", "enums"]); const { values } = editing;
  const model = models.known.find((item) => item.id === values.modelId);
  return <Section headingIcon={<Boxes className={icon} />} title={t("assistant:settings.inForce")} phone="inset"><div className="divide-y divide-[var(--borde)]">
    <SummaryRow icon={Boxes} label={t("assistant:settings.defaultModel")} value={model?.name ?? (values.modelId ? models.nameless : t("assistant:settings.selectModel"))} issue={modelIssue} onOpen={() => onOpen("allowed")} />
    {values.effort ? <SummaryRow icon={Gauge} label={t("assistant:settings.effort")} value={t(`enums:AssistantEffort.${values.effort}`)} onOpen={() => onOpen("allowed")} /> : null}
    {values.dailyMessageLimit != null ? <SummaryRow icon={UserRound} label={t("assistant:settings.dailyLimit")} value={<NumberText value={values.dailyMessageLimit} />} onOpen={() => onOpen("limits")} /> : null}
    {values.monthlyBudget ? <SummaryRow icon={Coins} label={t("assistant:settings.organizationBudget")} value={<MoneyText value={values.monthlyBudget} />} onOpen={() => onOpen("limits")} /> : null}
    {values.monthlyPersonalBudget ? <SummaryRow icon={Coins} label={t("assistant:settings.personalBudget")} value={<MoneyText value={values.monthlyPersonalBudget} />} onOpen={() => onOpen("limits")} /> : null}
  </div></Section>;
}

export function ModelsLoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation("assistant");
  return error ? <><FormError message={apiErrorMessage(error, t)} /><Button type="button" variant="outline" onClick={onRetry}>{t("assistant:retry")}</Button></> : null;
}

export function AllowedModelsSections({ editing, models, loading, error, onRetry, issue }: {
  editing: SettingsEditing; models: SettingsModels; loading: boolean; error: unknown; onRetry: () => void; issue?: string;
}) {
  const { t } = useTranslation(["assistant", "common"]); const { form, values, changed } = editing;
  const optionOf = (model: AssistantModelPriceResponse): PickerOption => ({
    value: model.id,
    label: model.isActive ? model.name : `${model.name} · ${t("assistant:settings.unavailableModel")}`,
    description: <Trans t={t} i18nKey="assistant:settings.modelPriceDescription" components={{ inputPrice: <MoneyText precision="technical-tariff" value={model.inputPricePerMillion} />, outputPrice: <MoneyText precision="technical-tariff" value={model.outputPricePerMillion} /> }} />,
  });
  const allowed = values.allowedModelIds ?? [];
  return <SettingsColumns>
    <Section headingIcon={<ListChecks className={icon} />} title={t("assistant:settings.allowedModels")} phone="inset"><SectionFields className={stacked}>
      <FormField label={t("assistant:settings.models")} error={form.formState.errors.allowedModelIds?.message}><Picker multiple remote={models.remote}
        options={models.options.filter((model) => model.isActive || allowed.includes(model.id)).map(optionOf)}
        selectedOptions={allowed.map((id) => {
          const model = models.known.find((item) => item.id === id);
          return model ? optionOf(model) : { value: id, label: models.nameless };
        })}
        value={allowed} placeholder={t("assistant:settings.noModels")} onChange={(ids) => { changed("allowedModelIds"); form.setValue("allowedModelIds", ids, { shouldDirty: true }); }} /></FormField>
      {loading ? <p role="status">{t("assistant:loading")}</p> : null}
      <ModelsLoadError error={error} onRetry={onRetry} />
    </SectionFields></Section>
    <Section headingIcon={<Boxes className={icon} />} title={t("assistant:settings.defaults")} phone="inset"><SectionFields className={stacked}>
      <ModelField editing={editing} models={models} label={t("assistant:settings.defaultModel")} issue={issue} />
      <EffortField editing={editing} models={models} />
    </SectionFields></Section>
  </SettingsColumns>;
}

/** El tope por persona y los presupuestos que se editan: los de Plataforma o, con su clave, los de la organización. */
export function LimitFields({ editing, platform }: { editing: SettingsEditing; platform: boolean }) {
  const { t } = useTranslation("assistant"); const { form, epoch, changed, currency, onBudgetValidity } = editing;
  const errors = form.formState.errors;
  const budget = (name: "monthlyBudget" | "monthlyPersonalBudget", label: string) => <Controller control={form.control} name={name} render={({ field }) => <FormField label={label} error={errors[name]?.message}>
    <MoneyField fixedCurrency key={epoch} currencyCode={currency} value={field.value} onValidityChange={(valid) => onBudgetValidity(name, valid)} onChange={(value) => { changed(name); field.onChange(value); }} /></FormField>} />;
  return <>
    <Controller control={form.control} name="dailyMessageLimit" render={({ field }) => <FormField label={t("settings.dailyLimit")} required error={errors.dailyMessageLimit?.message}>
      <NumberField key={epoch} value={field.value} unit={t("settings.turnPlaces.queries")} onChange={(value) => { changed("dailyMessageLimit"); field.onChange(value); }} /></FormField>} />
    {budget("monthlyBudget", t(platform ? "settings.organizationBudget" : "settings.monthlyBudget"))}
    {platform ? budget("monthlyPersonalBudget", t("settings.personalBudget")) : null}
  </>;
}

const LockedNote = ({ children }: { children: ReactNode }) => <p className="flex items-center gap-2 text-[0.8125rem] text-[var(--t2)]">
  <LockKeyhole aria-hidden="true" className="size-4 shrink-0 text-[var(--marca-tx)]" />{children}</p>;

/** IA-CtxCanal, «La organización lo prende»: viene apagado y se guarda con lo demás. */
export function EmployeeWhatsAppSection({ editing }: { editing: SettingsEditing }) {
  const { t } = useTranslation("assistant"); const { form, changed } = editing; const id = useId();
  return <div className="max-md:mx-3 max-md:mt-3 max-md:-mb-3"><Section headingIcon={<MessageCircle className={icon} />} title={t("settings.employeeWhatsApp.title")} phone="inset">
    <Controller control={form.control} name="employeeWhatsAppEnabled" render={({ field }) => <div className="flex items-center gap-4 px-4 py-3.5 md:px-5">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="text-[0.875rem] font-semibold">{t("settings.employeeWhatsApp.label")}</label>
        <p id={`${id}-help`} className="mt-0.5 max-w-140 text-[0.8125rem] text-[var(--t2)]">{t("settings.employeeWhatsApp.help")}</p>
      </div>
      <Switch id={id} ref={field.ref} aria-describedby={`${id}-help`} checked={field.value} onCheckedChange={(value) => { changed("employeeWhatsAppEnabled"); field.onChange(value); }} />
    </div>} />
  </Section></div>;
}

/** F046: con la clave de la plataforma, los topes se leen; si se acaba de elegir, valen los de ella desde el guardado. */
export function OrganizationLimitsSection({ editing, settings, editable, pendingShared }: {
  editing: SettingsEditing; settings: OrganizationAssistantSettingsResponse; editable: boolean; pendingShared: boolean;
}) {
  const { t } = useTranslation("assistant");
  return <Section headingIcon={<Gauge className={icon} />} title={t("settings.limits")} phone="inset"><SectionFields className={stacked}>
    {editable ? <LimitFields editing={editing} platform={false} /> : pendingShared ? <LockedNote>{t("settings.sharedKeyLimits")}</LockedNote> : <>
      <DetailGrid layout="stacked" aria-label={t("settings.limits")} items={[
        { key: "daily", compact: true, label: t("settings.dailyLimit"), value: <NumberText value={settings.dailyMessageLimit} /> },
        { key: "budget", compact: true, label: t("settings.monthlyBudget"), value: settings.monthlyBudget ? <MoneyText value={settings.monthlyBudget} /> : t("settings.noBudget") },
      ]} />
      <LockedNote>{t("settings.platformLimits")}</LockedNote>
    </>}
  </SectionFields></Section>;
}

export function ModelCostSection({ model }: { model?: AssistantModelPriceResponse }) {
  const { t } = useTranslation("assistant");
  return model ? <Section headingIcon={<Coins className={icon} />} title={t("settings.modelCost")} phone="inset"><SectionFields>
    <DetailGrid layout="stacked" aria-label={t("settings.modelCost")} items={[
      { key: "input", compact: true, label: t("settings.inputPrice"), value: <MoneyText precision="technical-tariff" value={model.inputPricePerMillion} /> },
      { key: "output", compact: true, label: t("settings.outputPrice"), value: <MoneyText precision="technical-tariff" value={model.outputPricePerMillion} /> },
    ]} />
  </SectionFields></Section> : null;
}

type BoundedField = (typeof turnPlaceFields)[number] | (typeof whatsappLimitFields)[number];
function BoundedNumbers({ editing, fields, range }: { editing: SettingsEditing; fields: readonly BoundedField[]; range: string }) {
  const { t } = useTranslation("assistant"); const format = useFormat(); const { form, epoch, changed } = editing;
  const bounds = { ...turnPlaceConstraints, ...whatsappLimitConstraints };
  return <>{fields.map(({ name, label, unit }) => <Controller key={name} control={form.control} name={name}
    render={({ field }) => <FormField label={t(label)} required error={form.formState.errors[name]?.message}
      help={t(range, { minimum: format.formatQuantity(bounds[name].minimum), maximum: format.formatQuantity(bounds[name].maximum) })}>
      <NumberField key={epoch} required value={field.value} unit={t(unit)} onChange={(value) => { changed(name); field.onChange(value); }} />
    </FormField>} />)}</>;
}

/** F060. */
export function PlatformLimitsSections({ editing, showTurnPlaces }: { editing: SettingsEditing; showTurnPlaces: boolean }) {
  const { t } = useTranslation("assistant");
  return <SettingsColumns>
    <Section headingIcon={<Coins className={icon} />} title={t("settings.budgets")} phone="inset"><SectionFields className={stacked}><LimitFields editing={editing} platform /></SectionFields></Section>
    {showTurnPlaces ? <Section headingIcon={<Layers className={icon} />} title={t("settings.turnPlaces.title")} phone="inset"><SectionFields className={stacked}>
      <BoundedNumbers editing={editing} fields={turnPlaceFields} range="settings.turnPlaces.range" />
      <p className="text-[0.8125rem] text-[var(--t2)]">{t("settings.turnPlaces.waiting")}</p>
    </SectionFields></Section> : null}
  </SettingsColumns>;
}

/** F061: acá va, una sola vez, si las personas pueden usar el Asistente. */
export function WhatsAppAndRetentionSections({ editing, showWhatsAppLimits }: { editing: SettingsEditing; showWhatsAppLimits: boolean }) {
  const { t } = useTranslation("assistant"); const { form, epoch, changed } = editing;
  return <SettingsColumns>
    {showWhatsAppLimits ? <Section headingIcon={<MessageCircle className={icon} />} title={t("settings.whatsappLimits.title")} help={t("settings.whatsappLimits.help")} phone="inset"><SectionFields className={stacked}>
      <BoundedNumbers editing={editing} fields={whatsappLimitFields} range="settings.whatsappLimits.range" />
    </SectionFields></Section> : null}
    <Section headingIcon={<UserRound className={icon} />} title={t("settings.peopleAndConversations")} phone="inset"><SectionFields className={stacked}>
      <Controller control={form.control} name="personalEnabled" render={({ field }) => <CheckboxField label={t("settings.personalEnabled")} checked={field.value} onCheckedChange={(value) => { changed("personalEnabled"); field.onChange(value); }} />} />
      <Controller control={form.control} name="retentionDays" render={({ field }) => <FormField label={t("settings.retentionDays")} required error={form.formState.errors.retentionDays?.message}>
        <NumberField key={epoch} value={field.value} unit={t("settings.retentionPart.days", { count: field.value ?? 2 })} onChange={(value) => { changed("retentionDays"); field.onChange(value); }} /></FormField>} />
    </SectionFields></Section>
  </SettingsColumns>;
}
