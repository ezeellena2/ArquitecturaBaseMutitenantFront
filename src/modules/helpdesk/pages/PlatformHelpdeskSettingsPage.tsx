import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, CircleHelp, Clock, Paperclip, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { validationConstraints } from "@/shared/api/generated/validation";
import { isReauthenticationCancelled } from "@/shared/api/recentAuthentication";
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

const groups = [
  { title: "requests", icon: CircleHelp, fields: ["requestsPerHour", "dailyIncidentLimit"] },
  { title: "captures", icon: Paperclip, fields: ["maxCaptures", "maxCaptureMegabytes"] },
  { title: "resolved", icon: CircleCheck, fields: ["confirmationDays"] },
  { title: "retention", icon: Clock, fields: ["closedRetentionDays", "inactiveRetentionDays"] },
] as const;
type Limit = typeof groups[number]["fields"][number];
type Draft = { [Key in keyof Pick<HelpdeskSettingsResponse, Limit>]: number | null };
const bounds = validationConstraints.UpdateHelpdeskSettingsHttpRequest;
const cover = { leading: <SlidersHorizontal className="size-5" /> };

// Solo pasan a revisión los controles de esta versión de la pantalla.
function toDraft(data: HelpdeskSettingsResponse): Draft {
  const { requestsPerHour, dailyIncidentLimit, maxCaptures, maxCaptureMegabytes,
    closedRetentionDays, inactiveRetentionDays, confirmationDays } = data;
  return { requestsPerHour, dailyIncidentLimit, maxCaptures, maxCaptureMegabytes,
    closedRetentionDays, inactiveRetentionDays, confirmationDays };
}

/** Plat-SO-Limites. El permiso para configurar no implica acceso a la bandeja. */
export function PlatformHelpdeskSettingsPage({ me }: ModuleContentProps) {
  const allowed = platformSettingsAccess(me) === "allowed";
  const { t } = useTranslation("platformHelpdesk");
  const query = useQuery({
    queryKey: helpdeskSettingsQueryKey,
    queryFn: ({ signal }) => fetchHelpdeskSettings(signal),
    enabled: allowed,
    meta: { silent: true, blocksView: true },
  });
  if (!allowed) return null;
  if (!query.data && query.isError) return <LoadErrorPage screen={t("settings.title")} failure={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data) return <Page title={t("settings.title")} cover={cover} phoneBody="gray"><FormSkeleton zones={3} /></Page>;
  return <LimitsEditor key={me.id} read={query.data} refresh={async () => {
    const result = await query.refetch();
    return result.isSuccess ? result.data : undefined;
  }} />;
}

function LimitsEditor({ read, refresh }: { read: HelpdeskSettingsResponse; refresh: () => Promise<HelpdeskSettingsResponse | undefined> }) {
  const { t } = useTranslation(["platformHelpdesk", "common"]);
  const format = useFormat();
  const client = useQueryClient();
  const mounted = useMountedRef();
  const { form, version, resetTo } = useEditForm({ read, toValues: toDraft });
  const [base, setBase] = useState(read);
  // Durante la convivencia, los servidores anteriores omiten los topes que desconocen.
  const visible = groups.map(group => ({
    ...group,
    fields: group.fields.filter(key => (key !== "dailyIncidentLimit" && key !== "confirmationDays") || base[key] != null),
  })).filter(group => group.fields.length > 0);
  const keys: Limit[] = visible.flatMap(({ fields }) => [...fields]);
  const [review, setReview] = useState<Draft>();
  const [reason, setReason] = useState("");
  const [failure, setFailure] = useState<unknown>(null);
  const [revision, setRevision] = useState(0);
  const { isDirty } = form.formState;
  function reset(values: HelpdeskSettingsResponse) {
    resetTo(values);
    setBase(values);
    setRevision(current => current + 1);
    setFailure(null);
    setReason("");
  }
  const edit = useEditPage({
    isDirty,
    error: failure,
    conflict: { message: t("settings.conflict"), seeNew: t("settings.reload") },
    onContinueEditing: () => setFailure(null),
    onSeeNew: () => void refresh().then(fresh => { if (fresh && mounted.current && edit.canAct()) reset(fresh); }),
  });
  const save = useMutation({
    mutationFn: (body: UpdateHelpdeskSettingsHttpRequest) => updateHelpdeskSettings(body),
    onSuccess: result => {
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
    if (!edit.canAct() || !isDirty || save.isPending) return;
    let first: Limit | undefined;
    for (const key of keys) {
      const { minimum: min, maximum: max } = bounds[key];
      const value = values[key];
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
    else setReview(values);
  }
  const changed = review ? keys.filter(key => base[key] !== review[key]) : [];
  const changesIncidents = changed.includes("dailyIncidentLimit");
  return <>
    <Page title={t("settings.title")} summary={t("settings.summary")} cover={cover}
      phoneBody="gray" footerActions banner={<>{edit.banner}{edit.formError}</>}
      actions={<>
        <Button type="button" variant="outline" disabled={!isDirty || save.isPending} onClick={() => reset(read)}>{t("settings.discard")}</Button>
        <Button type="submit" form="support-limits" disabled={!isDirty} pending={save.isPending}>{t("settings.review")}</Button>
      </>}>
      <form id="support-limits" noValidate aria-label={t("settings.title")} className="flex flex-col gap-3.5 max-md:mx-3 max-md:mt-3"
        onSubmit={form.handleSubmit(reviewDraft)}>
        {visible.map(({ title, icon: Icon, fields }) => <Section key={title} title={t(`settings.groups.${title}`)} headingIcon={<Icon className="size-4" />}>
          <div className="@container">
            {fields.map(key => <Controller key={key} name={key} control={form.control} render={({ field, fieldState }) => {
              const { minimum: min, maximum: max } = bounds[key];
              const id = "support-" + key;
              return <div className="grid items-center gap-x-4 gap-y-1 border-b border-[var(--borde)] px-4 py-3 last:border-none @md:grid-cols-[minmax(0,1fr)_12rem] [&>div]:contents [&>div>p]:col-span-full [&_input]:w-20 [&_input]:text-right">
                <FormField label={label(key)} htmlFor={id} describedBy={id + "-hint"} error={fieldState.error?.message}>
                  <NumberField key={revision} value={field.value ?? null} name={key} unit={t(`settings.units.${key}`, { count: field.value ?? 0 })}
                    disabled={save.isPending} onChange={value => {
                      field.onChange(value);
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
        </Section>)}
      </form>
    </Page>
    <ConfirmDialog open={!!review && !edit.isBlocked} onOpenChange={open => { if (!open) { setReview(undefined); setReason(""); } }}
      title={t("settings.confirm")} description={t(changesIncidents ? "settings.incidentScope" : "settings.scope")} confirmLabel={t("settings.save")}
      confirmDisabled={!reason.trim()} pending={save.isPending} pendingLabel={t("common:states.saving")}
      onConfirm={() => {
        if (!review || !reason.trim() || !edit.canAct() || save.isPending) return;
        const { dailyIncidentLimit, ...values } = review;
        save.mutate({ ...values, ...(changesIncidents && { dailyIncidentLimit }), version, reason: reason.trim() });
      }}
      notice={review && <>
        <DetailGrid layout="summary" aria-label={t("settings.review")} items={changed.flatMap(key => {
          const before = base[key];
          const after = review[key];
          if (before == null || after == null) return [];
          return [{ key, label: label(key), value: t("settings.change", {
            before: format.formatInteger(before), after: format.formatInteger(after),
            unit: t(`settings.units.${key}`, { count: after }),
          }) }];
        })} />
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
