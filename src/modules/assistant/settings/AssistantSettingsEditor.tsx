import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import { zodResolver } from "@hookform/resolvers/zod";
import { hashKey, useQuery, useQueryClient } from "@tanstack/react-query";
import { startTransition, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Controller, useWatch } from "react-hook-form";
import { Trans, useTranslation } from "react-i18next";
import { useLocation, useNavigation, useSearchParams } from "react-router";
import { toastSuccess } from "@/shared/ui/sonner";
import { ApiError } from "@/shared/api/ApiError";
import { AddLoginMethodDialog } from "@/shared/account/AddLoginMethodDialog";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import type { MeResponse } from "@/shared/api/types";
import type { AssistantModelPriceResponse, UpdateOrganizationAssistantSettingsRequest, UpdatePlatformAssistantSettingsRequest } from "@/modules/assistant/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { leavesEditor } from "@/shared/hooks/useUnsavedChangesGuard";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { MoneyField } from "@/shared/ui/fields/MoneyField";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { MoneyText } from "@/shared/ui/format/MoneyText";
import { NumberText } from "@/shared/ui/format/NumberText";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { Picker, type PickerOption } from "@/shared/ui/Picker";
import { Page } from "@/shared/ui/Page";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { InfoButton } from "@/shared/ui/InfoButton";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Section, SectionFields } from "@/shared/ui/Section";
import { StatusDot } from "@/shared/ui/StatusDot";
import { activeOrganization } from "@/tenancy/access";
import { assistantModelOptions, assistantModelsRoot, fetchSavedAssistantModels } from "../api/models";
import { assistantStateQueryKey } from "../api/assistant";
import { assistantSettingsKey, updateAssistantSettings } from "../api/settings";
import { ModelCatalog } from "./ModelCatalog";
import { ModelEditorDialog } from "./ModelEditorDialog";
import { ModelSelect } from "./ModelSelect";
import { assistantKeyMaxLength, settingsSchema, settingsValues, turnPlaceConstraints, turnPlaceFields, turnPlaces, whatsappLimitConstraints, whatsappLimitFields, whatsAppMaximums, type SettingsRead, type SettingsValues } from "./settingsForm";
import { usePrivateSettingsOperation } from "./usePrivateSettingsOperation";

const tabKeys = ["tab"] as const;
const fieldMap: Record<string, keyof SettingsValues> = { mode: "mode", modelId: "modelId", defaultModelId: "modelId", effort: "effort", dailyMessageLimit: "dailyMessageLimit",
  monthlyBudget: "monthlyBudget", monthlyOrganizationBudget: "monthlyBudget", monthlyPersonalBudget: "monthlyPersonalBudget", allowedModelIds: "allowedModelIds", personalEnabled: "personalEnabled", retentionDays: "retentionDays", keyAction: "keyAction", apiKey: "keyAction",
  maxReplyLength: "maxReplyLength", maxRepliesPerDay: "maxRepliesPerDay", maxFormOffersPerDay: "maxFormOffersPerDay",
  maxConcurrentTurnsPerOrganization: "maxConcurrentTurnsPerOrganization", maxConcurrentPlatformKeyTurns: "maxConcurrentPlatformKeyTurns" };
/// Cada falla del proveedor en su lugar (0064 §6 y §7, Asistente-Config-Org y Plat-Asistente-Config): la clave rechazada
/// o ilegible, en la clave; el modelo no aceptado, en el modelo; lo demás, en la banda. El back manda solo la que arregla
/// quien mira, según quién paga; un código que esta versión no conoce no se muestra.
const bandIssues: Readonly<Record<string, string>> = { "Assistant.Provider.Limited": "limited", "Assistant.Provider.Unavailable": "unavailable", "Assistant.Provider.PlatformUnavailable": "platformUnavailable" };
const keyIssues: Readonly<Record<string, string>> = { "Assistant.Provider.CredentialRejected": "credentialRejected", "Assistant.Provider.KeyUnreadable": "keyUnreadable" };
type SettingsOperation = { request: UpdateOrganizationAssistantSettingsRequest | UpdatePlatformAssistantSettingsRequest; values: SettingsValues; read: SettingsRead };
/// La señal del editor mientras su salida está frenada o en curso: ya cancelada, así nada nuevo se envía ni se adopta.
const cancelledOwner = AbortSignal.abort();

export function AssistantSettingsEditor({ me, settings, loadError, reload }: {
  me: MeResponse; settings: SettingsRead; loadError: unknown; reload: () => Promise<SettingsRead | undefined>;
}) {
  const { t } = useTranslation(["assistant", "common", "enums"]); const client = useQueryClient(); const format = useFormat(); const { phone } = useAppChrome();
  const platform = "defaultModelId" in settings;
  const showWhatsAppLimits = platform && whatsappLimitFields.every(({ name }) => settings[name] != null);
  // KAN-708: una versión del back que todavía no los publica no los muestra ni los manda.
  const showTurnPlaces = platform && turnPlaceFields.every(({ name }) => settings[name] != null);
  const scope = { access: me.access, tenantId: me.activeTenantId ?? null, userId: me.id };
  const settingsKey = assistantSettingsKey(scope);
  const navigation = useNavigation(); const location = useLocation();
  const [navigationOwner, setNavigationOwner] = useState(() => new AbortController());
  const [params] = useSearchParams();
  const updateQuery = useQueryUpdate(); const tab = platform && params.get("tab") === "catalog" ? "catalog" : "general";
  const catalog = useResourceOptions(assistantModelOptions(scope), platform);
  const savedModelIds = platform ? [...new Set([settings.defaultModelId, ...settings.allowedModelIds])].filter(Boolean).sort() : [];
  const hydrateSelection = platform && catalog.data !== undefined && savedModelIds.length !== 0;
  const savedModels = useQuery({
    queryKey: [...assistantModelsRoot(scope), "saved-models", savedModelIds],
    queryFn: ({ signal }) => fetchSavedAssistantModels(client, scope, savedModelIds, catalog.items, signal),
    enabled: hydrateSelection,
    meta: { silent: true },
  });
  const catalogError = catalog.error ?? savedModels.error;
  const schema = useMemo(() => settingsSchema(t, platform, showWhatsAppLimits, showTurnPlaces), [t, platform, showWhatsAppLimits, showTurnPlaces]);
  const { form, version, wrote, resetTo } = useEditForm({ read: settings, toValues: settingsValues, resolver: zodResolver(schema) });
  const values = useWatch({ control: form.control });
  const ownKey = !platform && values.mode === "OwnKey";
  const models = platform
    ? [...new Map([...catalog.knownItems, ...(savedModels.data ?? []), ...catalog.items].map((model) => [model.id, model])).values()]
    : ownKey ? settings.ownKeyModels : settings.platformKeyModels;
  const billingCurrency = platform ? settings.monthlyOrganizationBudget.currency : settings.monthlyBudget?.currency ?? models[0]?.inputPricePerMillion.currency;
  const [failure, setFailure] = useState<unknown>();
  const [changingKey, setChangingKey] = useState(false);
  const [formEpoch, setFormEpoch] = useState(0);
  const budgetValid = useRef(true);
  const personalBudgetValid = useRef(true);
  const [modelDialog, setModelDialog] = useState<{ model?: AssistantModelPriceResponse; trigger: HTMLElement | null } | null>(null);
  const [addEmailOpen, setAddEmailOpen] = useState(false);
  const [info, setInfo] = useState<"ownKey" | "limits" | "budget" | null>(null);
  // Version es xmin: token opaco. Sólo guardamos tokens sustituidos, no lecturas históricas.
  const [ownRead, setOwnRead] = useState<{ replacedVersions: ReadonlySet<SettingsRead["version"]>; saved: SettingsRead } | null>(null);
  // La relectura con la versión propia es lo guardado, con los valores efectivos del servidor: se deriva en el render y se
  // guarda al llegar a la caché, no en el render. Así una lectura tardía con una versión reemplazada vuelve a ella, no a lo enviado.
  const ownSaved = ownRead && settings.version === ownRead.saved.version ? settings : ownRead?.saved;
  const settingsHash = hashKey(settingsKey);
  useEffect(() => client.getQueryCache().subscribe(({ type, query }) => {
    const read = query.state.data as SettingsRead | undefined;
    if (type !== "updated" || query.queryHash !== settingsHash || !read) return;
    setOwnRead((previous) => previous && previous.saved.version === read.version && previous.saved !== read ? { ...previous, saved: read } : previous);
  }), [client, settingsHash]);
  const confirmOwnRead = useEffectEvent(() => {
    if (ownSaved !== settings) return;
    // El mismo token confirma valores efectivos del servidor, conservando cualquier edición nueva.
    wrote(settings.version, settings.version, settings);
  });
  useEffect(() => { confirmOwnRead(); }, [settings, ownRead?.saved.version]);
  const revision = useRef(0);
  const keyRead = ownSaved ?? settings;
  const savedHasKey = keyRead.hasKey;
  const modeChanged = !platform && "mode" in keyRead && values.mode !== keyRead.mode;
  // Un proveedor guardado que esta versión no conoce deja la conexión en pausa: se elige otro, con su clave y su modelo.
  const paused = settings.unsupportedProvider && (platform || ("mode" in settings && settings.mode === "OwnKey"));
  const issue = settings.providerIssue ?? null;
  const bandIssue = paused ? "unsupportedProvider" : issue ? bandIssues[issue] : undefined;
  const keyIssue = issue ? keyIssues[issue] : undefined;
  const modelIssue = issue === "Assistant.Provider.ModelRejected" && !form.formState.dirtyFields.modelId ? t("assistant:settings.issues.modelRejected") : undefined;
  const [provider, setProvider] = useState("");
  const inputKey = changingKey || !savedHasKey || values.keyAction === "replace" || modeChanged || paused;
  function fieldError(name: keyof SettingsValues, message: string) { form.setError(name, { type: "server", message }); }

  function policyAllows(sent?: SettingsOperation) {
    const live = client.getQueryData<SettingsRead>(settingsKey);
    if (!live) return false;
    if ("defaultModelId" in live) return true;
    return (sent?.values.mode ?? form.getValues("mode")) !== "OwnKey" || (live.allowOwnKey && live.hasAlertRecipient);
  }
  const edit = useEditPage({ isDirty: form.formState.isDirty, error: failure, searchKeys: tabKeys, onSeeNew: () => { void seeNew(); }, onContinueEditing: () => { changed(); },
    // Cancela al dueño antes de que la guarda decida la salida y, en el mismo aviso, arma el que sigue dentro de la transición
    // del router: se pinta junto con el bloqueo o el cambio, nunca antes con la salida todavía sin frenar y la señal viva.
    onNavigationAttempt: () => { revision.current++; navigationOwner.abort(); startTransition(() => setNavigationOwner(new AbortController())); },
  });
  // El dueño nuevo rige recién al quedarse o al terminar el cambio de pestaña: mientras la salida está frenada o en curso,
  // el editor y su diálogo de modelos siguen cancelados (formularios.md).
  const leaving = edit.isBlocked || (navigation.state !== "idle" && leavesEditor(location, navigation.location, tabKeys));
  const cancellationSignal = leaving ? cancelledOwner : navigationOwner.signal;
  const { password, pending, submit: sendSettings, abandon, eligible } = usePrivateSettingsOperation<SettingsOperation>({ scope, cancellationSignal, queryRoot: settingsKey, allowed: policyAllows,
    execute: (sent, key, signal) => updateAssistantSettings(scope, sent.request, key, signal),
    success: (sent, response) => {
      // La respuesta propia fija la base ANTES del refetch. No se adopta una versión ajena.
      wrote(sent.request.version!, response.version, undefined);
      const clean = { ...sent.values, keyAction: "keep" as const }; form.reset(clean); resetFields();
      const saved: SettingsRead = "defaultModelId" in sent.read
        ? { ...sent.read, defaultModelId: clean.modelId, allowedModelIds: clean.allowedModelIds, effort: clean.effort, dailyMessageLimit: clean.dailyMessageLimit!, monthlyOrganizationBudget: clean.monthlyBudget!, monthlyPersonalBudget: clean.monthlyPersonalBudget!, personalEnabled: clean.personalEnabled, retentionDays: clean.retentionDays!,
          ...("maxReplyLength" in sent.request ? whatsAppMaximums(clean) : {}),
          ...("maxConcurrentTurnsPerOrganization" in sent.request ? turnPlaces(clean) : {}), version: response.version }
        : { ...sent.read, mode: clean.mode, modelId: clean.modelId, effort: clean.effort, ...(clean.mode === "OwnKey" ? { dailyMessageLimit: clean.dailyMessageLimit!, monthlyBudget: clean.monthlyBudget } : {}), version: response.version };
      if (sent.request.keyAction !== "keep") { saved.hasKey = sent.request.keyAction === "replace"; saved.maskedKeySuffix = null; }
      setOwnRead((previous) => ({ replacedVersions: new Set([...(previous?.replacedVersions ?? []), sent.request.version!]), saved }));
      setChangingKey(false); setFailure(undefined);
      toastSuccess(t("assistant:settings.saved"));
      void client.invalidateQueries({ queryKey: settingsKey });
      // El Inicio muestra los modelos, el cupo y el plazo que se acaban de guardar.
      void client.invalidateQueries({ queryKey: assistantStateQueryKey(scope) });
    },
    failure: (error) => {
      if (error instanceof ApiError) {
        if (error.code === "Assistant.Settings.KeyRejected") { fieldError("keyAction", t("assistant:settings.validation.keyRejected")); return; }
        if (error.code === "Assistant.Settings.AlertRecipientRequired") { form.setError("mode", { type: "alertRecipient", message: t("assistant:settings.recipientRequired", { organization: activeOrganization(me)?.name }) }); return; }
        if (error.code === "Assistant.Model.NotAllowed") { fieldError("modelId", t("assistant:settings.validation.model")); return; }
        if (applyApiErrorToForm(error, form.setError, fieldMap)) return;
      }
      setFailure(error);
    },
  });
  function changed(field?: keyof SettingsValues, clearPassword = true) {
    revision.current++; abandon(clearPassword); setFailure(undefined);
    if (field) form.clearErrors(field);
  }
  function resetFields() { budgetValid.current = true; personalBudgetValid.current = true; setFormEpoch((epoch) => epoch + 1); }
  function adoptRead(read: SettingsRead) {
    // Un GET intercalado puede traer cualquiera de las versiones que ya reemplazamos.
    if (ownRead && ownRead.saved.version === read.version) { setOwnRead({ ...ownRead, saved: read }); resetTo(read); }
    else if (ownRead?.replacedVersions.has(read.version)) resetTo(ownSaved ?? ownRead.saved);
    else { setOwnRead(null); resetTo(read); }
  }
  function discard() {
    changed(); adoptRead(settings);
    setChangingKey(false); resetFields();
  }
  const previousTab = useRef(tab);
  const discardForTab = useEffectEvent(discard);
  useEffect(() => {
    if (previousTab.current !== tab) { previousTab.current = tab; discardForTab(); }
  }, [tab]);
  async function seeNew() {
    changed(); const at = revision.current;
    const fresh = await reload();
    if (!eligible() || at !== revision.current || !fresh) return;
    adoptRead(fresh); setChangingKey(false); resetFields();
  }
  function isCurrencySupported(budgetValue: SettingsValues["monthlyBudget"]): boolean {
    return !budgetValue || (budgetValue.currency === billingCurrency && !format.isLoading && format.referenceData.currencies.some((currency) => currency.isEnabled && currency.code === budgetValue.currency));
  }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    const at = revision.current;
    void form.handleSubmit((sent) => {
      if (at !== revision.current || !eligible()) return;
      setFailure(undefined);
      if ((platform || ownKey) && !budgetValid.current) { fieldError("monthlyBudget", t("assistant:settings.validation.money")); return; }
      if (platform && !personalBudgetValid.current) { fieldError("monthlyPersonalBudget", t("assistant:settings.validation.money")); return; }
      if (sent.mode === "OwnKey" && !platform && (!settings.allowOwnKey || !settings.hasAlertRecipient)) {
        fieldError("mode", t(settings.allowOwnKey ? "assistant:settings.recipientRequired" : "assistant:settings.ownKeyUnavailable", { organization: activeOrganization(me)?.name })); return;
      }
      if (!models.some((model) => model.id === sent.modelId && model.isActive)) { fieldError("modelId", t("assistant:settings.validation.model")); return; }
      if (platform && sent.allowedModelIds.some((id) => !models.some((model) => model.id === id && model.isActive))) { fieldError("allowedModelIds", t("assistant:settings.validation.model")); return; }
      if ((platform || ownKey) && !isCurrencySupported(sent.monthlyBudget)) {
        fieldError("monthlyBudget", t("assistant:settings.validation.money")); return;
      }
      if (platform && !isCurrencySupported(sent.monthlyPersonalBudget)) {
        fieldError("monthlyPersonalBudget", t("assistant:settings.validation.money")); return;
      }
      const keyAction = platform || ownKey ? sent.keyAction : "keep";
      const apiKey = keyAction === "replace" ? password.current?.value : undefined;
      if ((keyAction === "replace" && (!apiKey?.trim() || apiKey.length > assistantKeyMaxLength)) || ((platform || ownKey) && !savedHasKey && keyAction === "keep")) {
        fieldError("keyAction", t("assistant:settings.validation.key")); return;
      }
      const request: SettingsOperation["request"] = platform
        ? { defaultModelId: sent.modelId, allowedModelIds: [...sent.allowedModelIds], effort: sent.effort, dailyMessageLimit: sent.dailyMessageLimit, monthlyOrganizationBudget: sent.monthlyBudget, monthlyPersonalBudget: sent.monthlyPersonalBudget, personalEnabled: sent.personalEnabled, retentionDays: sent.retentionDays,
          ...(showWhatsAppLimits ? whatsAppMaximums(sent) : {}), ...(showTurnPlaces ? turnPlaces(sent) : {}), keyAction, apiKey, version }
        : { mode: sent.mode, modelId: sent.modelId, effort: sent.effort, ...(sent.mode === "OwnKey" ? { dailyMessageLimit: sent.dailyMessageLimit, monthlyBudget: sent.monthlyBudget } : {}), keyAction, apiKey, version };
      // Congela también la metadata confirmada (hasKey/suffix) de la versión editada.
      sendSettings({ request, values: sent, read: ownSaved && ownSaved.version === version ? ownSaved : settings });
    })(event);
  }
  const allowedModelOption = (model: AssistantModelPriceResponse): PickerOption => ({
    value: model.id,
    label: model.isActive ? model.name : `${model.name} · ${t("assistant:settings.unavailableModel")}`,
    description: <Trans i18nKey="assistant:settings.modelPriceDescription" components={{ inputPrice: <MoneyText value={model.inputPricePerMillion} />, outputPrice: <MoneyText value={model.outputPricePerMillion} /> }} />,
  });
  const errors = form.formState.errors;
  // El tope que fija la plataforma, apagado como MoneyField: la moneda adelante y el monto con los decimales de esa moneda.
  const budget = "monthlyBudget" in settings ? settings.monthlyBudget ?? null : null;
  const budgetDigits = budget ? format.referenceData?.currencies.find((row) => row.code === budget.currency)?.minorUnits ?? 2 : 2;
  const band = bandIssue ? <StatusDot role="status" tone={paused ? "warning" : "danger"} label={t(`assistant:settings.issues.${bandIssue}`)}
    className={paused ? undefined : "text-[var(--peligro)]"} /> : null;
  const general = <form id="assistant-settings" autoComplete="off" noValidate aria-label={t("assistant:settings.title")} onSubmit={submit} className="flex flex-col gap-3.5">
    {/* En el teléfono la falla va arriba del cuerpo (M-Asistente-Config-Org, M-Plat-Asistente-Config); en la compu, en la banda. */}
    {phone && band ? <div>{band}</div> : null}
    {loadError ? <FormError message={apiErrorMessage(loadError, t)} /> : null}{edit.formError}
    <Section title={t("assistant:settings.keyAndModel")} phone="inset"><SectionFields className="grid gap-3.5 md:grid-cols-2 md:gap-x-5">
      {!platform ? settings.allowOwnKey || ownKey ? <div>
        <FormField label={t("assistant:settings.mode")} error={errors.mode?.message}>
          <Picker value={values.mode ?? null}
            options={(["PlatformKey", "OwnKey"] as const).map((mode) => ({ value: mode, label: t(`assistant:settings.modeLabels.${mode}`),
              disabledReason: mode === "OwnKey" && !settings.allowOwnKey ? t("assistant:settings.ownKeyUnavailable", { organization: activeOrganization(me)?.name }) : undefined }))}
            onChange={(mode) => { if (mode === values.mode) return; changed("mode"); form.setValue("mode", mode as SettingsValues["mode"], { shouldDirty: true }); }} />
        </FormField>
        {ownKey && (!settings.hasAlertRecipient || errors.mode?.type === "alertRecipient") ? <>{!errors.mode ? <p role="alert" className="mt-1 text-[0.8125rem] text-[var(--peligro)]">{t("assistant:settings.recipientRequired", { organization: activeOrganization(me)?.name })}</p> : null}<Button type="button" variant="link" onClick={() => setAddEmailOpen(true)}>{t("assistant:settings.addEmail")}</Button></> : null}
      </div> : <ReadOnlyField label={t("assistant:settings.mode")}><span className="inline-flex items-center gap-1.5">{t("assistant:settings.modeLabels.PlatformKey")}<InfoButton tone="inherit" label={t("assistant:settings.ownKeyUnavailable", { organization: activeOrganization(me)?.name })} onClick={() => setInfo("ownKey")} /></span></ReadOnlyField> : null}
      {paused ? <FormField label={t("assistant:settings.provider")}><Picker value={provider || null} placeholder={t("assistant:settings.selectProvider")}
        options={[{ value: "Anthropic", label: t("enums:AssistantProvider.Anthropic") }]} onChange={(value) => { if (value === provider) return; changed(); setProvider(value); }} />
      </FormField> : <ReadOnlyField label={t("assistant:settings.provider")}>{t("enums:AssistantProvider.Anthropic")}</ReadOnlyField>}
      {platform || ownKey ? <div>
        {inputKey ? <FormField label={t(platform ? "assistant:settings.platformKey" : "assistant:settings.key")} required error={errors.keyAction?.message}>
          <Input ref={password} type="text" autoComplete="off" spellCheck={false} autoCapitalize="none" autoCorrect="off"
            data-1p-ignore="true" data-lpignore="true" data-bwignore="true" className="[-webkit-text-security:disc]" maxLength={assistantKeyMaxLength}
            onChange={() => { changed("keyAction", false); form.setValue("keyAction", "replace", { shouldDirty: true }); }} />
        </FormField> : <ReadOnlyField label={t(platform ? "assistant:settings.platformKey" : "assistant:settings.key")}
          action={keyIssue ? <Button type="button" size="sm" onClick={() => { changed("keyAction"); setChangingKey(true); }}>{t("assistant:settings.replaceKey")}</Button>
            : <Button type="button" variant="link" className="h-auto p-0" onClick={() => { changed("keyAction"); setChangingKey(true); }}>{t("assistant:settings.changeKey")}</Button>}>
          {t("assistant:settings.maskedKey", { suffix: settings.maskedKeySuffix ?? "" })}
        </ReadOnlyField>}
        {keyIssue && !inputKey ? <p role="alert" className="mt-1.5 text-[0.78125rem] text-[var(--peligro)]">{t(`assistant:settings.issues.${keyIssue}`)}</p> : null}
      </div> : null}
      <FormField label={t(platform ? "assistant:settings.defaultModel" : "assistant:settings.model")} error={errors.modelId?.message ?? modelIssue}>
        <ModelSelect models={platform ? catalog.items : models} selected={models.find((model) => model.id === values.modelId)} remote={platform ? catalog.remote : undefined}
          value={values.modelId ?? ""} onChange={(value) => { changed("modelId"); form.setValue("modelId", value, { shouldDirty: true }); }} />
      </FormField>
      {platform ? <>
        <FormField label={t("assistant:settings.effort")} error={errors.effort?.message}><Picker value={values.effort ?? null}
          options={(["low", "medium", "high"] as const).map((effort) => ({ value: effort, label: t(`enums:AssistantEffort.${effort}`) }))}
          onChange={(value) => { if (value === values.effort) return; changed("effort"); form.setValue("effort", value as SettingsValues["effort"], { shouldDirty: true }); }} /></FormField>
        <div className="md:col-span-2"><FormField label={t("assistant:settings.allowedModels")} error={errors.allowedModelIds?.message}><Picker multiple remote={catalog.remote}
          options={catalog.items.filter((model) => model.isActive || values.allowedModelIds?.includes(model.id)).map(allowedModelOption)}
          selectedOptions={(values.allowedModelIds ?? []).map((id) => {
            const model = models.find((item) => item.id === id);
            return model ? allowedModelOption(model) : { value: id, label: `${id} · ${t("assistant:settings.unavailableModel")}` };
          })}
          value={values.allowedModelIds ?? []} placeholder={t("assistant:settings.noModels")} onChange={(ids) => { changed("allowedModelIds"); form.setValue("allowedModelIds", ids, { shouldDirty: true }); }} /></FormField></div>
        {catalog.isFetching || hydrateSelection && savedModels.isPending ? <p role="status">{t("assistant:loading")}</p> : null}
        {catalogError ? <><FormError message={apiErrorMessage(catalogError, t)} /><Button type="button" variant="outline" onClick={() => {
          if (catalog.isError) void catalog.refetch();
          if (savedModels.isError) void savedModels.refetch();
        }}>{t("assistant:retry")}</Button></> : null}
      </> : null}
    </SectionFields></Section>
    <Section title={t("assistant:settings.limits")} phone="inset"><SectionFields className="grid gap-3.5 md:grid-cols-2 md:gap-x-5">
      {platform || ownKey ? <>
        <Controller control={form.control} name="dailyMessageLimit" render={({ field }) => <FormField label={t("assistant:settings.dailyLimit")} required error={errors.dailyMessageLimit?.message}><NumberField key={formEpoch} value={field.value} onChange={(value) => { changed("dailyMessageLimit"); field.onChange(value); }} /></FormField>} />
        {platform ? <span aria-hidden="true" className="hidden md:block" /> : null}
        <Controller control={form.control} name="monthlyBudget" render={({ field }) => <FormField label={t(platform ? "assistant:settings.organizationBudget" : "assistant:settings.monthlyBudget")} error={errors.monthlyBudget?.message}><MoneyField fixedCurrency key={formEpoch} currencyCode={billingCurrency} value={field.value} onValidityChange={(valid) => { budgetValid.current = valid; }} onChange={(value) => { changed("monthlyBudget"); field.onChange(value); }} /></FormField>} />
        {platform ? <Controller control={form.control} name="monthlyPersonalBudget" render={({ field }) => <FormField label={t("assistant:settings.personalBudget")} error={errors.monthlyPersonalBudget?.message}><MoneyField fixedCurrency key={formEpoch} currencyCode={billingCurrency} value={field.value} onValidityChange={(valid) => { personalBudgetValid.current = valid; }} onChange={(value) => { changed("monthlyPersonalBudget"); field.onChange(value); }} /></FormField>} /> : null}
      </> : <>
        {/* A11 (Asistente-Config-Org): los topes que fija la plataforma, apagados y con su ⓘ en el rótulo. */}
        <ReadOnlyField label={t("assistant:settings.dailyLimit")} info={<InfoButton tone="inherit" label={t("assistant:settings.platformLimits")} onClick={() => setInfo("limits")} />}><NumberText value={settings.dailyMessageLimit} /></ReadOnlyField>
        <ReadOnlyField label={t("assistant:settings.monthlyBudget")} prefix={budget?.currency} muted={!budget} info={<InfoButton tone="inherit" label={t("assistant:settings.platformBudget")} onClick={() => setInfo("budget")} />}>
          {budget ? format.formatDecimal(budget.amount, budgetDigits) : format.formatEmpty()}
        </ReadOnlyField>
      </>}
    </SectionFields></Section>
    {showWhatsAppLimits ? <Section title={t("assistant:settings.whatsappLimits.title")} help={t("assistant:settings.whatsappLimits.help")} phone="inset">
      <SectionFields className="grid gap-3.5 md:grid-cols-2 md:gap-x-5">
        {whatsappLimitFields.map(({ name, label, unit }) => <Controller key={name} control={form.control} name={name}
          render={({ field }) => <FormField label={t(label)} required error={errors[name]?.message} help={t("assistant:settings.whatsappLimits.range", {
            minimum: format.formatQuantity(whatsappLimitConstraints[name].minimum),
            maximum: format.formatQuantity(whatsappLimitConstraints[name].maximum),
          })}>
            <NumberField key={formEpoch} required value={field.value} unit={t(unit)} onChange={(value) => { changed(name); field.onChange(value); }} />
          </FormField>} />)}
      </SectionFields>
    </Section> : null}
    {showTurnPlaces ? <Section title={t("assistant:settings.turnPlaces.title")} help={t("assistant:settings.turnPlaces.help")} phone="inset">
      <SectionFields className="grid gap-3.5 md:grid-cols-2 md:gap-x-5">
        {turnPlaceFields.map(({ name, label, unit }) => <Controller key={name} control={form.control} name={name}
          render={({ field }) => <FormField label={t(label)} required error={errors[name]?.message} help={t("assistant:settings.turnPlaces.range", {
            minimum: format.formatQuantity(turnPlaceConstraints[name].minimum),
            maximum: format.formatQuantity(turnPlaceConstraints[name].maximum),
          })}>
            <NumberField key={formEpoch} required value={field.value} unit={t(unit)} onChange={(value) => { changed(name); field.onChange(value); }} />
          </FormField>} />)}
      </SectionFields>
    </Section> : null}
    {platform ? <Section title={t("assistant:settings.peopleAndConversations")} phone="inset"><SectionFields className="grid gap-3.5 md:grid-cols-2 md:gap-x-5">
      <Controller control={form.control} name="personalEnabled" render={({ field }) => <CheckboxField label={t("assistant:settings.personalEnabled")} checked={field.value} onCheckedChange={(value) => { changed("personalEnabled"); field.onChange(value); }} />} />
      <Controller control={form.control} name="retentionDays" render={({ field }) => <FormField label={t("assistant:settings.retentionDays")} required error={errors.retentionDays?.message}><NumberField key={formEpoch} value={field.value} onChange={(value) => { changed("retentionDays"); field.onChange(value); }} /></FormField>} />
    </SectionFields></Section> : null}
  </form>;
  const actions = tab === "general" ? <><Button type="button" variant="outline" onClick={discard}>{t("assistant:settings.discard")}</Button><Button type="submit" form="assistant-settings" disabled={!form.formState.isDirty} pending={pending} pendingLabel={t("assistant:settings.saving")}>{t("assistant:settings.save")}</Button></> : phone ? undefined
    : <Button onClick={(event) => setModelDialog({ trigger: event.currentTarget })}><Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} />{t("assistant:settings.addModel")}</Button>;
  return <>
    <Page title={t("assistant:settings.title")} summary={(platform && !savedHasKey) || (band && !phone) ? <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      {platform && !savedHasKey ? <span className="font-medium text-[var(--alerta)]">{t("assistant:settings.unconfigured")}</span> : null}{phone ? null : band}</span> : null} phoneSubtitle={t("assistant:title")} backTo={phone ? { to: platform ? "/plataforma/mas" : "/mas", label: t("assistant:settings.back") } : undefined}
      banner={edit.banner} actions={actions} phoneBody={tab === "catalog" ? "flush" : "padded"}
      tabs={platform ? { label: t("assistant:settings.title"), value: tab, onValueChange: (value) => updateQuery({ tab: value }), items: [
        { value: "general", label: t("assistant:settings.general"), content: general },
        { value: "catalog", label: t("assistant:settings.catalog"), count: catalog.data ? <NumberText value={catalog.data.totalCount} /> : undefined, content: <ModelCatalog scope={scope} onEdit={(model, trigger) => setModelDialog({ model, trigger })} onAdd={(trigger) => setModelDialog({ trigger })} /> },
      ] } : undefined}>{general}</Page>
    {edit.leaveDialog}
    {addEmailOpen ? <AddLoginMethodDialog open onOpenChange={setAddEmailOpen} onComplete={() => { void client.invalidateQueries({ queryKey: settingsKey }); }} /> : null}
    {info ? <SettingsInfo title={t(info === "ownKey" ? "assistant:settings.mode" : info === "budget" ? "assistant:settings.monthlyBudget" : "assistant:settings.limits")}
      description={t(info === "ownKey" ? "assistant:settings.ownKeyUnavailable" : info === "budget" ? "assistant:settings.platformBudget" : "assistant:settings.platformLimits", { organization: activeOrganization(me)?.name })} onClose={() => setInfo(null)} /> : null}
    {modelDialog && platform ? <ModelEditorDialog scope={scope} cancellationSignal={cancellationSignal} model={modelDialog.model} currency={settings.monthlyOrganizationBudget.currency} trigger={modelDialog.trigger} onClose={() => setModelDialog(null)} /> : null}
  </>;
}

function SettingsInfo({ title, description, onClose }: { title: string; description: string; onClose: () => void }) {
  const { t } = useTranslation("common");
  const restore = useRestoreFocusOnClose();
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent size="sm" onCloseAutoFocus={restore}>
    <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
    <DialogBody><DialogDescription>{description}</DialogDescription></DialogBody>
    <DialogFooter><Button onClick={onClose}>{t("notice.understood")}</Button></DialogFooter>
  </DialogContent></Dialog>;
}
