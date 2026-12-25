import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useWatch, type FieldErrors, type FieldPath } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toastSuccess } from "@/shared/ui/sonner";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage } from "@/shared/api/errorMessage";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import type { AssistantModelPriceResponse, CreateAssistantModelRequest, UpdateAssistantModelRequest } from "@/modules/assistant/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { useDialogFailure } from "@/shared/hooks/useDialogFailure";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { MoneyField } from "@/shared/ui/fields/MoneyField";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { assistantStateQueryKey, type AssistantScope } from "../api/assistant";
import { assistantModelsRoot, createAssistantModel, updateAssistantModel } from "../api/models";
import { firstModelPart, isLongContextField, modelErrorFields, modelFormSchema, modelFormValues, modelPartOf, modelParts, modelTokensRange, type ModelFormOutput, type ModelFormValues, type ModelPart } from "./modelForm";
import { ModelCapabilityFields, ModelLimitFields } from "./ModelTechnicalFields";
import { assistantModelNameMaxLength, assistantProviderModelIdMaxLength, integerRangeMessage } from "./settingsForm";
import { usePrivateSettingsOperation } from "./usePrivateSettingsOperation";

/// Lo que comprueba «Siguiente» antes de pasar de parte, en un alta.
const partFields: Readonly<Record<Exclude<ModelPart, "limits">, readonly FieldPath<ModelFormValues>[]>> = {
  model: ["name", "providerModelId", "inputPricePerMillion", "outputPricePerMillion"],
  capabilities: ["technical.efforts"],
};
const partLabels = { model: "assistant:settings.model", capabilities: "assistant:settings.technical.capabilities", limits: "assistant:settings.technical.limits" } as const;
function errorPaths(errors: FieldErrors | undefined, prefix = ""): string[] {
  if (!errors) return [];
  return Object.entries(errors).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (!value || typeof value !== "object" || key === "ref") return [];
    return "message" in value ? [path] : errorPaths(value as FieldErrors, path);
  });
}
const anyDirty = (dirty: unknown): boolean => dirty === true || (typeof dirty === "object" && dirty !== null && Object.values(dirty).some(anyDirty));

/// El diálogo de un modelo en tres partes, el mismo para agregar y editar (F063 a F065; V2G-Editor, V2G-Capacidades y
/// V2G-Tokens, con sus M-). Las partes que no se ven quedan montadas y ocultas: un texto a medio escribir no se pierde al ir
/// y volver. Un error lleva a su parte y a su campo.
export function ModelEditorDialog({ scope, cancellationSignal, model, currency, trigger, onClose }: {
  scope: AssistantScope; cancellationSignal: AbortSignal; model?: AssistantModelPriceResponse; currency: string; trigger: HTMLElement | null; onClose: () => void;
}) {
  const { t } = useTranslation(["assistant", "common", "enums"]); const client = useQueryClient(); const format = useFormat();
  const restoreFocus = useRestoreFocusOnClose(true, trigger);
  const provider = model?.provider ?? "Anthropic";
  const { failure, clear: clearFailure, fail, close: closeDialog, closeSucceeded } = useDialogFailure(onClose, assistantModelsRoot(scope));
  const [part, setPart] = useState<ModelPart>("model");
  const content = useRef<HTMLFormElement>(null);
  /// Qué enfocar cuando la parte nueva ya se ve: el primer campo con error o la parte elegida.
  const [focusRequest, setFocusRequest] = useState<{ to: "error" | "part" } | null>(null);
  const focused = useRef<typeof focusRequest>(null);
  const [invalidFields, setInvalidFields] = useState<ReadonlySet<FieldPath<ModelFormValues>>>(new Set());
  const schema = useMemo(() => modelFormSchema(t, format), [t, format]);
  const { form, version, wrote } = useEditForm<AssistantModelPriceResponse | undefined, ModelFormValues, ModelFormOutput>({
    read: model, resolver: zodResolver(schema), toValues: modelFormValues, shouldFocusError: false });
  const longContext = useWatch({ control: form.control, name: "technical.longContext.enabled" });
  // Lo que quedó escrito con «Contexto largo» apagado no se valida, no viaja y no cuenta como cambio.
  const unreadable = [...invalidFields].filter((field) => longContext || !isLongContextField(field));
  useEffect(() => {
    if (!focusRequest || focused.current === focusRequest) return;
    const target = content.current?.querySelector<HTMLElement>(focusRequest.to === "part" ? '[data-slot="segmented"] [aria-pressed="true"]'
      : '[data-part]:not([hidden]) :is([aria-invalid="true"], [data-invalid] [role="checkbox"])');
    if (!target) return;
    focused.current = focusRequest; target.focus();
  });
  function goTo(next: ModelPart, to: "error" | "part") { setPart(next); setFocusRequest({ to }); }
  function goToFirst(fields: readonly string[]) {
    const first = firstModelPart(fields);
    if (first) goTo(first, "error");
  }
  const operation = usePrivateSettingsOperation<CreateAssistantModelRequest | UpdateAssistantModelRequest>({ scope, cancellationSignal, queryRoot: assistantModelsRoot(scope), allowed: () => true,
    execute: (body, key, signal) => model ? updateAssistantModel(model.id, body, signal) : createAssistantModel(body, key, signal),
    success: (body, response) => {
      if (model) wrote((body as UpdateAssistantModelRequest).version!, response.version, undefined);
      toastSuccess(t("assistant:settings.modelSaved")); closeSucceeded(); void client.invalidateQueries({ queryKey: assistantModelsRoot(scope) });
      // El Inicio nombra los modelos que se pueden elegir: un nombre nuevo se ve al volver.
      void client.invalidateQueries({ queryKey: assistantStateQueryKey(scope) });
    },
    failure: (error) => {
      if (error instanceof ApiError) {
        const fields = modelErrorFields();
        const placed = applyApiErrorToForm<FieldPath<ModelFormValues>>(error, form.setError, fields);
        goToFirst(Object.keys(error.errors ?? {}).filter((field) => Object.hasOwn(fields, field)));
        if (placed) return;
      }
      fail(error);
    },
  });
  function close() { operation.abandon(); closeDialog(); }
  function changed() { setFocusRequest(null); operation.abandon(); clearFailure(); form.clearErrors(); }
  function validity(name: FieldPath<ModelFormValues>, valid: boolean) {
    setInvalidFields((previous) => {
      const next = new Set(previous);
      if (valid) next.delete(name); else next.add(name);
      return next;
    });
  }
  /// Un texto que no se pudo leer como número o tarifa queda marcado en su campo.
  function markInvalid(fields: readonly FieldPath<ModelFormValues>[]) {
    for (const field of fields) form.setError(field, { type: "validate", message: field.endsWith("Tokens") || field.endsWith("inputTokensThreshold")
      ? integerRangeMessage(t, format, modelTokensRange) : t("assistant:settings.validation.technicalPrice") });
  }
  async function next() {
    if (part === "limits") return;
    const here = unreadable.filter((field) => modelPartOf(field) === part);
    if (here.length) { markInvalid(here); goToFirst(here); return; }
    if (!await form.trigger(partFields[part])) { goToFirst(partFields[part]); return; }
    goTo(modelParts[modelParts.indexOf(part) + 1]!, "part");
  }
  const submit = form.handleSubmit((values) => {
    if (unreadable.length) { markInvalid(unreadable); goToFirst(unreadable); return; }
    for (const field of ["inputPricePerMillion", "outputPricePerMillion"] as const) {
      const price = values[field];
      if (!price || price.currency !== currency || format.isLoading || !format.referenceData.currencies.some((row) => row.isEnabled && row.code === price.currency)) {
        form.setError(field, { type: "validate", message: t("assistant:settings.validation.money") }); goToFirst([field]); return;
      }
    }
    operation.submit({ ...values, provider, ...(model ? { version } : {}) });
  }, (errors) => goToFirst(errorPaths(errors)));
  const errors = form.formState.errors;
  const { technical: { longContext: dirtyTier, ...dirtyTechnical } = {}, ...dirtyModel } = form.formState.dirtyFields;
  // Un texto ilegible sigue siendo una edición, aunque su valor parseado sea null.
  const isDirty = unreadable.length > 0 || (form.formState.isDirty && (longContext || anyDirty(dirtyModel) || anyDirty(dirtyTechnical) || dirtyTier?.enabled === true));
  // Un alta recorre las tres partes; una edición guarda desde cualquiera.
  const advances = !model && part !== "limits";
  const state = (active: boolean) => t(active ? "assistant:settings.active" : "assistant:settings.inactive");
  return <Dialog open onOpenChange={(open) => { if (!open) close(); }}><DialogContent className="md:max-w-160" aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
    <DialogHeader><DialogTitle className="wrap-anywhere">{model ? t("assistant:settings.editNamedModel", { name: model.name }) : t("assistant:settings.addModel")}</DialogTitle></DialogHeader>
    <form ref={content} noValidate onSubmit={(event) => { if (advances) { event.preventDefault(); void next(); } else void submit(event); }} onChangeCapture={changed} className="flex min-h-0 flex-col">
      <DialogBody>
        {/* En el teléfono de 320, «Capacidades» entra entera en su tercio. */}
        <div className="max-[22.5rem]:[&_button]:px-0.5 max-[22.5rem]:[&_button]:text-xs"><SegmentedControl fullWidth aria-label={t("assistant:settings.modelParts")}
          options={modelParts.map((key) => ({ key, label: t(partLabels[key]), pressed: part === key, onSelect: () => setPart(key) }))} /></div>
        <div data-part="model" hidden={part !== "model"} className="grid gap-3.5 md:grid-cols-2 md:gap-x-5">
          <FormField label={t("assistant:settings.name")} required error={errors.name?.message}><Input {...form.register("name")} maxLength={assistantModelNameMaxLength} /></FormField>
          <FormField label={t("assistant:settings.providerModelId")} required error={errors.providerModelId?.message}><Input {...form.register("providerModelId")} maxLength={assistantProviderModelIdMaxLength} /></FormField>
          {(["inputPricePerMillion", "outputPricePerMillion"] as const).map((name) => <Controller key={name} control={form.control} name={name} render={({ field }) => <FormField label={t(name === "inputPricePerMillion" ? "assistant:settings.inputPrice" : "assistant:settings.outputPrice")} required error={errors[name]?.message}>
            <MoneyField fixedCurrency precision="technical-tariff" currencyCode={currency} value={field.value} onChange={(value) => { changed(); field.onChange(value); }} />
          </FormField>} />)}
          <Controller control={form.control} name="isActive" render={({ field }) => <FormField label={t("assistant:settings.state")} error={errors.isActive?.message}>
            <Picker value={String(field.value)} options={[true, false].map((active) => ({ value: String(active), label: state(active) }))}
              onChange={(value) => { changed(); field.onChange(value === "true"); }} />
          </FormField>} />
          <ReadOnlyField label={t("assistant:settings.provider")}>{format.formatEnum("AssistantProvider", provider)}</ReadOnlyField>
        </div>
        <div data-part="capabilities" hidden={part !== "capabilities"}><ModelCapabilityFields form={form} changed={changed} /></div>
        <div data-part="limits" hidden={part !== "limits"}><ModelLimitFields form={form} currency={currency} changed={changed} validity={validity} /></div>
        <FormError message={actionErrorMessage(failure, t)} />
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={close}>{t("common:actions.cancel")}</Button>
        {advances ? <Button type="submit">{t("assistant:settings.nextPart")}</Button>
          : <Button type="submit" disabled={Boolean(model) && !isDirty} pending={operation.pending}>{t(model ? "assistant:settings.save" : "assistant:settings.addModel")}</Button>}
      </DialogFooter>
    </form>
  </DialogContent></Dialog>;
}
