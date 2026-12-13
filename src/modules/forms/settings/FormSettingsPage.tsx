import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { isConcurrencyConflict } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import {
  AssistantProposalMark, useAssistantProposal, useAssistantProposalFieldReview, useDropAssistantProposal, useLoadAssistantProposalOnce,
  type AssistantProposal,
} from "@/shared/assistant-actions";
import { useFormat } from "@/shared/format/useFormat";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { Banner } from "@/shared/ui/Banner";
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
import { toProposedDocumentLimits, toProposedFileLimit, type ProposedSettings } from "../lib/settingsProposal";
import { documentLimitKeys, getDocumentLimitRange, settingsKeys, toValues, type Settings } from "./documentLimits";
import type { ModuleContentProps } from "@/shared/modules/types";
import type { UpdateFormSettingsRequest } from "../api/types";

const limit = validationConstraints.UpdateFormSettingsHttpRequest.maxFileMiB;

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
  if (!query.data) return <Page title={t("settings.title")}><FormSkeleton zones={2} /></Page>;

  const canEdit = platform
    ? me.effectivePermissions.platform.includes("platform.settings.manage")
    : me.effectivePermissions.organization.includes("forms.manage");
  const editor = { settings: query.data, canEdit, refresh, platform };
  const key = `${me.id}:${me.activeTenantId ?? ""}`;
  return !platform && canEdit && me.activeTenantId && me.features.includes("forms")
    ? <OrganizationProposalEditor key={key} {...editor} organizationId={me.activeTenantId} />
    : <SettingsEditor key={key} {...editor} />;
}

type ReadyProposal = Extract<AssistantProposal<ProposedSettings>, { status: "ready" }>;
type SaveAttempt = Pick<UpdateFormSettingsRequest, "maxFileMiB" | "version"> & ProposedSettings & {
  reviewedProposal?: Pick<ReadyProposal, "proposalId" | "markApplied">;
};
type EditorProps = {
  settings: Settings;
  canEdit: boolean;
  platform: boolean;
  refresh: () => Promise<Settings | undefined>;
};

function OrganizationProposalEditor({ organizationId, ...editor }: EditorProps & { organizationId: string }) {
  const current = useMemo(() => ({
    fields: Object.fromEntries(Object.entries(toValues(editor.settings)).map(([key, value]) => [key, { value }])),
    lists: {},
    rows: {},
  }), [editor.settings]);
  const filesProposal = useAssistantProposal("forms.settings.edit@1", toProposedFileLimit, current);
  const documentProposal = useAssistantProposal("forms.settings.edit@2", toProposedDocumentLimits, current);
  const ready = [documentProposal, filesProposal].find((proposal): proposal is ReadyProposal =>
    proposal.status === "ready" && proposal.proposal.target?.id === organizationId);
  return <SettingsEditor {...editor} proposal={ready} />;
}

function SettingsEditor({ settings, canEdit, platform, refresh, proposal }: EditorProps & { proposal?: ReadyProposal }) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const client = useQueryClient();
  const mounted = useMountedRef();
  const queryKey = platform ? platformFormSettingsKey : organizationFormSettingsKey;
  const { form, resetTo, version, wrote } = useEditForm({ read: settings, toValues });
  const [failure, setFailure] = useState<unknown>(null);
  const [fieldRevision, setFieldRevision] = useState(0);
  const [loadedProposalId, setLoadedProposalId] = useState<string>();
  const save = useMutation({
    mutationFn: ({ reviewedProposal: _reviewedProposal, ...body }: SaveAttempt) => {
      const saveSettings = platform ? updatePlatformFormSettings : updateOrganizationFormSettings;
      return saveSettings(body);
    },
    onSuccess: (result, { reviewedProposal, version: sentVersion, ...body }) => {
      if (!mounted.current || !edit.canAct()) return;
      void reviewedProposal?.markApplied(result.version);
      const saved = { ...settings, ...body, version: result.version };
      client.setQueryData<Settings>(queryKey, (current) => current?.version === sentVersion
        ? { ...current, ...body, version: result.version } : current);
      if (settingsKeys.every((key) => form.getValues(key) === saved[key])) resetEditor(saved);
      else wrote(sentVersion, result.version, saved);
      setFailure(null);
      if (reviewedProposal && activeProposal?.proposalId === reviewedProposal.proposalId) closeProposal();
      toastSuccess(t("forms:settings.saved"));
      void client.invalidateQueries({ queryKey });
      void client.invalidateQueries({ queryKey: formsDefinitionsQueryRoot });
    },
    onError: (error) => {
      if (!mounted.current || !edit.canAct()) return;
      if (error instanceof ApiError && error.code === "Forms.Settings.Invalid") {
        const fieldsWithErrors = settingsKeys.filter((key) => !!error.errors?.[key]?.[0]);
        for (const key of fieldsWithErrors) {
          form.setError(key, { type: "server", message: error.errors?.[key]?.[0] });
        }
        if (fieldsWithErrors.length === 0) {
          form.setError("maxFileMiB", { type: "server", message: error.detail || t("forms:settings.invalid", range) });
        }
        return;
      }
      setFailure(error);
    },
  });
  const platformMaximum = "platformMaxFileMiB" in settings ? settings.platformMaxFileMiB : undefined;
  const maximum = Math.min(platformMaximum ?? limit.maximum, limit.maximum);
  const dropProposal = useDropAssistantProposal();
  useLoadAssistantProposalOnce(form.formState.isDirty || save.isPending ? undefined : proposal, (ready) => {
    for (const key of settingsKeys) {
      const proposed = ready.formValues[key];
      if (proposed === undefined || settings[key] === undefined) continue;
      form.setValue(key, proposed, { shouldDirty: true });
      form.clearErrors(key);
    }
    setLoadedProposalId(ready.proposalId);
    setFieldRevision((revision) => revision + 1);
  });
  const activeProposal = proposal?.proposalId === loadedProposalId ? proposal : undefined;
  const proposalRevision = activeProposal?.proposal.baseVersion;
  const changedSinceProposal = proposalRevision != null && proposalRevision !== version;
  const review = useAssistantProposalFieldReview();
  const value = form.watch("maxFileMiB");
  const proposedReview = activeProposal && value === activeProposal.formValues.maxFileMiB
    ? review([activeProposal.doubtOf("maxFileMiB")]) : undefined;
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

  function resetEditor(read: Settings) {
    resetTo(read);
    setFieldRevision((value) => value + 1);
  }

  function closeProposal() {
    edit.allowNextNavigation();
    dropProposal();
  }

  function discard(read = settings) {
    resetEditor(read);
    setFailure(null);
    if (activeProposal) closeProposal();
  }

  const edit = useEditPage({
    isDirty: canEdit && form.formState.isDirty,
    error: failure,
    conflict: { message: t("forms:settings.conflict"), seeNew: t("forms:settings.reload") },
    onSeeNew: () => { void refresh().then((fresh) => { if (fresh && edit.canAct()) discard(fresh); }); },
    onContinueEditing: () => setFailure(null),
  });

  const submit = form.handleSubmit(({ maxFileMiB, ...values }) => {
    if (!canEdit || save.isPending || !edit.canAct()) return;
    if (maxFileMiB == null || !Number.isInteger(maxFileMiB) || maxFileMiB < limit.minimum || maxFileMiB > maximum) {
      form.setError("maxFileMiB", { type: "range", message: t("forms:settings.invalid", range) });
      return;
    }
    const changed: Partial<Record<(typeof documentLimitKeys)[number], number>> = {};
    let valid = true;
    for (const key of documentLimitKeys) {
      const next = values[key];
      if (next === undefined || next === settings[key]) continue;
      const { minimum, maximum } = getDocumentLimitRange(settings, key);
      if (next == null || !Number.isInteger(next) || next < minimum || next > maximum) {
        form.setError(key, { type: "range", message: t("forms:settings.documents.invalid", {
          min: format.formatInteger(minimum), max: format.formatInteger(maximum),
        }) });
        valid = false;
        continue;
      }
      changed[key] = next;
    }
    if (!valid) return;
    if (!isConcurrencyConflict(failure)) setFailure(null);
    save.mutate({ maxFileMiB, ...changed, version, reviewedProposal: activeProposal });
  });

  const actions = canEdit ? <>
    <Button type="button" variant="outline" disabled={!form.formState.isDirty || save.isPending} onClick={() => discard()}>
      {t("forms:settings.discard")}
    </Button>
    <Button type="submit" form="forms-file-settings" disabled={!form.formState.isDirty} pending={save.isPending}
      pendingLabel={t("common:states.saving")}>{t("forms:settings.save")}</Button>
  </> : null;
  return (
    <Page title={t("forms:settings.title")} titleAside={activeProposal ? <AssistantProposalMark /> : undefined}
      actions={actions} banner={edit.banner}>
      {edit.formError}
      {changedSinceProposal ? <Banner tone="warning">{t("forms:settings.changedSinceProposal")}</Banner> : null}
      <form id="forms-file-settings" noValidate onSubmit={(event) => { void submit(event); }}>
        <Section title={t("forms:settings.answerFiles")} phone="inset">
          <SectionFields className="grid items-start gap-3.5 md:grid-cols-2">
            <Controller control={form.control} name="maxFileMiB" render={({ field, fieldState }) => (
              <FormField label={label} help={help} error={fieldState.error?.message} warning={warning ?? proposedReview?.warning}
                aside={proposedReview?.adornment}>
                <NumberField key={fieldRevision} value={canEdit ? field.value : settings.maxFileMiB} unit={unit}
                  disabled={!canEdit || save.isPending} disabledReason={!canEdit ? t("forms:settings.readOnly") : undefined}
                  onChange={(next) => {
                    field.onChange(next);
                    form.clearErrors("maxFileMiB");
                    setFailure((current: unknown) => isConcurrencyConflict(current) ? current : null);
                  }} />
              </FormField>
            )} />
            {platformMaximum !== undefined ? (
              <ReadOnlyField label={platformLabel} info={<InfoTip title={platformLabel} text={t("forms:settings.platformMaximumHelp")} />}>
                {format.formatInteger(platformMaximum)} {unit}
              </ReadOnlyField>
            ) : null}
          </SectionFields>
        </Section>
        {documentLimitKeys.some((key) => typeof settings[key] === "number") ? (
          <Section title={t("forms:settings.documents.title")} phone="inset">
            <SectionFields className="grid items-start gap-3.5 md:grid-cols-2">
              {documentLimitKeys.map((key) => {
                const configured = settings[key];
                if (typeof configured !== "number") return null;
                const { minimum, maximum, hardMaximum } = getDocumentLimitRange(settings, key);
                const numberRange = { min: format.formatInteger(minimum), max: format.formatInteger(maximum) };
                const details = platform ? t("forms:settings.documents.range", numberRange) :
                  t("forms:settings.documents.organizationRange", {
                    ...numberRange, hardMax: format.formatInteger(hardMaximum),
                  });
                return <Controller key={key} control={form.control} name={key} render={({ field, fieldState }) => {
                  const proposed = activeProposal?.formValues[key];
                  const note = proposed !== undefined && proposed === field.value && activeProposal
                    ? review([activeProposal.doubtOf(key)]) : undefined;
                  const selected = field.value;
                  const warning = !platform && configured > maximum ? t("forms:settings.documents.lowered", numberRange)
                    : platform && selected != null && selected >= minimum && selected < configured
                      ? t("forms:settings.documents.lowering", { max: format.formatInteger(selected) }) : note?.warning;
                  return (
                    <FormField label={t(`forms:settings.documents.fields.${key}.label`)}
                      help={t(`forms:settings.documents.fields.${key}.help`, { details })} error={fieldState.error?.message}
                      warning={warning} aside={note?.adornment}>
                      <NumberField key={fieldRevision} value={canEdit ? selected ?? null : configured}
                        unit={t(`forms:settings.documents.fields.${key}.unit`)} disabled={!canEdit || save.isPending}
                        disabledReason={!canEdit ? t("forms:settings.readOnly") : undefined}
                        onChange={(next) => {
                          field.onChange(next);
                          form.clearErrors(key);
                          setFailure((current: unknown) => isConcurrencyConflict(current) ? current : null);
                        }} />
                    </FormField>
                  );
                }} />;
              })}
            </SectionFields>
          </Section>
        ) : null}
      </form>
      {edit.leaveDialog}
    </Page>
  );
}
