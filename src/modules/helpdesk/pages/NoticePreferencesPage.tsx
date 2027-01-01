/** V3F-Preferencias. Los avisos opcionales de WhatsApp no cambian la campana ni conceden permisos. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, MessageCircle } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { matchPath, useLocation, useNavigate } from "react-router";
import { z } from "zod";
import { sessionSignal } from "@/auth/sessionScope";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { isConcurrencyConflict, isGenericApiError, isNotFoundError, isRateLimitError } from "@/shared/api/errorMessage";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { useResourceAction } from "@/shared/hooks/useResourceAction";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { ConcurrencyBanner } from "@/shared/ui/ConcurrencyBanner";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { Section, SectionFields } from "@/shared/ui/Section";
import { toastSuccess } from "@/shared/ui/sonner";
import { Switch } from "@/shared/ui/switch";
import { homeOf } from "@/tenancy/access";
import { requestAccess } from "../access";
import { fetchHelpdeskRequest } from "../api/helpdesk";
import { fetchNoticePreferences, noticePreferencesRoot, saveNoticePreferences, type Motives, type NoticePreferences } from "../api/noticePreferences";
import { RequestNotices } from "../components/RequestNotices";
import { helpdeskPath, requestRoute } from "../paths";

const choices = ["reply", "resolution", "reopening"] as const;
const toValues = ({ reply, resolution, reopening }: NoticePreferences): Motives => ({ reply, resolution, reopening });
type Submission = Parameters<typeof saveNoticePreferences>[0];

export function NoticePreferencesPage({ me }: ModuleContentProps) {
  const { t } = useTranslation("helpdeskNotices");
  const allowed = requestAccess(me) === "allowed";
  const [lost, setLost] = useState(false);
  const key = [...noticePreferencesRoot, "own", me.id, me.activeTenantId] as const;
  const query = useQuery({
    queryKey: key, queryFn: ({ signal }) => fetchNoticePreferences(signal), enabled: allowed && !lost,
    gcTime: 0, staleTime: 0, retry: false, meta: { silent: true, refreshesScreenOnForbidden: true },
  });
  if (!allowed) return null;
  if (lost || isNotFoundError(query.error)) return <NotFoundPage homePath={homeOf("business")} />;
  if (query.isError && (!query.data || (query.error instanceof ApiError && [401, 403].includes(query.error.status))))
    return <LoadErrorPage screen={t("title")} failure={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data || !query.isFetchedAfterMount) return <Page title={t("title")}><FormSkeleton /></Page>;
  return <Editor me={me} read={query.data} queryKey={key} onLost={() => setLost(true)} refresh={async () => {
    const result = await query.refetch();
    return result.isSuccess ? result.data : undefined;
  }} />;
}

function Editor({ me, read, queryKey, onLost, refresh }: ModuleContentProps & {
  read: NoticePreferences; queryKey: readonly unknown[]; onLost: () => void; refresh: () => Promise<NoticePreferences | undefined>;
}) {
  const { t } = useTranslation(["helpdeskNotices", "common"]);
  const { phone } = useAppChrome();
  const location = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const mounted = useMountedRef();
  const [failure, setFailure] = useState<unknown>();
  const [needsReload, setNeedsReload] = useState(false);
  const wait = useRetryAfterOf(failure);
  const { form, version, resetTo } = useEditForm({ read, toValues });
  const { isDirty, defaultValues } = form.formState;
  const origin = useRef(sessionSignal());
  const sending = useRef<Submission | null>(null);
  // El aviso de red puede sobrevivir al intento. Sólo conserva su vigencia hasta la próxima edición o salida.
  const latest = useRef<{ sent: Submission; initial: NoticePreferences; retired: boolean } | null>(null);
  const available = read.whatsappAvailable && read.phoneVerified;
  // Si el canal se cae, se retiran las altas sin guardar antes de pintar. Las bajas y la versión original se conservan.
  useLayoutEffect(() => {
    if (available) return;
    for (const key of choices) {
      if (defaultValues?.[key] || !form.getValues(key)) continue;
      if (latest.current) latest.current.retired = true;
      form.setValue(key, false, { shouldDirty: true });
    }
  }, [available, defaultValues, form]);
  const org = me.organizations.find(item => item.id === me.activeTenantId)?.name;
  const from = location.state?.from;
  const request = typeof from === "string" && matchPath(requestRoute, from.split("?")[0]);
  const requestId = request && z.uuid().safeParse(request.params.id);
  const back = phone ? "/avisos" : requestId && requestId.success ? from : helpdeskPath;

  function current() {
    const active = client.getQueryData<typeof me>(currentUserQueryKey);
    return mounted.current && !origin.current.aborted && active?.id === me.id
      && active.activeTenantId === me.activeTenantId && requestAccess(active) === "allowed";
  }
  const conflictTexts = { message: t("conflict"), seeNew: t("reload") };
  async function seeNew() {
    latest.current = null;
    const fresh = await refresh();
    if (!fresh || !current() || !edit.canAct()) return;
    resetTo(fresh);
    setFailure(undefined);
    setNeedsReload(false);
  }
  const edit = useEditPage({
    isDirty: isDirty && !needsReload, error: failure, conflict: conflictTexts,
    onNavigationAttempt: () => { latest.current = null; },
    onContinueEditing: () => setFailure(undefined),
    onSeeNew: seeNew,
  });
  function owns(sent: Submission) {
    return latest.current?.sent === sent && current() && edit.canAct();
  }
  const action = useResourceAction<Submission>({ isCurrent: owns });
  const save = useMutation<NoticePreferences, Error, Submission>({
    mutationFn: submission => action.guarded(async sent => {
      // El corte impide reenviar un alta. No invalida la respuesta del PUT que ya llegó al servidor.
      if (latest.current?.retired) throw new DOMException("", "AbortError");
      try {
        return await saveNoticePreferences(sent);
      } catch (error) {
        if (isNotFoundError(error) && owns(sent)) onLost();
        // Solo se retira el reintento de red o 5xx. El conflicto, la revocación y la espera siguen vigentes.
        if (latest.current?.retired && isGenericApiError(error) && !isRateLimitError(error))
          throw new DOMException("", "AbortError");
        throw error;
      }
    })(submission),
    gcTime: 0, retry: false,
    meta: { ...action.meta, handlesRateLimit: true },
    onSuccess: async (value, sent) => {
      if (!owns(sent)) return;
      await client.cancelQueries({ queryKey, exact: true });
      if (!owns(sent)) return;
      const cached = client.getQueryData<NoticePreferences>(queryKey);
      let saved = value;
      if (cached?.version === value.version) {
        // La lectura ya vio la escritura y puede traer otro estado del canal.
        saved = cached;
      } else if (cached && cached.version !== sent.version) {
        // Otra sesión escribió. Al concluir esta edición, releer sin pisar su versión en caché.
        const fresh = await refresh();
        if (!owns(sent)) return;
        if (!fresh) {
          // El PUT terminó. Hasta revisar la otra versión se muestra solo la última lectura, sin habilitar escrituras.
          latest.current = null;
          setNeedsReload(true);
          return;
        }
        saved = fresh;
      } else {
        if (cached && cached !== latest.current?.initial)
          saved = { ...cached, ...toValues(value), version: value.version };
        client.setQueryData(queryKey, saved);
      }
      latest.current = null;
      resetTo(saved);
      setFailure(undefined);
      toastSuccess(t("saved"));
    },
    onError: (error, sent) => {
      if (!owns(sent) || error.name === "AbortError") return;
      if (!(error instanceof ApiError && error.isNetworkError)) latest.current = null;
      setFailure(error);
    },
    onSettled: (_value, _error, sent) => { if (sending.current === sent) sending.current = null; },
  });
  const conflict = needsReload || isConcurrencyConflict(failure);
  const pending = action.isPending || save.isPending;
  const busy = pending || edit.isBlocked || conflict || wait.isRunning;
  const canEnable = (key: keyof Motives) => available || defaultValues?.[key] === true;
  const reason = !read.whatsappAvailable ? "unavailable" : !read.phoneVerified ? "phone"
    : !read.windowOpen ? read.templateAvailable ? "outside" : "template" : undefined;

  function submit(values: Motives) {
    if (!current() || !edit.canAct() || busy || !isDirty || sending.current || choices.some(key => values[key] && !canEnable(key))) return;
    const sent = { ...values, version };
    sending.current = sent;
    latest.current = { sent, initial: read, retired: false };
    setFailure(undefined);
    save.mutate(sent);
  }

  return <>
    <Page title={t("title")} summary={org} phoneBody="gray" footerActions banner={needsReload
      ? <ConcurrencyBanner conflict isDirty={false} onSeeNew={seeNew} onContinueEditing={() => setFailure(undefined)} texts={conflictTexts} />
      : <>{edit.banner}{edit.formError}</>}
      backTo={{ to: back, label: t("common:actions.cancel") }}
      actions={<>
        <Button variant="outline" type="button" disabled={pending} onClick={() => navigate(back)}>{t("common:actions.cancel")}</Button>
        {!conflict && <Button type="submit" form="notice-preferences" disabled={!isDirty || wait.isRunning} pending={pending}>
          {wait.label || t("save")}
        </Button>}
      </>}>
      <div className="grid items-start gap-3.5 max-md:mx-3 max-md:mt-3 lg:grid-cols-2">
        {reason && <div className="lg:col-span-2"><Banner tone={reason === "outside" ? "info" : "warning"}>
          <span>{t(reason)}</span>{!available && <span className="block">{t("onlyDisable")}</span>}
        </Banner></div>}
        <form id="notice-preferences" noValidate aria-label={t("title")} className="grid gap-3" onSubmit={event => void form.handleSubmit(submit)(event)}>
          <Section title={t("receive")} headingIcon={<Bell className="size-4" />}>
            {choices.map(name => <Controller key={name} name={name} control={form.control} render={({ field }) =>
              <label className="flex items-center gap-3 border-b border-[var(--borde)] px-4 py-3 text-sm last:border-none">
                <span className="grow"><strong>{t(name)}</strong>
                  <span className="block text-[var(--t2)]">{t(`${name}Help`)}</span></span>
                <Switch aria-label={t(name)} ref={field.ref} checked={needsReload ? read[name] : field.value} onCheckedChange={value => {
                  latest.current = null;
                  field.onChange(value);
                }}
                  disabled={busy || (!field.value && !canEnable(name))} />
              </label>} />)}
          </Section>
          <Banner>{t("group")}</Banner>
        </form>
        <div className="grid gap-3">
          <Section title={t("where")} headingIcon={<MessageCircle className="size-4" />}>
            <SectionFields className="flex items-center gap-3 text-sm">
              <div className="grow"><strong>{t("channel")}</strong><p className="text-[var(--t2)]">{t("sender")}</p></div>
              <span>{t(available && (read.windowOpen || read.templateAvailable) ? "active" : "inactive")}</span>
            </SectionFields>
          </Section>
          {requestId && requestId.success && <CurrentRequest id={requestId.data} scope={queryKey} />}
        </div>
      </div>
    </Page>
    {edit.leaveDialog}
  </>;
}

// Solo se ofrece el ajuste del pedido si el acceso actual puede volver a leerlo y participa.
function CurrentRequest({ id, scope }: { id: string; scope: readonly unknown[] }) {
  const detail = useQuery({
    queryKey: [...scope, "context", id], queryFn: ({ signal }) => fetchHelpdeskRequest("organization", id, signal),
    retry: false, gcTime: 0, meta: { silent: true, refreshesScreenOnForbidden: true },
  });
  if (!detail.isSuccess || !detail.isFetchedAfterMount || detail.data.request.id !== id) return null;
  return <RequestNotices id={id} number={detail.data.request.number} status={detail.data.request.status} variant="preferences" />;
}
