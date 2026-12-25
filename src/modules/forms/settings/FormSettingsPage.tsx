import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock3, Files, ScanText, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { isConcurrencyConflict } from "@/shared/api/errorMessage";
import { isReauthenticationCancelled } from "@/shared/api/recentAuthentication";
import {
  AssistantProposalMark, useAssistantProposal, useAssistantProposalFieldReview, useDropAssistantProposal, useLoadAssistantProposalOnce,
  type AssistantProposal,
} from "@/shared/assistant-actions";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { FormField } from "@/shared/ui/FormField";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Page } from "@/shared/ui/Page";
import { Section } from "@/shared/ui/Section";
import { toastSuccess } from "@/shared/ui/sonner";
import {
  fetchOrganizationFormSettings, fetchPlatformFormSettings, organizationFormSettingsKey,
  platformFormSettingsKey, updateOrganizationFormSettings, updatePlatformFormSettings,
} from "../api/settings";
import { formsDefinitionsQueryRoot } from "../api/forms";
import { toProposedDocumentLimits, toProposedFileLimit, type ProposedSettings } from "../lib/settingsProposal";
import {
  effectiveLimit, getLimitRange, getSettingsTabs, settingsKeys, toValues, type DocumentLimitKey, type Settings, type SettingsKey, type SettingsTab,
} from "./documentLimits";
import type { ModuleContentProps } from "@/shared/modules/types";
import type { UpdateFormSettingsRequest } from "../api/types";

const cover = { leading: <SlidersHorizontal className="size-5" /> };
const tabIcons: Record<SettingsTab, typeof Files> = {
  all: SlidersHorizontal, files: Files, documents: ScanText, reading: ScanText, periods: Clock3,
};
// El rótulo, el campo y su aviso salen de FormField: `contents` los ubica en la grilla de la fila.
const platformRow = "grid items-center gap-x-3 gap-y-1 border-b border-[var(--borde)] px-4 py-3.5 last:border-none md:px-5 @md:grid-cols-[minmax(0,1fr)_12rem] [&_input]:w-20 [&_input]:text-right [&>div]:contents [&>div>p]:col-span-full";
const organizationColumns = "@xl:grid-cols-[minmax(0,1fr)_7rem_9rem_7rem]";
const organizationRow = `grid grid-cols-3 items-center gap-x-3 gap-y-1 border-b border-[var(--borde)] px-4 py-3 last:border-none md:px-5 ${organizationColumns}
  [&>div]:contents [&>div>:first-child]:col-span-full [&>div>:nth-child(2)]:col-start-1 [&>div>:nth-child(2)]:row-start-3 [&>div>p]:col-span-full [&>div>p]:row-start-4
  @xl:[&>div>:first-child]:col-span-1 @xl:[&>div>:nth-child(2)]:col-start-2 @xl:[&>div>:nth-child(2)]:row-start-1 @xl:[&>div>p]:row-start-2`;
const caption = "row-start-2 text-xs text-[var(--t2)] @xl:hidden";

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
  if (!query.data) return <Page title={t("settings.title")} cover={cover} phoneBody="gray"><FormSkeleton zones={2} /></Page>;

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
  // Cada pestaña desmonta sus campos y «Todos» los repite: lo que no se pudo leer queda acá y vuelve con su aviso.
  const [unread, setUnread] = useState<Partial<Record<SettingsKey, string>>>({});
  const [loadedProposalId, setLoadedProposalId] = useState<string>();
  const [tab, setTab] = useState<SettingsTab>();
  const [review, setReview] = useState<SaveAttempt>();
  const [invalidAttempts, setInvalidAttempts] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const rejectedReview = useRef(false);
  const tabs = getSettingsTabs(settings, platform);
  const openTab = tabs.find(({ value }) => value === tab) ?? tabs[0];
  const save = useMutation({
    mutationFn: ({ reviewedProposal: _reviewedProposal, ...body }: SaveAttempt) => {
      const saveSettings = platform ? updatePlatformFormSettings : updateOrganizationFormSettings;
      return saveSettings(body);
    },
    onSuccess: (result, { reviewedProposal, version: sentVersion, ...body }) => {
      if (!mounted.current) return;
      setReview(undefined);
      if (!edit.canAct()) return;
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
      // Cancelar «Confirmá que sos vos» deja la revisión abierta, como estaba.
      if (!mounted.current || isReauthenticationCancelled(error as unknown)) return;
      setReview(undefined);
      if (!edit.canAct()) return;
      if (error instanceof ApiError && error.code === "Forms.Settings.Invalid") {
        const fieldsWithErrors = settingsKeys.filter((key) => !!error.errors?.[key]?.[0]);
        for (const key of fieldsWithErrors) {
          form.setError(key, { type: "server", message: error.errors?.[key]?.[0] });
        }
        if (fieldsWithErrors.length === 0) {
          form.setError("maxFileMiB", { type: "server", message: error.detail || invalidText("maxFileMiB") });
        }
        rejectedReview.current = platform;
        showError(fieldsWithErrors[0] ?? "maxFileMiB");
        return;
      }
      setFailure(error);
    },
  });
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
  const reviewProposed = useAssistantProposalFieldReview();

  const rangeOf = (key: SettingsKey) => {
    const { minimum, maximum, hardMaximum } = getLimitRange(settings, key);
    return { min: format.formatInteger(minimum), max: format.formatInteger(maximum), hardMax: format.formatInteger(hardMaximum) };
  };
  const invalidText = (key: SettingsKey) => t(key === "maxFileMiB" ? "forms:settings.invalid" : "forms:settings.documents.invalid", rangeOf(key));
  const labelOf = (key: SettingsKey) => key === "maxFileMiB" ? t("forms:settings.maximumFile") : t(`forms:settings.documents.fields.${key}.label`);
  const unitOf = (key: SettingsKey, value: number) => key === "maxFileMiB" ? t("forms:settings.megabytes") : t(`forms:settings.documents.fields.${key}.unit`, countOf(format, value));
  // Una cantidad ya dice de qué es en su rótulo; un tamaño y un plazo llevan la unidad.
  const amount = (key: SettingsKey, value: number) => key === "maxFileMiB" || key === "proposedExpiryDays" || key === "discardedRetentionDays"
    ? t("forms:settings.withUnit", { value: format.formatInteger(value), unit: unitOf(key, value) }) : format.formatInteger(value);
  function helpOf(key: SettingsKey) {
    const { min, max, hardMax } = rangeOf(key);
    if (key === "maxFileMiB") return platform ? t("forms:settings.platformHelp", { min, max })
      : t("forms:settings.organizationHelp", { min, max: hardMax, platformMax: max });
    return t(`forms:settings.documents.fields.${key}.help`, {
      details: platform ? "" : t("forms:settings.documents.organizationRange", { min, max, hardMax }),
    }).trim();
  }
  /** El efecto de bajar un máximo de Plataforma, mientras se escribe y en la revisión. */
  function loweringText(key: SettingsKey, value: number | null | undefined) {
    const configured = settings[key];
    if (!platform || value == null || configured == null || value >= configured || value < getLimitRange(settings, key).minimum) return undefined;
    return t(key === "maxFileMiB" ? "forms:settings.loweringPlatform" : "forms:settings.documents.lowering", { max: format.formatInteger(value) });
  }

  /** Lleva a la pestaña del primer error; el foco va al campo cuando esa pestaña ya está a la vista. */
  function showError(key: SettingsKey) {
    if (!openTab.keys.includes(key)) setTab(tabs.find(({ keys }) => keys.includes(key))?.value);
    setInvalidAttempts((count) => count + 1);
  }
  const focusInvalid = () => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]:enabled')?.focus();
  useEffect(() => {
    if (!invalidAttempts || save.isPending) return;
    const timer = setTimeout(focusInvalid, 0);
    return () => clearTimeout(timer);
  }, [invalidAttempts, save.isPending]);

  function resetEditor(read: Settings) {
    resetTo(read);
    setUnread({});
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

  const submit = form.handleSubmit((values) => {
    if (!canEdit || save.isPending || !edit.canAct()) return;
    const changed: Partial<Record<DocumentLimitKey, number>> = {};
    let maxFileMiB = settings.maxFileMiB;
    const invalid: SettingsKey[] = [];
    for (const key of settingsKeys) {
      const next = values[key];
      if (next === undefined || (key !== "maxFileMiB" && next === settings[key])) continue;
      const { minimum, maximum } = getLimitRange(settings, key);
      if (next === null || !Number.isInteger(next) || next < minimum || next > maximum) {
        form.setError(key, { type: "range", message: invalidText(key) });
        invalid.push(key);
      } else if (key === "maxFileMiB") maxFileMiB = next;
      else changed[key] = next;
    }
    if (invalid.length > 0) {
      showError(invalid.find((key) => openTab.keys.includes(key)) ?? invalid[0]);
      return;
    }
    if (!isConcurrencyConflict(failure)) setFailure(null);
    const attempt: SaveAttempt = { maxFileMiB, ...changed, version, reviewedProposal: activeProposal };
    if (platform) setReview(attempt);
    else save.mutate(attempt);
  });

  function limitRow(key: SettingsKey) {
    const configured = settings[key];
    if (configured == null) return null;
    const { maximum } = getLimitRange(settings, key);
    const describedBy = `forms-limit-${key}`;
    return <Controller key={key} control={form.control} name={key} render={({ field, fieldState }) => {
      const selected = field.value;
      const proposed = activeProposal?.formValues[key];
      const note = activeProposal && proposed !== undefined && proposed === selected ? reviewProposed([activeProposal.doubtOf(key)]) : undefined;
      const lowered = !platform && configured > maximum
        ? t(key === "maxFileMiB" ? "forms:settings.loweredByPlatform" : "forms:settings.documents.lowered", { max: format.formatInteger(maximum) })
        : loweringText(key, selected);
      return <div className={platform ? platformRow : organizationRow}>
        <FormField label={labelOf(key)} help={helpOf(key)} error={fieldState.error?.message} warning={lowered ?? note?.warning}
          aside={note?.adornment} describedBy={platform ? describedBy : `${describedBy}-max ${describedBy}-effective`}>
          <NumberField key={fieldRevision} value={canEdit ? selected ?? null : configured} unit={platform ? unitOf(key, selected ?? configured) : undefined}
            unread={unread[key]} onUnreadChange={(text) => setUnread((current) => ({ ...current, [key]: text }))}
            disabled={!canEdit || save.isPending} disabledReason={!canEdit ? t("forms:settings.readOnly") : undefined}
            onChange={(next) => {
              field.onChange(next);
              form.clearErrors(key);
              setFailure((current: unknown) => isConcurrencyConflict(current) ? current : null);
            }} />
        </FormField>
        {platform ? <span id={describedBy} className="col-start-1 text-xs text-[var(--t2)]">{t("forms:settings.documents.range", rangeOf(key))}</span> : <>
          <span aria-hidden="true" className={caption}>{t("forms:settings.organizationValue")}</span>
          <span aria-hidden="true" className={caption}>{t("forms:settings.maximumShort")}</span>
          <span aria-hidden="true" className={caption}>{t("forms:settings.effective")}</span>
          <span id={`${describedBy}-max`} className="col-start-2 row-start-3 @xl:col-start-3 @xl:row-start-1">
            <span className="sr-only">{`${t("forms:settings.platformMaximum")}: `}</span>{amount(key, maximum)}
          </span>
          <span id={`${describedBy}-effective`} className="col-start-3 row-start-3 font-semibold text-[var(--marca-tx)] @xl:col-start-4 @xl:row-start-1">
            <span className="sr-only">{`${t("forms:settings.effective")}: `}</span>{amount(key, effectiveLimit(selected, configured, maximum))}
          </span>
        </>}
      </div>;
    }} />;
  }

  function limitSection({ value, keys }: (typeof tabs)[number]) {
    const Icon = tabIcons[platform ? value : "all"];
    const title = !platform ? t("forms:settings.limits") : value === "files" ? t("forms:settings.answerFiles")
      : value === "periods" ? t("forms:settings.periodsTitle") : t("forms:documents.readingTitle");
    return <form ref={formRef} id="forms-file-settings" noValidate aria-label={t("forms:settings.title")}
      onSubmit={(event) => { void submit(event); }} className="flex flex-col gap-3.5 max-md:mx-3 max-md:mt-3">
      {changedSinceProposal ? <Banner tone="warning">{t("forms:settings.changedSinceProposal")}</Banner> : null}
      <Section headingIcon={<Icon className="size-4" />} title={title} help={platform ? undefined : t("forms:settings.platformMaximumHelp")} phone="inset">
        <div className="@container">
          {platform ? null : <div aria-hidden="true" className={`hidden gap-x-3 border-b border-[var(--borde)] bg-[var(--s2)] px-4 py-2 text-xs text-[var(--t2)] md:px-5 @xl:grid ${organizationColumns}`}>
            <span>{t("forms:settings.parameter")}</span><span>{t("forms:settings.organizationValue")}</span>
            <span>{t("forms:settings.platformMaximum")}</span><span>{t("forms:settings.effective")}</span>
          </div>}
          {keys.map(limitRow)}
        </div>
      </Section>
      {platform && value === "files" ? <Banner>{t("forms:settings.platformNote")}</Banner> : null}
    </form>;
  }

  const reviewed = review ? settingsKeys.flatMap((key) => {
    const before = settings[key], after = review[key];
    return before == null || after == null || before === after ? [] : [{ key, before, after }];
  }) : [];
  const actions = canEdit ? <>
    <Button type="button" variant="outline" disabled={!form.formState.isDirty || save.isPending} onClick={() => discard()}>
      {t("forms:settings.discard")}
    </Button>
    {/* Al cerrarse, la revisión rechazada devuelve el foco a este botón: de ahí sigue al campo con el error. */}
    <Button type="submit" form="forms-file-settings" onFocus={() => { if (rejectedReview.current) { rejectedReview.current = false; focusInvalid(); } }} disabled={!form.formState.isDirty} pending={save.isPending && !review}
      pendingLabel={t("common:states.saving")}>{t(platform ? "forms:settings.review.open" : "forms:settings.save")}</Button>
  </> : null;
  return <>
    <Page title={t("forms:settings.title")} titleAside={activeProposal ? <AssistantProposalMark /> : undefined} cover={cover}
      summary={t(platform ? "forms:settings.platformSummary" : "forms:settings.organizationSummary")}
      actions={actions} footerActions phoneBody="gray" banner={<>{edit.banner}{edit.formError}</>}
      tabs={{ label: t("forms:settings.tabs.label"), value: openTab.value, onValueChange: (value) => setTab(value as SettingsTab),
        items: tabs.map((group) => ({ value: group.value, label: t(`forms:settings.tabs.${group.value}`), content: limitSection(group) })) }} />
    {/* Nunca un diálogo sobre otro: si alguien sale con la revisión abierta, primero contesta si descarta. */}
    <ConfirmDialog open={review !== undefined && !edit.isBlocked} onOpenChange={(open) => { if (!open) setReview(undefined); }}
      title={t("forms:settings.review.title")} description={t("forms:settings.review.description")}
      confirmLabel={t("forms:settings.save")} pending={save.isPending} pendingLabel={t("common:states.saving")}
      onConfirm={() => { if (review) save.mutate(review); }}
      notice={<>
        <DetailGrid layout="summary" aria-label={t("forms:settings.review.open")} items={reviewed.map(({ key, before, after }) => ({
          key, label: labelOf(key), value: t("forms:settings.review.change", { before: amount(key, before), after: amount(key, after) }),
        }))} />
        {reviewed.map(({ key, after }) => {
          const lowering = loweringText(key, after);
          return lowering ? <Banner key={key} tone="warning">
            <span className="block font-semibold">{labelOf(key)}</span><span>{lowering}</span>
          </Banner> : null;
        })}
      </>} />
    {edit.leaveDialog}
  </>;
}
