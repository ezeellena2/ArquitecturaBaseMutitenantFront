import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useFormat } from "@/shared/format/useFormat";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { Button } from "@/shared/ui/button";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { FormField } from "@/shared/ui/FormField";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { InfoTip } from "@/shared/ui/InfoTip";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Page } from "@/shared/ui/Page";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { toastSuccess } from "@/shared/ui/sonner";
import {
  fetchOrganizationFormSettings, fetchPlatformFormSettings, organizationFormSettingsKey,
  platformFormSettingsKey, updateOrganizationFormSettings, updatePlatformFormSettings,
} from "../api/settings";
import { formsDefinitionsQueryRoot } from "../api/forms";
import type { ModuleContentProps } from "@/shared/modules/types";
import type { FormOrganizationSettingsResponse, FormPlatformSettingsResponse } from "../api/types";

type Settings = FormOrganizationSettingsResponse | FormPlatformSettingsResponse;
type Values = { maxFileMiB: number | null };
const limit = validationConstraints.UpdateFormSettingsHttpRequest.maxFileMiB;
const toValues = (settings: Settings): Values => ({ maxFileMiB: settings.maxFileMiB });

export function FormSettingsPage({ platform, me }: ModuleContentProps & { platform: boolean }) {
  const { t } = useTranslation("forms");
  const queryKey = platform ? platformFormSettingsKey : organizationFormSettingsKey;
  const query = useQuery<Settings>({
    queryKey,
    queryFn: ({ signal }) => platform ? fetchPlatformFormSettings(signal) : fetchOrganizationFormSettings(signal),
    meta: { silent: true, blocksView: true },
  });
  const refresh = async () => {
    const result = await query.refetch();
    return result.isSuccess ? result.data : undefined;
  };

  if (!query.data && query.isError) return <LoadErrorPage screen={t("settings.title")} onRetry={() => { void refresh(); }} />;
  if (!query.data) return <Page title={t("settings.title")}><FormSkeleton zones={1} /></Page>;

  const canEdit = platform
    ? me.effectivePermissions.platform.includes("platform.settings.manage")
    : me.effectivePermissions.organization.includes("forms.manage");
  return <SettingsEditor key={`${me.id}:${me.activeTenantId ?? ""}`} settings={query.data} canEdit={canEdit}
    refresh={refresh} platform={platform} />;
}

function SettingsEditor({ settings, canEdit, platform, refresh }: {
  settings: Settings;
  canEdit: boolean;
  platform: boolean;
  refresh: () => Promise<Settings | undefined>;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const client = useQueryClient();
  const queryKey = platform ? platformFormSettingsKey : organizationFormSettingsKey;
  const { form, resetTo, version } = useEditForm({ read: settings, toValues });
  const [failure, setFailure] = useState<unknown>(null);
  const [fieldRevision, setFieldRevision] = useState(0);
  const save = useMutation({ mutationFn: platform ? updatePlatformFormSettings : updateOrganizationFormSettings });
  const platformMaximum = "platformMaxFileMiB" in settings ? settings.platformMaxFileMiB : undefined;
  const maximum = Math.min(platformMaximum ?? limit.maximum, limit.maximum);
  const value = form.watch("maxFileMiB");
  const range = { min: format.formatInteger(limit.minimum), max: format.formatInteger(maximum) };
  const label = t("forms:settings.maximumFile");
  const platformLabel = t("forms:settings.platformMaximum");
  const unit = t("forms:settings.megabytes");
  const help = platform ? t("forms:settings.platformHelp", range) : t("forms:settings.organizationHelp", {
    min: range.min, max: format.formatInteger(limit.maximum), platformMax: range.max,
  });
  const warning = !platform && settings.maxFileMiB > maximum
    ? t("forms:settings.loweredByPlatform", { max: range.max })
    : platform && value != null && value >= limit.minimum && value < settings.maxFileMiB
      ? t("forms:settings.loweringPlatform", { max: format.formatInteger(value) }) : undefined;

  function discard(read = settings) {
    resetTo(read);
    setFieldRevision((value) => value + 1);
    setFailure(null);
  }

  const edit = useEditPage({
    isDirty: canEdit && form.formState.isDirty,
    error: failure,
    conflict: { message: t("forms:settings.conflict"), seeNew: t("forms:settings.reload") },
    onSeeNew: () => { void refresh().then((fresh) => { if (fresh && edit.canAct()) discard(fresh); }); },
    onContinueEditing: () => setFailure(null),
  });

  const submit = form.handleSubmit(async ({ maxFileMiB }) => {
    if (!canEdit || save.isPending || !edit.canAct()) return;
    if (maxFileMiB == null || !Number.isInteger(maxFileMiB) || maxFileMiB < limit.minimum || maxFileMiB > maximum) {
      form.setError("maxFileMiB", { type: "range", message: t("forms:settings.invalid", range) });
      return;
    }
    setFailure(null);
    try {
      const result = await save.mutateAsync({ maxFileMiB, version });
      if (!edit.canAct()) return;
      // La versión devuelta manda para el siguiente guardado; una relectura de fondo no adopta otro token.
      client.setQueryData<Settings>(queryKey, (current) => current?.version === version
        ? { ...current, maxFileMiB, version: result.version } : current);
      discard({ ...settings, maxFileMiB, version: result.version });
      toastSuccess(t("forms:settings.saved"));
      void client.invalidateQueries({ queryKey });
      void client.invalidateQueries({ queryKey: formsDefinitionsQueryRoot });
    } catch (error) {
      if (!edit.canAct()) return;
      if (error instanceof ApiError && error.code === "Forms.Settings.Invalid") {
        form.setError("maxFileMiB", { type: "server", message: error.detail || t("forms:settings.invalid", range) });
        return;
      }
      setFailure(error);
    }
  });

  const actions = canEdit ? <>
    <Button type="button" variant="outline" disabled={!form.formState.isDirty || save.isPending} onClick={() => discard()}>
      {t("forms:settings.discard")}
    </Button>
    <Button type="submit" form="forms-file-settings" disabled={!form.formState.isDirty} pending={save.isPending}
      pendingLabel={t("common:states.saving")}>{t("forms:settings.save")}</Button>
  </> : null;
  return (
    <Page title={t("forms:settings.title")} actions={actions} banner={edit.banner}>
      {edit.formError}
      <form id="forms-file-settings" noValidate onSubmit={(event) => { void submit(event); }}>
        <Section title={t("forms:settings.answerFiles")} phone="inset">
          <SectionFields className="grid items-start gap-3.5 md:grid-cols-2">
            <Controller control={form.control} name="maxFileMiB" render={({ field, fieldState }) => (
              <FormField label={label} help={help} error={fieldState.error?.message} warning={warning}>
                <NumberField key={fieldRevision} value={canEdit ? field.value : settings.maxFileMiB} unit={unit}
                  disabled={!canEdit || save.isPending} disabledReason={!canEdit ? t("forms:settings.readOnly") : undefined}
                  onChange={(next) => { field.onChange(next); form.clearErrors("maxFileMiB"); setFailure(null); }} />
              </FormField>
            )} />
            {platformMaximum !== undefined ? (
              <ReadOnlyField label={platformLabel} info={<InfoTip title={platformLabel} text={t("forms:settings.platformMaximumHelp")} />}>
                {format.formatInteger(platformMaximum)} {unit}
              </ReadOnlyField>
            ) : null}
          </SectionFields>
        </Section>
      </form>
      {edit.leaveDialog}
    </Page>
  );
}
