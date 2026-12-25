import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useWatch } from "react-hook-form";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AudioLines, Boxes, Settings2, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import { validationConstraints } from "@/shared/api/generated/validation";
import type { MeResponse } from "@/shared/api/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Banner } from "@/shared/ui/Banner";
import { useFormat } from "@/shared/format/useFormat";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { Page } from "@/shared/ui/Page";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Section, SectionFields } from "@/shared/ui/Section";
import { FormField } from "@/shared/ui/FormField";
import { Surface } from "@/shared/ui/Surface";
import { Input } from "@/shared/ui/input";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { Picker } from "@/shared/ui/Picker";
import { Button } from "@/shared/ui/button";
import { toastSuccess } from "@/shared/ui/sonner";
import { assistantModelOptions, assistantModelsRoot, fetchSavedAssistantModels, isSpeechModel } from "../api/models";
import { assistantOperationsKey, fetchAssistantOperations, updateAssistantOperations, type AssistantOperationsResponse, type UpdateAssistantOperations } from "../api/operations";
import { assistantSettingsKey } from "../api/settings";
import type { AssistantModelPriceResponse, PlatformAssistantSettingsResponse } from "../api/types";
import { ModelsLoadError } from "./SettingsFormSections";
import { integerRangeMessage, namelessModel } from "./settingsForm";
import { usePlatformSettingsTabs, useUsageLink } from "./settingsChrome";
import { editorGroups } from "./settingsSections";
import { usePrivateSettingsOperation } from "./usePrivateSettingsOperation";

const numericFields = ["turnTimeoutSeconds", "providerTimeoutSeconds", "uploadConcurrencyLimit", "uploadQueueLimit", "uploadQueuePerOrganization", "uploadBodyTimeoutSeconds"] as const;
const constraints = validationConstraints.UpdateAssistantOperationsHttpRequest;
/** Los rangos que publica el contrato. */
const boundsOf = (name: (typeof numericFields)[number]) => constraints[name];
const fieldHelp = { turnTimeoutSeconds: "operations.turnTimeoutHelp" } as const;
const modelFields = ["authoringModelId", "channelModelId", "documentModelId"] as const;
const evaluatedFields = { authoringModelId: "evaluatedAuthoringModelId", channelModelId: "evaluatedChannelModelId", documentModelId: "evaluatedDocumentModelId" } as const;
/** Preparar formularios escribe respuestas largas: el back exige esta salida mínima (AuthoringMaxOutputTokens). */
const authoringOutputTokens = 8192;
/** Lo que viaja en el encabezado: visible y sin espacios. */
const keyPattern = /^[!-~]+$/u;
const serverFields = { reason: "reason", speechApiKey: "speechApiKey", speechModel: "speechModel", authoringModelId: "authoringModelId", channelModelId: "channelModelId", documentModelId: "documentModelId",
  turnTimeoutSeconds: "turnTimeoutSeconds", providerTimeoutSeconds: "providerTimeoutSeconds", uploadConcurrencyLimit: "uploadConcurrencyLimit", uploadQueueLimit: "uploadQueueLimit",
  uploadQueuePerOrganization: "uploadQueuePerOrganization", uploadBodyTimeoutSeconds: "uploadBodyTimeoutSeconds" } as const;
type Field = keyof typeof serverFields;
const defaults = (read: AssistantOperationsResponse) => ({ ...read, reason: "", speechKeyAction: "keep" as const as UpdateAssistantOperations["speechKeyAction"], speechApiKey: null as string | null });

export function AssistantOperationsPage({ me }: { me: MeResponse }) {
  const { t } = useTranslation("assistant");
  const queryKey = assistantOperationsKey({ userId: me.id, access: me.access, tenantId: me.activeTenantId ?? null });
  const query = useQuery({ queryKey, queryFn: ({ signal }) => fetchAssistantOperations(signal), meta: { silent: true, blocksView: true } });
  if (query.isError && !query.data) return <LoadErrorPage onRetry={() => { void query.refetch(); }} />;
  if (!query.data) return <Page title={t("settings.pageTitle")}><p role="status">{t("loading")}</p></Page>;
  return <OperationsEditor me={me} read={query.data} queryKey={queryKey} />;
}
function OperationsEditor({ me, read, queryKey }: { me: MeResponse; read: AssistantOperationsResponse; queryKey: readonly unknown[] }) {
  const { t } = useTranslation("assistant"); const format = useFormat(); const client = useQueryClient(); const { phone } = useAppChrome();
  const scope = { access: me.access, tenantId: me.activeTenantId ?? null, userId: me.id };
  const models = useResourceOptions(assistantModelOptions(scope), true);
  const saved = [...modelFields.map((name) => read[name]), read.speechModel].filter((value): value is string => !!value);
  const savedModels = useQuery({ queryKey: [...assistantModelsRoot(scope), "operations-saved", saved],
    queryFn: ({ signal }) => fetchSavedAssistantModels(client, scope, saved, models.items, signal), enabled: models.data !== undefined && saved.length > 0, meta: { silent: true } });
  const knownModels = [...new Map([...models.knownItems, ...(savedModels.data ?? []), ...models.items].map((model) => [model.id, model])).values()];
  const modelsError = models.error ?? savedModels.error;
  const nameless = namelessModel(t, models.isFetching || models.data !== undefined && saved.length > 0 && savedModels.isPending, modelsError);
  const [failure, setFailure] = useState<unknown>();
  const [advanced, setAdvanced] = useState(false);
  /// Un error adentro de «Ajustes avanzados» los abre y lleva el foco al primer campo por corregir.
  const [attention, setAttention] = useState(0);
  const formElement = useRef<HTMLFormElement>(null);
  useEffect(() => { if (attention) formElement.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [attention]);
  const [owner] = useState(() => new AbortController());
  /// Al reiniciar, los campos numéricos sueltan también lo que quedó a medio escribir.
  const [epoch, setEpoch] = useState(0);
  const { form, version, resetTo } = useEditForm({ read, toValues: defaults });
  function adopt(next: AssistantOperationsResponse) { resetTo(next); setFailure(undefined); setEpoch((count) => count + 1); }
  /// Lleva al primer campo por corregir, y abre «Ajustes avanzados» si está ahí.
  function reveal(fields: readonly string[]) { if (numericFields.some((name) => fields.includes(name))) setAdvanced(true); setAttention((count) => count + 1); }
  const keyAction = useWatch({ control: form.control, name: "speechKeyAction" });
  const edit = useEditPage({ isDirty: form.formState.isDirty, error: failure, searchKeys: editorGroups,
    onSeeNew: () => { void client.fetchQuery({ queryKey, queryFn: ({ signal }) => fetchAssistantOperations(signal), staleTime: 0 }).then(adopt, setFailure); },
    onContinueEditing: () => setFailure(undefined), onNavigationAttempt: () => abandon(),
  });
  const { password, pending, submit: send, abandon } = usePrivateSettingsOperation<UpdateAssistantOperations>({ scope, cancellationSignal: edit.isBlocked ? AbortSignal.abort() : owner.signal,
    queryRoot: queryKey, allowed: () => edit.canAct(),
    execute: (body, key, signal) => updateAssistantOperations(body, key, signal),
    success: (sent, response) => {
      client.setQueryData(queryKey, response); adopt(response as AssistantOperationsResponse);
      // Ambas pestañas editan la misma fila. Solo se adelanta una base que coincide con la escritura propia.
      client.setQueryData<PlatformAssistantSettingsResponse>(assistantSettingsKey(scope), (current) =>
        current?.version === sent.version ? { ...current, version: response.version } : current);
      void client.invalidateQueries({ queryKey: assistantSettingsKey(scope) });
      toastSuccess(t("operations.saved"));
    },
    failure: (error) => {
      const lostKey = form.getValues("speechKeyAction") === "replace";
      const handled = error instanceof ApiError && applyApiErrorToForm<Field>(error, form.setError, serverFields);
      // La clave no se conserva: si el envío falló, el campo queda vacío y lo dice.
      if (lostKey && !form.getFieldState("speechApiKey").invalid) form.setError("speechApiKey", { type: "server", message: t("settings.validation.keyNotSaved") });
      if (handled) reveal((Object.keys(serverFields) as Field[]).filter((name) => form.getFieldState(name).invalid)); else setFailure(error);
    },
  });
  /// Un modelo guardado que se dio de baja, o que ya no admite la tarea, se ve y se pide cambiar.
  const supports = (name: (typeof modelFields)[number], model: AssistantModelPriceResponse) => model.isActive && model.provider === "Anthropic"
    && !!model.technical?.supportsText && model.technical.supportsTools && model.technical.supportsAdaptiveThinking
    && (name !== "authoringModelId" || (model.technical.maxOutputTokens ?? 0) >= authoringOutputTokens);
  const unavailable = (name: (typeof modelFields)[number], id: string | null) => { const model = knownModels.find((item) => item.id === id); return !!model && !supports(name, model); };
  const submit = (event: FormEvent<HTMLFormElement>) => form.handleSubmit((values) => {
    setFailure(undefined);
    const typedKey = password.current?.value ?? "";
    if (values.speechKeyAction === "replace" && !keyPattern.test(typedKey)) {
      form.setError("speechApiKey", { type: "validate", message: t("operations.keyInvalid") }); reveal([]); return;
    }
    send({ version, reason: values.reason.trim(), speechKeyAction: values.speechKeyAction,
      speechApiKey: values.speechKeyAction === "replace" ? typedKey : null,
      speechModel: values.speechModel, authoringModelId: values.authoringModelId, channelModelId: values.channelModelId, documentModelId: values.documentModelId,
      turnTimeoutSeconds: values.turnTimeoutSeconds, providerTimeoutSeconds: values.providerTimeoutSeconds,
      uploadConcurrencyLimit: values.uploadConcurrencyLimit, uploadQueueLimit: values.uploadQueueLimit,
      uploadQueuePerOrganization: values.uploadQueuePerOrganization, uploadBodyTimeoutSeconds: values.uploadBodyTimeoutSeconds });
  }, (invalid) => reveal(Object.keys(invalid)))(event);
  /// Se puede elegir cualquier modelo compatible: el que no pasó los casos de evaluación de la tarea lo dice (enmienda de las ADR 0054 y 0057).
  const isEvaluated = (name: (typeof modelFields)[number], id: string) => read[evaluatedFields[name]] === id;
  const optionsFor = (name: (typeof modelFields)[number]) => knownModels.filter((model) => supports(name, model))
    .map((model) => ({ value: model.id, label: model.name, description: isEvaluated(name, model.id) ? undefined : t("operations.unevaluated") }));
  const errors = form.formState.errors;
  const speechOptions = knownModels.filter((model) => model.isActive && model.provider === "OpenAI" && model.technical && !model.technical.supportsText)
    .map((model) => ({ value: model.providerModelId, label: model.name }));
  const content = <form ref={formElement} id="assistant-operations" autoComplete="off" noValidate aria-label={t("operations.title")} onSubmit={(event) => { void submit(event); }}>
    {/* Mientras guarda no se edita: lo escrito en ese momento se perdería al llegar la respuesta. */}
    <fieldset disabled={pending} className="flex min-w-0 flex-col gap-3.5 max-md:mx-3 max-md:mt-3">
    {read.hasStoredPolicy ? <p className="text-[0.8125rem] text-[var(--t2)]">{t("operations.help")}</p> : <Banner tone="info">{t("operations.firstSave")}</Banner>}
    <div className="grid items-start gap-3.5 lg:grid-cols-2">
      <Section headingIcon={<Boxes className="size-4" />} title={t("operations.models")} help={t("operations.inheritanceHelp")} phone="inset"><SectionFields className="flex flex-col gap-3.5">
        {modelFields.map((name) => <Controller key={name} name={name} control={form.control} rules={{ validate: (value) => !unavailable(name, value) || t("operations.modelUnavailable") }}
          render={({ field, fieldState }) => <FormField label={t(`operations.${name}`)} help={name === "channelModelId" ? t("operations.channelHelp") : undefined}
            error={fieldState.error?.message ?? (unavailable(name, field.value) ? t("operations.modelUnavailable") : undefined)}
            warning={field.value && !isEvaluated(name, field.value) ? t("operations.unevaluatedNotice") : undefined}>
          <Picker value={field.value ?? "none"} placeholder={t("operations.inherit")} remote={models.remote}
            selectedOptions={field.value ? [{ value: field.value, label: knownModels.find((model) => model.id === field.value)?.name ?? nameless }] : undefined}
            options={[{ value: "none", label: t("operations.inherit"), description: t("operations.inheritNotice") }, ...optionsFor(name)]} onChange={(next) => field.onChange(next === "none" ? null : next)} />
        </FormField>} />)}
        <ModelsLoadError error={modelsError} onRetry={() => { if (models.isError) void models.refetch(); if (savedModels.isError) void savedModels.refetch(); }} />
      </SectionFields></Section>
      <Section headingIcon={<AudioLines className="size-4" />} title={t("operations.speech")} phone="inset"><SectionFields className="flex flex-col gap-3.5">
        <Controller name="speechModel" control={form.control} render={({ field }) => <FormField label={t("operations.speechModel")} help={t("operations.speechModelHelp")} error={errors.speechModel?.message}><Picker value={field.value} remote={models.remote} placeholder={t("operations.unselected")}
          selectedOptions={field.value ? [{ value: field.value, label: knownModels.find((model) => isSpeechModel(model, field.value))?.name ?? nameless }] : undefined}
          options={speechOptions} onChange={(value) => { form.clearErrors("speechModel"); field.onChange(value); }} /></FormField>} />
        <Controller name="speechKeyAction" control={form.control} render={({ field }) => <FormField label={t("operations.speechKeyAction")}><Picker value={field.value} onChange={field.onChange}
          options={read.hasSpeechKey ? [{ value: "keep", label: t("operations.Keep") }, { value: "replace", label: t("operations.Replace") }, { value: "clear", label: t("operations.Remove") }]
            : [{ value: "keep", label: t("operations.noKeyChange") }, { value: "replace", label: t("operations.addKey") }]} /></FormField>} />
        <p className="text-[0.8125rem] text-[var(--t2)]">{read.hasSpeechKey ? `${t("operations.keyPresent")} · ••••${read.maskedSpeechKeySuffix ?? ""}` : t("operations.keyAbsent")}</p>
        {read.isSpeechKeyUnreadable && keyAction === "keep" ? <Banner tone="danger">{t("operations.keyUnreadable")}</Banner> : null}
        {keyAction === "replace" ? <FormField label={t("operations.speechApiKey")} help={t("operations.keyNotTested")} error={errors.speechApiKey?.message} required><Input ref={password} type="password" autoComplete="new-password" maxLength={constraints.speechApiKey.maxLength}
          onChange={() => { form.clearErrors("speechApiKey"); form.setValue("speechApiKey", null, { shouldDirty: true }); }} /></FormField> : null}
      </SectionFields></Section>
    </div>
    {/* Siempre montados: lo que se escribió sigue ahí al plegar, y un error adentro los vuelve a abrir. */}
    <Section headingIcon={<SlidersHorizontal className="size-4" />} title={t("operations.advanced")} phone="inset"
      tools={<Button type="button" variant="link" className="max-md:min-h-11" aria-expanded={advanced} aria-controls="assistant-operations-advanced" onClick={() => setAdvanced((open) => !open)}>{t(advanced ? "operations.hideAdvanced" : "operations.showAdvanced")}</Button>}>
      <div id="assistant-operations-advanced" hidden={!advanced}><SectionFields className="grid gap-3.5 md:grid-cols-2 md:gap-x-5">
        {numericFields.map((name) => <Controller key={`${name}-${epoch}`} name={name} control={form.control} rules={{ validate: (value) => {
          const { minimum, maximum } = boundsOf(name);
          if (!Number.isInteger(value) || value < minimum || value > maximum) return integerRangeMessage(t, format, boundsOf(name));
          return (name !== "providerTimeoutSeconds" || value <= form.getValues("turnTimeoutSeconds"))
            && (name !== "uploadQueuePerOrganization" || form.getValues("uploadQueueLimit") === 0 || value <= form.getValues("uploadQueueLimit")) || t("operations.invalid");
        } }} render={({ field, fieldState }) => <FormField label={t(`operations.${name}`)} error={fieldState.error?.message}
          help={`${name in fieldHelp ? `${t(fieldHelp[name as keyof typeof fieldHelp])} ` : ""}${t("operations.range", { minimum: format.formatQuantity(boundsOf(name).minimum), maximum: format.formatQuantity(boundsOf(name).maximum) })}`} required>
          <NumberField value={field.value} onChange={field.onChange} /></FormField>} />)}
      </SectionFields></div>
      {advanced ? null : <SectionFields><p className="text-[0.8125rem] text-[var(--t2)]">{t("operations.advancedHelp")}</p></SectionFields>}
    </Section>
    <Surface className="rounded-2xl p-4 md:px-5">
      <FormField label={t("operations.reason")} help={t("operations.reasonHelp")} error={errors.reason?.message} required><Input maxLength={constraints.reason.maxLength} {...form.register("reason", { validate: (value) => value.trim() !== "" || t("operations.reasonRequired") })} /></FormField>
    </Surface>
    </fieldset>
  </form>;
  const tabs = usePlatformSettingsTabs("operations", { operations: content });
  const usage = useUsageLink(me);
  return <><Page title={t("settings.pageTitle")} summary={t("settings.platformScope")} cover={{ leading: <Settings2 className="size-5" />, phoneAction: usage.phoneAction }} barAction={usage.barAction} footerActions phoneBody="gray"
    phoneSubtitle={t("title")} backTo={phone ? { to: "/plataforma/mas", label: t("settings.back") } : undefined} banner={<>{edit.banner}{edit.formError}</>}
    actions={<><Button type="button" variant="outline" onClick={() => { abandon(); adopt(read); }}>{t("settings.discard")}</Button><Button type="submit" form="assistant-operations" pending={pending} disabled={!form.formState.isDirty}>{t("settings.save")}</Button></>}
    tabs={tabs} />{edit.leaveDialog}</>;
}
