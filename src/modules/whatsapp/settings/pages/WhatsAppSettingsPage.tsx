import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { Files, History, MessageCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { useController } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toastSuccess } from "@/shared/ui/sonner";
import { z } from "zod";
import { usePermissions } from "@/auth/usePermissions";
import { ApiError } from "@/shared/api/ApiError";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useFormat, type FormatState } from "@/shared/format/useFormat";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { Button } from "@/shared/ui/button";
import { FormField } from "@/shared/ui/FormField";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { Page } from "@/shared/ui/Page";
import { Section, SectionFields } from "@/shared/ui/Section";
import type { WhatsAppOrganizationSettingsResponse } from "../../api/types";
import { fetchOrganizationWhatsAppSettings, organizationWhatsAppSettingsKey, updateOrganizationWhatsAppSettings } from "../api/settings";

/** El plazo de los chats y el tiempo para contestar formularios (272, 270 y 285): desde el mínimo del contrato hasta el
 *  máximo que fija la plataforma, que trae la respuesta. Si la plataforma lo baja por debajo de lo guardado, el error
 *  aparece al editar/guardar. */
const bounds = validationConstraints.UpdateWhatsAppOrganizationSettingsHttpRequest.chatRetentionDays;
const flowBounds = validationConstraints.UpdateWhatsAppOrganizationSettingsHttpRequest.flowSessionHours;

function checkBoundedInteger(
  value: number | null,
  field: "chatRetentionDays" | "flowSessionHours",
  min: number,
  max: number,
  t: TFunction,
  format: FormatState,
  context: z.RefinementCtx,
) {
  if (value !== null && Number.isInteger(value) && value >= min && value <= max) return;
  // Tablero WA-Config-Base2: debajo de 1, «Fuera de rango»; arriba del máximo, «Más que el máximo de la plataforma».
  const platformMaximum = value !== null && value > max;
  context.addIssue({
    code: "custom",
    path: [field],
    message: t(platformMaximum ? "whatsapp:settings.validation.platformMaximum" : "whatsapp:settings.validation.between", {
      min: format.formatInteger(min),
      max: format.formatInteger(max),
    }),
  });
}

function settingsSchema(t: TFunction, format: FormatState, maxDays: number, maxHours: number) {
  return z
    .object({ chatRetentionDays: z.number().nullable(), flowSessionHours: z.number().nullable() })
    .superRefine((values, context) => {
      checkBoundedInteger(values.chatRetentionDays, "chatRetentionDays", bounds.minimum, maxDays, t, format, context);
      checkBoundedInteger(values.flowSessionHours, "flowSessionHours", flowBounds.minimum, maxHours, t, format, context);
    });
}
type SettingsForm = z.infer<ReturnType<typeof settingsSchema>>;
const serverFields: Record<string, keyof SettingsForm> = {
  chatRetentionDays: "chatRetentionDays",
  flowSessionHours: "flowSessionHours",
};
const valuesFromSettings = (settings: WhatsAppOrganizationSettingsResponse): SettingsForm => ({
  chatRetentionDays: settings.chatRetentionDays,
  flowSessionHours: settings.flowSessionHours,
});

/** F105 y F128. Cada límite vigente se lee junto al valor de la organización. */
export function WhatsAppSettingsPage() {
  const { t } = useTranslation("whatsapp");
  const settings = useQuery({ queryKey: organizationWhatsAppSettingsKey, queryFn: ({ signal }) => fetchOrganizationWhatsAppSettings(signal), meta: { silent: true, blocksView: true } });
  if (settings.isError && !settings.data) return <LoadErrorPage screen={t("settings.title")} onRetry={() => { void settings.refetch(); }} />;
  if (!settings.data) return <Page title={t("settings.title")} cover={{ leading: <MessageCircle className="size-5" /> }} summary={t("settings.summary")}><FormSkeleton zones={2} /></Page>;
  return <SettingsEditor settings={settings.data} reload={async () => (await settings.refetch()).data} />;
}

function SettingsEditor({ settings, reload }: { settings: WhatsAppOrganizationSettingsResponse; reload: () => Promise<WhatsAppOrganizationSettingsResponse | undefined> }) {
  const { t } = useTranslation("whatsapp");
  const client = useQueryClient();
  const format = useFormat();
  const { can } = usePermissions();
  const canManage = can("settings.manage");
  const maximum = settings.maxOrganizationChatRetentionDays;
  const maxFlowHours = settings.maxFlowSessionHours;
  const schema = useMemo(() => settingsSchema(t, format, maximum, maxFlowHours), [t, format, maximum, maxFlowHours]);
  const { form, version, resetTo, wrote } = useEditForm({ read: settings, toValues: valuesFromSettings, resolver: zodResolver(schema) });
  const days = useController({ control: form.control, name: "chatRetentionDays" });
  const flowHours = useController({ control: form.control, name: "flowSessionHours" });
  const [failure, setFailure] = useState<unknown>();
  const [resetEpoch, setResetEpoch] = useState(0);
  const isDirty = canManage && form.formState.isDirty;
  const edit = useEditPage({
    isDirty, error: failure,
    onSeeNew: () => { void reload().then((fresh) => { if (fresh) { resetTo(fresh); setResetEpoch((n) => n + 1); } setFailure(undefined); }); },
    onContinueEditing: () => setFailure(undefined),
    conflict: { message: t("settings.conflict.message"), seeNew: t("settings.conflict.seeNew") },
  });
  const save = useMutation({ mutationFn: updateOrganizationWhatsAppSettings });

  const submit = form.handleSubmit((values) => {
    setFailure(undefined);
    const sentVersion = version;
    save.mutate({ chatRetentionDays: values.chatRetentionDays, flowSessionHours: values.flowSessionHours, version: sentVersion }, {
      onSuccess: async (result) => {
        form.reset(values); toastSuccess(t("settings.saved"));
        await client.invalidateQueries({ queryKey: organizationWhatsAppSettingsKey });
        wrote(sentVersion, result.version, client.getQueryData<WhatsAppOrganizationSettingsResponse>(organizationWhatsAppSettingsKey));
      },
      onError: (error) => { if (!(error instanceof ApiError && applyApiErrorToForm(error, form.setError, serverFields))) setFailure(error); },
    });
  });
  function discard() { resetTo(settings); setResetEpoch((n) => n + 1); setFailure(undefined); }

  const value = days.field.value;
  const hoursValue = flowHours.field.value;
  const layout = "flex flex-col gap-3.5 max-md:mx-3 max-md:mt-3";
  const rowClass = "grid items-center gap-x-3 gap-y-1 min-[23rem]:grid-cols-[minmax(0,1fr)_auto] [&>div]:contents [&>div>p]:col-span-full [&_input]:w-20 [&_input]:text-right";
  const limitClass = "col-start-1 text-xs text-[var(--t2)] wrap-anywhere";
  const fields = <>
    <Section headingIcon={<History className="size-4" />} title={t("settings.chatsTitle")} phone="inset"><SectionFields className={rowClass}>
      <FormField label={t("settings.fields.chatRetentionDays")} error={form.formState.errors.chatRetentionDays?.message}
        helpSide="bottom" help={t("settings.help.chatRetentionDays", { min: format.formatInteger(bounds.minimum), max: format.formatInteger(bounds.maximum), platformMax: format.formatInteger(maximum) })}>
        <NumberField name={days.field.name} value={value} unit={t("settings.units.days", { count: value ?? 2 })}
          disabled={!canManage} disabledReason={canManage ? undefined : t("settings.readOnly")}
          onChange={(next) => { form.clearErrors("chatRetentionDays"); setFailure(undefined); days.field.onChange(next); }} />
      </FormField>
      <span className={limitClass}>{t("settings.maximum", { value: format.formatInteger(maximum), unit: t("settings.units.days", { count: maximum }) })}</span>
    </SectionFields></Section>
    <Section headingIcon={<Files className="size-4" />} title={t("settings.formsTitle")} phone="inset"><SectionFields className={rowClass}>
      <FormField label={t("settings.fields.flowSessionHours")} error={form.formState.errors.flowSessionHours?.message}
        help={t("settings.help.flowSessionHours", { min: format.formatInteger(flowBounds.minimum), max: format.formatInteger(flowBounds.maximum), platformMax: format.formatInteger(maxFlowHours) })}>
        <NumberField name={flowHours.field.name} value={hoursValue} unit={t("settings.units.hours", { count: hoursValue ?? 2 })}
          disabled={!canManage} disabledReason={canManage ? undefined : t("settings.readOnly")}
          onChange={(next) => { form.clearErrors("flowSessionHours"); setFailure(undefined); flowHours.field.onChange(next); }} />
      </FormField>
      <span className={limitClass}>{t("settings.maximum", { value: format.formatInteger(maxFlowHours), unit: t("settings.units.hours", { count: maxFlowHours }) })}</span>
    </SectionFields></Section>
  </>;
  return <>
    <Page title={t("settings.title")} summary={t("settings.summary")} banner={edit.banner}
      cover={{ leading: <MessageCircle className="size-5" /> }} footerActions phoneBody="gray"
      actions={canManage ? <>
        <Button type="button" variant="outline" onClick={discard}>{t("settings.discard")}</Button>
        <Button type="submit" form="whatsapp-settings-editor" disabled={!isDirty} pending={save.isPending} pendingLabel={t("settings.saving")}>{t("settings.save")}</Button>
      </> : undefined}>
      {edit.formError}
      {canManage ? <form key={resetEpoch} id="whatsapp-settings-editor" noValidate aria-label={t("settings.title")} className={layout}
        onSubmit={(event) => { void submit(event); }}>{fields}</form> : <div className={layout}>{fields}</div>}
    </Page>
    {edit.leaveDialog}
  </>;
}
