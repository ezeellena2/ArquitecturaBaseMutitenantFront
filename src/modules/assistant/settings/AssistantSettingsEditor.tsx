import { zodResolver } from "@hookform/resolvers/zod";
import { hashKey, useQuery, useQueryClient } from "@tanstack/react-query";
import { Settings2 } from "lucide-react";
import { startTransition, useEffect, useEffectEvent, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigation, useSearchParams } from "react-router";
import type { AssistantModelPriceResponse, UpdateOrganizationAssistantSettingsRequest, UpdatePlatformAssistantSettingsRequest } from "@/modules/assistant/api/types";
import { AddLoginMethodDialog } from "@/shared/account/AddLoginMethodDialog";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import type { MeResponse } from "@/shared/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { leavesEditor } from "@/shared/hooks/useUnsavedChangesGuard";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Page } from "@/shared/ui/Page";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { toastSuccess } from "@/shared/ui/sonner";
import { activeOrganization } from "@/tenancy/access";
import { assistantStateQueryKey } from "../api/assistant";
import { assistantModelOptions, assistantModelsRoot, fetchSavedAssistantModels } from "../api/models";
import { assistantOperationsKey, type AssistantOperationsResponse } from "../api/operations";
import { assistantSettingsKey, updateAssistantSettings } from "../api/settings";
import { AddModelButton, ModelCatalog } from "./ModelCatalog";
import { ModelEditorDialog } from "./ModelEditorDialog";
import { assistantKeyMaxLength, namelessModel, settingsSchema, settingsValues, turnPlaceFields, turnPlaces, whatsappLimitFields, whatsAppMaximums, type SettingsRead, type SettingsValues } from "./settingsForm";
import { SettingsKeyDialog } from "./SettingsKeyDialog";
import { AllowedModelsSections, EffortField, EmployeeWhatsAppSection, KeyAndModelSection, ModelCostSection, ModelField, OrganizationLimitsSection, PlatformLimitsSections, PlatformSummary, SettingsColumns, SettingsKeyRow, WhatsAppAndRetentionSections, type SettingsEditing, type SettingsModels } from "./SettingsFormSections";
import { usePlatformSettingsTabs, useUsageLink } from "./settingsChrome";
import { editorGroups, editorOf, formSections, sectionOf, sectionWithError, type FormSection } from "./settingsSections";
import { usePrivateSettingsOperation } from "./usePrivateSettingsOperation";

const fieldMap: Record<string, keyof SettingsValues> = { mode: "mode", modelId: "modelId", defaultModelId: "modelId", effort: "effort", dailyMessageLimit: "dailyMessageLimit",
  monthlyBudget: "monthlyBudget", monthlyOrganizationBudget: "monthlyBudget", monthlyPersonalBudget: "monthlyPersonalBudget", allowedModelIds: "allowedModelIds", personalEnabled: "personalEnabled", employeeWhatsAppEnabled: "employeeWhatsAppEnabled", retentionDays: "retentionDays", keyAction: "keyAction", apiKey: "keyAction",
  maxReplyLength: "maxReplyLength", maxRepliesPerDay: "maxRepliesPerDay", maxFormOffersPerDay: "maxFormOffersPerDay",
  maxConcurrentTurnsPerOrganization: "maxConcurrentTurnsPerOrganization", maxConcurrentPlatformKeyTurns: "maxConcurrentPlatformKeyTurns" };
/// Cada falla del proveedor en su lugar (0064 §6 y §7, Asistente-Config-Org y Plat-Asistente-Config): la clave rechazada
/// o ilegible, en la clave; el modelo no aceptado, en el modelo; lo demás, en un aviso arriba. El back manda solo la que arregla
/// quien mira, según quién paga; un código que esta versión no conoce no se muestra.
const bandIssues: Readonly<Record<string, string>> = { "Assistant.Provider.Limited": "limited", "Assistant.Provider.Unavailable": "unavailable", "Assistant.Provider.PlatformUnavailable": "platformUnavailable" };
const keyIssues: Readonly<Record<string, string>> = { "Assistant.Provider.CredentialRejected": "credentialRejected", "Assistant.Provider.KeyUnreadable": "keyUnreadable" };
type SettingsOperation = { request: UpdateOrganizationAssistantSettingsRequest | UpdatePlatformAssistantSettingsRequest; values: SettingsValues; read: SettingsRead };
/// La señal del editor mientras su salida está frenada o en curso: ya cancelada, así nada nuevo se envía ni se adopta.
const cancelledOwner = AbortSignal.abort();
const formId = (section: FormSection) => `assistant-settings-${section}`;

export function AssistantSettingsEditor({ me, settings, loadError, reload }: {
  me: MeResponse; settings: SettingsRead; loadError: unknown; reload: () => Promise<SettingsRead | undefined>;
}) {
  const { t } = useTranslation(["assistant", "common", "enums"]); const client = useQueryClient(); const format = useFormat(); const { phone } = useAppChrome();
  const platform = "defaultModelId" in settings;
  const showWhatsAppLimits = platform && whatsappLimitFields.every(({ name }) => settings[name] != null);
  // KAN-708: una versión del back que todavía no los publica no los muestra ni los manda.
  const showTurnPlaces = platform && turnPlaceFields.every(({ name }) => settings[name] != null);
  // E2: el back dice si corresponde mostrarlo. Sin eso no se ve ni se manda, y se conserva lo que haya.
  const showEmployeeWhatsApp = !platform && settings.employeeWhatsAppAvailable === true;
  const scope = { access: me.access, tenantId: me.activeTenantId ?? null, userId: me.id };
  const settingsKey = assistantSettingsKey(scope);
  const navigation = useNavigation(); const location = useLocation();
  const [navigationOwner, setNavigationOwner] = useState(() => new AbortController());
  const [params] = useSearchParams();
  const updateQuery = useQueryUpdate(); const section = platform ? sectionOf(params) : "general";
  const editor = platform ? editorOf(params) : "form"; const formSection: FormSection = formSections.find((item) => item === section) ?? "general";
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
  const loadingModels = catalog.isFetching || hydrateSelection && savedModels.isPending;
  const schema = useMemo(() => settingsSchema(t, format, platform, showWhatsAppLimits, showTurnPlaces), [t, format, platform, showWhatsAppLimits, showTurnPlaces]);
  const { form, version, wrote, resetTo } = useEditForm({ read: settings, toValues: settingsValues, resolver: zodResolver(schema) });
  const values = useWatch({ control: form.control });
  const ownKey = !platform && values.mode === "OwnKey";
  const models = platform
    ? [...new Map([...catalog.knownItems, ...(savedModels.data ?? []), ...catalog.items].map((model) => [model.id, model])).values()]
    : ownKey ? settings.ownKeyModels : settings.platformKeyModels;
  const billingCurrency = platform ? settings.monthlyOrganizationBudget.currency : settings.monthlyBudget?.currency ?? models[0]?.inputPricePerMillion.currency;
  const [failure, setFailure] = useState<unknown>();
  const [keyDialog, setKeyDialog] = useState(false);
  /// Qué sección tiene que mostrar el primer campo por corregir.
  /// El diálogo de la clave se cierra por un error de la pantalla: el foco va al campo, no al botón que lo abrió.
  const keepFocus = useRef(false);
  const [attention, setAttention] = useState<{ section: FormSection } | null>(null);
  const [formEpoch, setFormEpoch] = useState(0);
  const budgetValid = useRef(true);
  const personalBudgetValid = useRef(true);
  const [modelDialog, setModelDialog] = useState<{ model?: AssistantModelPriceResponse; trigger: HTMLElement | null } | null>(null);
  const [addEmailOpen, setAddEmailOpen] = useState(false);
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
  /// Los campos con error en este momento, sin esperar al render que sigue.
  const invalidFields = () => (Object.keys(form.getValues()) as (keyof SettingsValues)[]).filter((name) => form.getFieldState(name).invalid);
  function fieldError(name: keyof SettingsValues, message: string) { form.setError(name, { type: "server", message }); reveal([name]); }
  /// Un campo por corregir puede estar en otra sección: guardar lleva a ella y le da el foco.
  function reveal(fields: readonly (keyof SettingsValues)[]) {
    const target = platform ? sectionWithError(fields, formSection) : "general";
    if (keyDialog) keepFocus.current = true;
    setKeyDialog(false); setAttention({ section: target });
    if (platform && target !== formSection) updateQuery({ tab: target === "general" ? undefined : target });
  }
  useEffect(() => {
    if (!attention || attention.section !== formSection) return;
    document.getElementById(formId(formSection))?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [attention, formSection]);

  function policyAllows(sent?: SettingsOperation) {
    const live = client.getQueryData<SettingsRead>(settingsKey);
    if (!live) return false;
    if ("defaultModelId" in live) return true;
    return (sent?.values.mode ?? form.getValues("mode")) !== "OwnKey" || (live.allowOwnKey && live.hasAlertRecipient);
  }
  const edit = useEditPage({ isDirty: form.formState.isDirty, error: failure, searchKeys: editorGroups, onSeeNew: () => { void seeNew(); }, onContinueEditing: () => { changed(); },
    // Cancela al dueño antes de que la guarda decida la salida y, en el mismo aviso, arma el que sigue dentro de la transición
    // del router: se pinta junto con el bloqueo o el cambio, nunca antes con la salida todavía sin frenar y la señal viva.
    onNavigationAttempt: () => { revision.current++; navigationOwner.abort(); startTransition(() => setNavigationOwner(new AbortController())); },
  });
  // El dueño nuevo rige recién al quedarse o al terminar el cambio de pestaña: mientras la salida está frenada o en curso,
  // el editor y su diálogo de modelos siguen cancelados (formularios.md).
  const leaving = edit.isBlocked || (navigation.state !== "idle" && leavesEditor(location, navigation.location, editorGroups));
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
        : { ...sent.read, mode: clean.mode, modelId: clean.modelId, effort: clean.effort, ...(clean.mode === "OwnKey" ? { dailyMessageLimit: clean.dailyMessageLimit!, monthlyBudget: clean.monthlyBudget } : {}),
          ...("employeeWhatsAppEnabled" in sent.request ? { employeeWhatsAppEnabled: clean.employeeWhatsAppEnabled } : {}), version: response.version };
      if (sent.request.keyAction !== "keep") { saved.hasKey = sent.request.keyAction === "replace"; saved.maskedKeySuffix = null; }
      setOwnRead((previous) => ({ replacedVersions: new Set([...(previous?.replacedVersions ?? []), sent.request.version!]), saved }));
      setFailure(undefined);
      toastSuccess(t("assistant:settings.saved"));
      void client.invalidateQueries({ queryKey: settingsKey });
      if (platform) {
        const operationsKey = assistantOperationsKey(scope);
        client.setQueryData<AssistantOperationsResponse>(operationsKey, (current) =>
          current && current.version === sent.request.version ? { ...current, version: response.version } : current);
        void client.invalidateQueries({ queryKey: operationsKey });
      }
      // El Inicio muestra los modelos, el cupo y el plazo que se acaban de guardar.
      void client.invalidateQueries({ queryKey: assistantStateQueryKey(scope) });
    },
    failure: (error) => {
      if (error instanceof ApiError && error.code === "Assistant.Settings.KeyRejected") {
        form.setError("keyAction", { type: "server", message: t("assistant:settings.validation.keyRejected") }); showKeyDialog(); return;
      }
      if (error instanceof ApiError) {
        // Eligió la suya y nunca cargó una: se pide ahora, con lo demás ya elegido.
        if (error.code === "Assistant.Settings.NotConfigured" && ownKey) { showKeyDialog(); return; }
        if (error.code === "Assistant.Settings.AlertRecipientRequired") { form.setError("mode", { type: "alertRecipient", message: t("assistant:settings.recipientRequired", { organization: activeOrganization(me)?.name }) }); reveal(["mode"]); return; }
        if (error.code === "Assistant.Model.NotAllowed") { fieldError("modelId", t("assistant:settings.validation.model")); return; }
        if (applyApiErrorToForm(error, form.setError, fieldMap)) { reveal(invalidFields()); return; }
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
    changed(); adoptRead(settings); resetFields();
  }
  const previousEditor = useRef(editor);
  const discardForEditor = useEffectEvent(discard);
  useEffect(() => {
    if (previousEditor.current !== editor) { previousEditor.current = editor; discardForEditor(); }
  }, [editor]);
  async function seeNew() {
    changed(); const at = revision.current;
    const fresh = await reload();
    if (!eligible() || at !== revision.current || !fresh) return;
    adoptRead(fresh); resetFields();
  }
  function isCurrencySupported(budgetValue: SettingsValues["monthlyBudget"]): boolean {
    return !budgetValue || (budgetValue.currency === billingCurrency && !format.isLoading && format.referenceData.currencies.some((currency) => currency.isEnabled && currency.code === budgetValue.currency));
  }
  /// El diálogo guarda la configuración entera: antes de pedir la clave, lo demás tiene que estar bien.
  async function openKey() {
    changed("keyAction");
    if (await form.trigger()) showKeyDialog(); else reveal(invalidFields());
  }
  function showKeyDialog() { keepFocus.current = false; setKeyDialog(true); }
  function closeKey() { changed("keyAction"); form.setValue("keyAction", "keep", { shouldDirty: true }); setKeyDialog(false); }
  function submit(event: FormEvent<HTMLFormElement>) {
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
      const efforts = models.find((model) => model.id === sent.modelId)?.technical?.efforts;
      if (efforts && !efforts.includes(sent.effort)) { fieldError("effort", t("assistant:settings.effortUnavailable")); return; }
      if (platform && sent.allowedModelIds.some((id) => !models.some((model) => model.id === id && model.isActive))) { fieldError("allowedModelIds", t("assistant:settings.validation.model")); return; }
      if ((platform || ownKey) && !isCurrencySupported(sent.monthlyBudget)) {
        fieldError("monthlyBudget", t("assistant:settings.validation.money")); return;
      }
      if (platform && !isCurrencySupported(sent.monthlyPersonalBudget)) {
        fieldError("monthlyPersonalBudget", t("assistant:settings.validation.money")); return;
      }
      const usesKey = platform || ownKey;
      const keyAction = usesKey && keyDialog ? "replace" : "keep";
      const apiKey = keyDialog ? password.current?.value : undefined;
      if (keyAction === "replace" && (!apiKey?.trim() || apiKey.length > assistantKeyMaxLength)) {
        form.setError("keyAction", { type: "server", message: t("assistant:settings.validation.key") }); return;
      }
      // Una clave escrita que no llegó a guardarse no se da por guardada: se vuelve a pedir, o se cancela en el diálogo.
      if (usesKey && keyAction === "keep" && sent.keyAction === "replace") {
        form.setError("keyAction", { type: "server", message: t("assistant:settings.validation.keyNotSaved") }); showKeyDialog(); return;
      }
      if (usesKey && !savedHasKey && keyAction === "keep") { showKeyDialog(); return; }
      const request: SettingsOperation["request"] = platform
        ? { defaultModelId: sent.modelId, allowedModelIds: [...sent.allowedModelIds], effort: sent.effort, dailyMessageLimit: sent.dailyMessageLimit, monthlyOrganizationBudget: sent.monthlyBudget, monthlyPersonalBudget: sent.monthlyPersonalBudget, personalEnabled: sent.personalEnabled, retentionDays: sent.retentionDays,
          ...(showWhatsAppLimits ? whatsAppMaximums(sent) : {}), ...(showTurnPlaces ? turnPlaces(sent) : {}), keyAction, apiKey, version }
        : { mode: sent.mode, modelId: sent.modelId, effort: sent.effort, ...(sent.mode === "OwnKey" ? { dailyMessageLimit: sent.dailyMessageLimit, monthlyBudget: sent.monthlyBudget } : {}),
          ...(showEmployeeWhatsApp ? { employeeWhatsAppEnabled: sent.employeeWhatsAppEnabled } : {}), keyAction, apiKey, version };
      // Congela también la metadata confirmada (hasKey/suffix) de la versión editada.
      sendSettings({ request, values: sent, read: ownSaved && ownSaved.version === version ? ownSaved : settings });
      setKeyDialog(false);
    }, (invalid) => reveal(Object.keys(invalid) as (keyof SettingsValues)[]))(event);
  }
  const errors = form.formState.errors;
  const organization = activeOrganization(me)?.name;
  const editing: SettingsEditing = { form, values: values as Partial<SettingsValues>, epoch: formEpoch, changed, currency: billingCurrency,
    onBudgetValidity: (field, valid) => { (field === "monthlyBudget" ? budgetValid : personalBudgetValid).current = valid; } };
  const modelSource: SettingsModels = { options: platform ? catalog.items : models, known: models, nameless: namelessModel(t, loadingModels, catalogError), remote: platform ? catalog.remote : undefined };
  const keyLabel = t(platform ? "assistant:settings.platformKey" : "assistant:settings.key");
  const newKey = modeChanged || paused || !savedHasKey;
  const keyRow = platform || ownKey ? <SettingsKeyRow label={keyLabel} saved={!newKey} onOpen={() => { void openKey(); }}
    value={!newKey ? t("assistant:settings.maskedKey", { suffix: settings.maskedKeySuffix ?? "" }) : t(modeChanged ? "assistant:settings.keyReused" : "assistant:settings.unconfigured")}
    issue={keyIssue && !newKey ? t(`assistant:settings.issues.${keyIssue}`) : undefined} error={keyDialog || pending ? undefined : errors.keyAction?.message ?? (values.keyAction === "replace" ? t("assistant:settings.validation.keyNotSaved") : undefined)} /> : null;
  const providerField = paused ? <FormField label={t("assistant:settings.provider")}><Picker value={provider || null} placeholder={t("assistant:settings.selectProvider")}
    options={[{ value: "Anthropic", label: t("enums:AssistantProvider.Anthropic") }]} onChange={(value) => { if (value === provider) return; changed(); setProvider(value); }} />
  </FormField> : <ReadOnlyField label={t("assistant:settings.provider")}>{t("enums:AssistantProvider.Anthropic")}</ReadOnlyField>;
  const banner = <>
    {edit.banner}{bandIssue ? <Banner tone={paused ? "warning" : "danger"} role="status" className="max-md:mx-3 max-md:mt-3">{t(`assistant:settings.issues.${bandIssue}`)}</Banner> : null}
    {loadError ? <div className="max-md:mx-3 max-md:mt-3"><FormError message={apiErrorMessage(loadError, t)} /></div> : null}{edit.formError}
  </>;
  const sectionForm = (target: FormSection, content: ReactNode) => <form id={formId(target)} autoComplete="off" noValidate
    aria-label={platform ? t(`assistant:settings.sections.${target}`) : t("assistant:settings.pageTitle")} onSubmit={submit} className="flex flex-col gap-3.5">{content}</form>;

  /// F047: qué cambia con cada opción, y el aviso al volver a la compartida.
  const modeField = platform ? null : settings.allowOwnKey || ownKey ? <div>
    <FormField label={t("assistant:settings.mode")} error={errors.mode?.message}>
      <Picker value={values.mode ?? null}
        options={(["PlatformKey", "OwnKey"] as const).map((mode) => ({ value: mode, label: t(`assistant:settings.modeLabels.${mode}`), description: t(`assistant:settings.modeHelp.${mode}`),
          disabledReason: mode === "OwnKey" && !settings.allowOwnKey ? t("assistant:settings.ownKeyUnavailable", { organization }) : undefined }))}
        onChange={(mode) => { if (mode === values.mode) return; changed("mode"); form.setValue("mode", mode as SettingsValues["mode"], { shouldDirty: true }); }} />
    </FormField>
    {ownKey && (!settings.hasAlertRecipient || errors.mode?.type === "alertRecipient") ? <>{!errors.mode ? <p role="alert" className="mt-1 text-[0.8125rem] text-[var(--peligro)]">{t("assistant:settings.recipientRequired", { organization })}</p> : null}<Button type="button" variant="link" onClick={() => setAddEmailOpen(true)}>{t("assistant:settings.addEmail")}</Button></> : null}
    {values.mode ? <p className="mt-1.5 text-[0.8125rem] text-[var(--t2)]">{t(modeChanged && !ownKey ? "assistant:settings.backToShared" : `assistant:settings.modeHelp.${values.mode}`)}</p> : null}
  </div> : <div><ReadOnlyField label={t("assistant:settings.mode")}>{t("assistant:settings.modeLabels.PlatformKey")}</ReadOnlyField>
    <p className="mt-1.5 text-[0.8125rem] text-[var(--t2)]">{t("assistant:settings.ownKeyUnavailable", { organization })}</p></div>;

  const organizationForm = platform ? null : sectionForm("general", <>{showEmployeeWhatsApp ? <EmployeeWhatsAppSection editing={editing} /> : null}<SettingsColumns>
    <KeyAndModelSection>{modeField}{providerField}{keyRow}
      <ModelField editing={editing} models={modelSource} label={t("assistant:settings.model")} issue={modelIssue} />
      <EffortField editing={editing} models={modelSource} />
    </KeyAndModelSection>
    <div className="flex flex-col gap-3.5">
      <OrganizationLimitsSection editing={editing} settings={settings} editable={ownKey} pendingShared={modeChanged} />
      <ModelCostSection model={models.find((model) => model.id === values.modelId)} />
    </div>
  </SettingsColumns></>);
  const openSection = (target: FormSection) => updateQuery({ tab: target === "general" ? undefined : target });
  const tabs = usePlatformSettingsTabs(section, platform ? {
    general: sectionForm("general", <SettingsColumns><KeyAndModelSection>{providerField}{keyRow}</KeyAndModelSection>
      <PlatformSummary editing={editing} models={modelSource} modelIssue={modelIssue} onOpen={openSection} /></SettingsColumns>),
    allowed: sectionForm("allowed", <AllowedModelsSections editing={editing} models={modelSource} issue={modelIssue}
      loading={loadingModels} error={catalogError}
      onRetry={() => { if (catalog.isError) void catalog.refetch(); if (savedModels.isError) void savedModels.refetch(); }} />),
    limits: sectionForm("limits", <PlatformLimitsSections editing={editing} showTurnPlaces={showTurnPlaces} />),
    retention: sectionForm("retention", <WhatsAppAndRetentionSections editing={editing} showWhatsAppLimits={showWhatsAppLimits} />),
    catalog: <ModelCatalog scope={scope} addInBand onEdit={(model, trigger) => setModelDialog({ model, trigger })} onAdd={(trigger) => setModelDialog({ trigger })} />,
  } : {}, editor === "form");
  const usage = useUsageLink(me);
  const add = <AddModelButton onAdd={(trigger) => setModelDialog({ trigger })} />;
  const inCatalog = editor === "catalog";
  const actions = inCatalog ? phone ? undefined : add
    : <><Button type="button" variant="outline" onClick={discard}>{t("assistant:settings.discard")}</Button><Button type="submit" form={formId(formSection)} disabled={!form.formState.isDirty} pending={pending} pendingLabel={t("assistant:settings.saving")}>{t("assistant:settings.save")}</Button></>;
  return <>
    <Page title={t("assistant:settings.pageTitle")} summary={platform ? t("assistant:settings.platformScope") : t("assistant:settings.organizationScope", { organization })}
      cover={{ leading: <Settings2 className="size-5" />, phoneAction: inCatalog ? add : usage.phoneAction }} barAction={inCatalog ? undefined : usage.barAction} footerActions={!inCatalog}
      phoneSubtitle={t("assistant:title")} backTo={phone ? { to: platform ? "/plataforma/mas" : "/mas", label: t("assistant:settings.back") } : undefined}
      banner={banner} actions={actions} phoneBody="gray" tabs={platform ? tabs : undefined}>{organizationForm}</Page>
    {edit.leaveDialog}
    {keyDialog ? <SettingsKeyDialog label={keyLabel} replacing={!newKey} password={password} error={errors.keyAction?.message} keepFocus={keepFocus} onSubmit={submit} onClose={closeKey}
      onTyped={() => { changed("keyAction", false); form.setValue("keyAction", "replace", { shouldDirty: true }); }} /> : null}
    {addEmailOpen ? <AddLoginMethodDialog open onOpenChange={setAddEmailOpen} onComplete={() => { void client.invalidateQueries({ queryKey: settingsKey }); }} /> : null}
    {modelDialog && platform ? <ModelEditorDialog scope={scope} cancellationSignal={cancellationSignal} model={modelDialog.model} currency={settings.monthlyOrganizationBudget.currency} trigger={modelDialog.trigger} onClose={() => setModelDialog(null)} /> : null}
  </>;
}
