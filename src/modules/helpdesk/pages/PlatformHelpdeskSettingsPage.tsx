import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, CircleHelp, Clock, Paperclip, SlidersHorizontal, Video } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { sessionSignal } from "@/auth/sessionScope";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import { validationConstraints } from "@/shared/api/generated/validation";
import { isReauthenticationCancelled } from "@/shared/api/recentAuthentication";
import type { MeResponse } from "@/shared/api/types";
import {
  AssistantProposalMark, AssistantProposalReturn, useAssistantProposal, useDropAssistantProposal, useLoadAssistantProposalOnce,
} from "@/shared/assistant-actions";
import { useFormat } from "@/shared/format/useFormat";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import type { ModuleContentProps } from "@/shared/modules/types";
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
import { Textarea } from "@/shared/ui/textarea";
import { platformSettingsAccess } from "../access";
import { fetchHelpdeskSettings, helpdeskSettingsQueryKey, updateHelpdeskSettings } from "../api/helpdesk";
import type { HelpdeskSettingsResponse, UpdateHelpdeskSettingsHttpRequest } from "../api/types";
import { supportLimitsBase, toProposedSupportLimits } from "../lib/settingsProposal";
import { toDraft, useClassificationBudget, type Draft } from "./useClassificationBudget";

const groups = [
  { title: "requests", icon: CircleHelp, fields: ["requestsPerHour", "dailyIncidentLimit"] },
  { title: "captures", icon: Paperclip, fields: ["maxCaptures", "maxCaptureMegabytes"] },
  { title: "videos", icon: Video, fields: ["videoMaxBytes", "videoMaxDurationSeconds", "videoGrantsPerHour"] },
  { title: "resolved", icon: CircleCheck, fields: ["confirmationDays"] },
  { title: "retention", icon: Clock, fields: ["closedRetentionDays", "inactiveRetentionDays"] },
] as const;
type Limit = typeof groups[number]["fields"][number];
const bounds = validationConstraints.UpdateHelpdeskSettingsHttpRequest;
// Mantener el borrador en unidades del contrato para comparar sin redondear y enviar solo los cambios.
function unitSize(key: Limit) {
  return key === "videoMaxBytes" ? 1024 * 1024 : key === "videoMaxDurationSeconds" ? 60 : 1;
}
function range(key: Limit) {
  const { minimum, maximum } = bounds[key];
  const scale = unitSize(key);
  return { min: minimum / scale, max: maximum / scale };
}
const cover = { leading: <SlidersHorizontal className="size-5" /> };

/** Plat-SO-Limites. El permiso para configurar no implica acceso a la bandeja. */
export function PlatformHelpdeskSettingsPage({ me }: ModuleContentProps) {
  const allowed = platformSettingsAccess(me) === "allowed";
  const { t } = useTranslation("platformHelpdesk");
  const client = useQueryClient();
  const { refetch: refreshProfile, fetchStatus } = useCurrentUser();
  useEffect(() => {
    if (!allowed) return;
    const check = () => {
      if (document.visibilityState === "visible") void refreshProfile();
    };
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [allowed, refreshProfile]);
  // Un clic puede llegar después de recuperar el foco, antes de que React cierre la revisión.
  function canManage() {
    const current = client.getQueryState<MeResponse>(currentUserQueryKey);
    return current?.status === "success" && current.fetchStatus === "idle" &&
      current.data?.id === me.id && platformSettingsAccess(current.data) === "allowed";
  }
  const query = useQuery({
    queryKey: helpdeskSettingsQueryKey,
    queryFn: async ({ signal }) => {
      const scope = AbortSignal.any([signal, sessionSignal()]);
      const settings = await fetchHelpdeskSettings(scope);
      scope.throwIfAborted();
      // El 200 puede haber salido antes de una revocación. Esperar también la comprobación más nueva al volver.
      const profile = await refreshProfile();
      if (profile.isFetching && !scope.aborted) await refreshProfile({ cancelRefetch: false });
      scope.throwIfAborted();
      if (!canManage()) throw new DOMException("", "AbortError");
      return settings;
    },
    enabled: allowed, gcTime: 0, refetchOnWindowFocus: false,
    meta: { silent: true, blocksView: true },
  });
  if (!allowed) return null;
  if (!query.data && query.isError) return <LoadErrorPage screen={t("settings.title")} failure={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data) return <Page title={t("settings.title")} cover={cover} phoneBody="gray"><FormSkeleton zones={3} /></Page>;
  return <LimitsEditor key={me.id} read={query.data} checking={fetchStatus !== "idle"} canManage={canManage} refresh={async () => {
    const result = await query.refetch();
    return result.isSuccess ? result.data : undefined;
  }} />;
}

function LimitsEditor({ read, refresh, checking, canManage }: {
  read: HelpdeskSettingsResponse; refresh: () => Promise<HelpdeskSettingsResponse | undefined>;
  checking: boolean; canManage: () => boolean;
}) {
  const { t } = useTranslation(["platformHelpdesk", "common"]);
  const format = useFormat();
  const client = useQueryClient();
  const mounted = useMountedRef();
  const { form, version, resetTo } = useEditForm({ read, toValues: toDraft });
  const [base, setBase] = useState(read);
  // Durante la convivencia, los servidores anteriores omiten los topes que desconocen.
  const visible = groups.map(group => ({
    ...group,
    fields: group.fields.filter(key => base[key] != null),
  })).filter(group => group.fields.length > 0);
  const keys: Limit[] = visible.flatMap(({ fields }) => [...fields]);
  const [review, setReview] = useState<Draft>();
  const [reason, setReason] = useState("");
  const [failure, setFailure] = useState<unknown>(null);
  const [revision, setRevision] = useState(0);
  const budget = useClassificationBudget(form, base, revision, !!review);
  const isDirty = form.formState.isDirty || budget.dirty;
  // Lo que preparó el asistente entra una vez, sin guardar y sin motivo. La revisión muestra el antes y el después.
  const readBase = useMemo(() => supportLimitsBase(read), [read]);
  const proposal = useAssistantProposal("helpdesk.settings.edit@1", toProposedSupportLimits, readBase);
  const dropProposal = useDropAssistantProposal();
  const [loadedProposalId, setLoadedProposalId] = useState<string>();
  useLoadAssistantProposalOnce(proposal.status === "ready" && !isDirty && !checking ? proposal : undefined, ready => {
    for (const key of keys) {
      const proposed = ready.formValues[key];
      if (proposed !== undefined && proposed !== base[key]) form.setValue(key, proposed, { shouldDirty: true });
    }
    setLoadedProposalId(ready.proposalId);
    setRevision(current => current + 1);
  });
  const proposing = proposal.status === "ready" && proposal.proposalId === loadedProposalId ? proposal : undefined;
  // Ya guardada, la propuesta sigue siendo la que trajo al operador hasta acá: todavía puede volver al Asistente.
  const fromProposal = Boolean(proposing) || proposal.status === "applied";
  function reset(values: HelpdeskSettingsResponse) {
    resetTo(values);
    budget.reset();
    setBase(values);
    setRevision(current => current + 1);
    setFailure(null);
    setReason("");
  }
  // Volver a lo guardado también suelta la propuesta: lo que se guarde después ya no es lo que preparó el Asistente.
  function discard(values: HelpdeskSettingsResponse) {
    reset(values);
    if (!proposing) return;
    edit.allowNextNavigation();
    dropProposal();
  }
  const edit = useEditPage({
    isDirty,
    error: failure,
    conflict: { message: t("settings.conflict"), seeNew: t("settings.reload") },
    onContinueEditing: () => setFailure(null),
    onSeeNew: () => void refresh().then(fresh => { if (fresh && mounted.current && edit.canAct()) discard(fresh); }),
  });
  const save = useMutation({
    mutationFn: ({ body }: { body: UpdateHelpdeskSettingsHttpRequest; markApplied?: (version?: number) => Promise<void> }) => updateHelpdeskSettings(body),
    onSuccess: (result, { markApplied }) => {
      void markApplied?.(result.version);
      if (!mounted.current || !edit.canAct()) return;
      setReview(undefined);
      reset(result);
      client.setQueryData(helpdeskSettingsQueryKey, result);
      toastSuccess(t("settings.saved"));
    },
    onError: error => {
      if (!mounted.current || !edit.canAct() || isReauthenticationCancelled(error)) return;
      setReview(undefined);
      setFailure(error);
    },
  });
  const label = (key: Limit) => t(`settings.labels.${key}`);
  function reviewDraft(values: Draft) {
    if (!edit.canAct() || !canManage() || !isDirty || save.isPending) return;
    let first: Limit | undefined;
    for (const key of keys) {
      const { min, max } = range(key);
      const value = values[key] == null ? null : values[key] / unitSize(key);
      const message = value == null || !Number.isInteger(value) || value < min || value > max
        ? t("settings.range", { min: format.formatInteger(min), max: format.formatInteger(max) })
        : key === "inactiveRetentionDays" && values.closedRetentionDays !== null && value < values.closedRetentionDays
          ? t("settings.order") : undefined;
      if (message) {
        form.setError(key, { type: "validate", message });
        first ??= key;
      }
    }
    if (first) document.getElementById("support-" + first)?.focus();
    else if (budget.validate(values)) setReview(budget.toUpdate(values));
  }
  const changed = review ? keys.filter(key => base[key] !== review[key]) : [];
  const changesIncidents = changed.includes("dailyIncidentLimit");
  return <>
    <Page title={t("settings.title")} titleAside={proposing ? <AssistantProposalMark /> : undefined} summary={t("settings.summary")} cover={cover}
      phoneBody="gray" footerActions banner={<>{edit.banner}{edit.formError}</>}
      actions={!checking && <>
        <Button type="button" variant="outline" disabled={!isDirty || save.isPending} onClick={() => discard(read)}>{t("settings.discard")}</Button>
        <Button type="submit" form="support-limits" disabled={!isDirty} pending={save.isPending}>{t("settings.review")}</Button>
      </>}>
      {checking && <FormSkeleton zones={3} />}
      <form id="support-limits" noValidate aria-label={t("settings.title")} className={checking ? "hidden" : "flex flex-col gap-3.5 max-md:mx-3 max-md:mt-3"}
        onSubmit={form.handleSubmit(reviewDraft)}>
        {fromProposal ? <AssistantProposalReturn disabled={save.isPending} /> : null}
        {visible.map(({ title, icon: Icon, fields }) => <Fragment key={title}><Section title={t(`settings.groups.${title}`)} headingIcon={<Icon className="size-4" />}>
          {title === "videos" && base.videoTools && base.videoTools !== "Ready" &&
            <div className="px-4 pt-3"><Banner tone="warning">{t(`settings.videoTools.${base.videoTools}`)}</Banner></div>}
          <div className="@container">
            {fields.map(key => <Controller key={key} name={key} control={form.control} render={({ field, fieldState }) => {
              const { min, max } = range(key);
              const scale = unitSize(key);
              const displayed = field.value == null ? null : field.value / scale;
              const id = "support-" + key;
              return <div className="grid items-center gap-x-4 gap-y-1 border-b border-[var(--borde)] px-4 py-3 last:border-none @md:grid-cols-[minmax(0,1fr)_12rem] [&>div]:contents [&>div>p]:col-span-full [&_input]:w-20 [&_input]:text-right">
                <FormField label={label(key)} htmlFor={id} describedBy={id + "-hint"} error={fieldState.error?.message}>
                  <NumberField key={revision} value={displayed} name={key} unit={t(`settings.units.${key}`, { count: displayed ?? 0 })}
                    disabled={save.isPending} onChange={value => {
                      field.onChange(value === null ? null : value * scale);
                      form.clearErrors(key);
                      if (key === "closedRetentionDays") form.clearErrors("inactiveRetentionDays");
                    }} />
                </FormField>
                <span className="col-start-1 text-xs text-[var(--t2)]" id={id + "-hint"}>
                  {t(`settings.hints.${key}`, { min: format.formatInteger(min), max: format.formatInteger(max) })}
                </span>
              </div>;
            }} />)}
          </div>
        </Section>
        {title === "requests" && budget.section}</Fragment>)}
      </form>
    </Page>
    <ConfirmDialog open={!!review && !checking && !edit.isBlocked} onOpenChange={open => { if (!open) { setReview(undefined); setReason(""); } }}
      title={t("settings.confirm")} description={t(changesIncidents ? "settings.incidentScope" : "settings.scope")} confirmLabel={t("settings.save")}
      confirmDisabled={!reason.trim()} pending={save.isPending} pendingLabel={t("common:states.saving")}
      onConfirm={() => {
        if (!review || !reason.trim() || !edit.canAct() || !canManage() || save.isPending) return;
        const values: UpdateHelpdeskSettingsHttpRequest = { ...review, version, reason: reason.trim() };
        for (const key of ["dailyIncidentLimit", "videoMaxBytes", "videoMaxDurationSeconds", "videoGrantsPerHour"] as const) {
          if (!changed.includes(key)) delete values[key];
        }
        save.mutate({ body: values, markApplied: proposing?.markApplied });
      }}
      notice={review && <>
        <DetailGrid layout="summary" aria-label={t("settings.review")} items={[...budget.summary(review), ...changed.flatMap(key => {
          const before = base[key];
          const after = review[key];
          if (before == null || after == null) return [];
          return [{ key, label: label(key), value: t("settings.change", {
            before: format.formatInteger(before / unitSize(key)), after: format.formatInteger(after / unitSize(key)),
            unit: t(`settings.units.${key}`, { count: after / unitSize(key) }),
          }) }];
        })]} />
        {changed.map(key => {
          const after = review[key];
          return (key === "closedRetentionDays" || key === "inactiveRetentionDays") && after != null && after < base[key]
            ? <Banner key={key} tone="warning">{t(`settings.warnings.${key}`, { days: format.formatInteger(after) })}</Banner> : null;
        })}
        <FormField label={t("settings.reason")} required>
          <Textarea maxLength={bounds.reason.maxLength} value={reason} disabled={save.isPending} onChange={event => setReason(event.target.value)} />
        </FormField>
      </>} />
    {edit.leaveDialog}
  </>;
}
