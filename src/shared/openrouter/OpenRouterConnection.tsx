/** El adaptador se aporta por ámbito. Durante la transición la aplicación sin transporte sigue sin mostrar el panel. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link2 } from "lucide-react";
import { createContext, useContext, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { sessionSignal } from "@/auth/sessionScope";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { createRequestUuid } from "@/shared/api/requestUuid";
import type { MeResponse } from "@/shared/api/types";
import { useRetryAfterCountdown, useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { ConcurrencyBanner } from "@/shared/ui/ConcurrencyBanner";
import { FormField } from "@/shared/ui/FormField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Spinner } from "@/shared/ui/Spinner";
import { DateText } from "@/shared/ui/format/DateText";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import { activeOrganization } from "@/tenancy/access";
import { canConnect, connectionLimits, connectionStatus, type OpenRouterConnectionApi, type OpenRouterStatus } from "./connection";
import { safeFailure, useConnectionOperation } from "./useConnectionOperation";

const Transport = createContext<OpenRouterConnectionApi | null>(null);

export function OpenRouterConnectionProvider({ value, children }: { value: OpenRouterConnectionApi; children: ReactNode }) {
  return <Transport.Provider value={value}>{children}</Transport.Provider>;
}

type Props = { scope: OpenRouterConnectionApi["scope"]; sessionKey: string; onDirty: (dirty: boolean) => void; ref?: Ref<(mode?: "discard") => void> };
type Scope = Props & { me: MeResponse; api: OpenRouterConnectionApi };
type Step = "status" | "edit" | "review" | "rejected" | "conflict" | "denied" | "unknown";
const actions = "flex min-w-0 flex-wrap justify-end gap-2 max-md:justify-start max-md:[&_button]:px-3 max-md:[&_button]:text-[0.8125rem]";
const denied = (error: unknown) => error instanceof ApiError && [401, 403, 404].includes(error.status);

export function OpenRouterConnection(props: Props) {
  const api = useContext(Transport);
  if (api?.scope !== props.scope || !props.sessionKey) return null;
  return <AuthorizedPanel {...props} api={api} />;
}

function AuthorizedPanel(props: Props & { api: OpenRouterConnectionApi }) {
  const { data: me, isError } = useCurrentUser();
  const instance = useMemo(() => createRequestUuid(), [props.api, props.scope, props.sessionKey, me?.id, me?.activeTenantId]);
  if (isError || !canConnect(props.scope, me)) return null;
  return <ConnectionRead key={instance} {...props} me={me} />;
}

function ConnectionRead(props: Scope) {
  const { api, me, scope, sessionKey } = props;
  const { t } = useTranslation(["openRouter", "common"]);
  const client = useQueryClient();
  const [session] = useState(sessionSignal);
  const [retired, setRetired] = useState(false);
  const [revision, setRevision] = useState(0);
  const queryKey = ["openRouter", scope, sessionKey];
  useLayoutEffect(() => {
    const retire = () => setRetired(true);
    session.addEventListener("abort", retire);
    return () => session.removeEventListener("abort", retire);
  }, [session]);

  function authorized() {
    const actor = client.getQueryData<MeResponse>(currentUserQueryKey);
    return !session.aborted && canConnect(scope, actor) && actor.id === me.id && actor.activeTenantId === me.activeTenantId;
  }
  const query = useQuery({
    queryKey, gcTime: 0, staleTime: 0, retry: false, meta: { silent: true }, enabled: !retired,
    queryFn: async ({ signal }) => {
      const lifetime = AbortSignal.any([signal, session]);
      if (!authorized()) throw ApiError.client(403, "OpenRouter.Denied");
      try {
        const status = connectionStatus.parse(await api.get(lifetime));
        if (!authorized() || lifetime.aborted) throw ApiError.client(403, "OpenRouter.Denied");
        return status;
      } catch (error) { throw safeFailure(error); }
    },
  });
  const wait = useRetryAfterOf(query.error);
  if (retired || session.aborted) return null;
  if (query.data && query.isFetchedAfterMount && !query.isError) {
    function publish(status: OpenRouterStatus) {
      void client.cancelQueries({ queryKey, exact: true });
      client.setQueryData(queryKey, status);
    }
    async function reload() {
      const result = await query.refetch();
      if (result.isSuccess && authorized()) setRevision(value => value + 1);
    }
    return <Editor {...props} key={revision} session={session} authorized={authorized} status={query.data}
      publish={publish} reload={() => void reload()} />;
  }
  return <Section title={t("title")} headingIcon={<Link2 className="size-4" />} phone="inset">
    <SectionFields>{query.isError
      ? <Banner tone="warning" action={!denied(query.error) && <Button type="button" variant="link" disabled={wait.isRunning}
          onClick={() => void query.refetch()}>{wait.label || t("common:actions.retry")}</Button>}>
          {t(denied(query.error) ? "denied" : "unavailable")}</Banner>
      : <Spinner />}</SectionFields>
  </Section>;
}

function Editor({ api, scope, me, status, ref, onDirty, session, authorized, publish, reload }: Scope & {
  session: AbortSignal; authorized: () => boolean; status: OpenRouterStatus; publish: (value: OpenRouterStatus) => void; reload: () => void;
}) {
  const { t } = useTranslation(["openRouter", "common"]);
  const [step, setStep] = useState<Step>("status");
  const [invalid, setInvalid] = useState(false);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const proof = useRef<string | null>(null);
  const wait = useRetryAfterCountdown();
  const { form, version, resetTo } = useEditForm({ read: status, toValues: () => ({ reason: "" }) });
  const editing = step === "edit" || step === "review";
  const rotate = status.configured;
  const name = activeOrganization(me)?.name;

  function reset(next: Step, read = status) {
    proof.current = null;
    if (input.current) input.current.value = "";
    setInvalid(false);
    setFailed(false);
    if (next !== "edit") resetTo(read);
    setStep(next);
  }

  const operation = useConnectionOperation(api, session, authorized, result => {
    if ("saved" in result) {
      reset("status", result.saved);
      publish(result.saved);
    } else if (result.current) {
      // La prueba de la clave vigente también escribe. La versión resultante solo se obtiene al releer.
      setRefreshing(true);
      reload();
    } else if (!result.tested.success || !result.tested.testId) reset("rejected");
    else {
      proof.current = result.tested.testId;
      setStep("review");
    }
  }, error => {
    if (denied(error)) reset("denied");
    else if (error.status === 409 || error.status === 410) reset("conflict");
    else if (step === "review" && (error.status === 0 || error.status >= 500)) reset("unknown");
    else {
      wait.startFromError(error);
      setFailed(true);
    }
  });

  const newRead = useEffectEvent((next: OpenRouterStatus) => {
    if (next.version === version) return;
    operation.cancel();
    reset(editing ? "conflict" : "status", next);
  });
  useLayoutEffect(() => { newRead(status); }, [status]);
  useImperativeHandle(ref, () => (mode?: "discard") => {
    operation.cancel();
    if (editing) reset(mode === "discard" ? "status" : "edit");
  });
  const busy = refreshing || operation.busy;
  const blocked = busy || wait.isRunning;
  useEffect(() => {
    onDirty(editing || busy);
    return () => onDirty(false);
  }, [editing, busy, onDirty]);

  function validReason() {
    if (form.getValues("reason").trim()) return true;
    form.setError("reason", { message: t("required") }, { shouldFocus: true });
    return false;
  }
  function testKey() {
    if (blocked) return;
    const field = input.current;
    if (!field || !/^[!-~]+$/u.test(field.value)) {
      setInvalid(true);
      field?.focus();
      return;
    }
    if (rotate && !validReason()) return;
    const apiKey = field.value;
    field.value = "";
    setFailed(false);
    operation.submit({ test: { version, apiKey } });
  }
  function save() {
    if (blocked || !proof.current || !validReason()) return;
    setFailed(false);
    operation.submit({ save: { version, testId: proof.current, reason: form.getValues("reason").trim() } });
  }

  const reason = <FormField label={t("reason")} required error={form.formState.errors.reason?.message}>
    <Textarea rows={1} className="min-h-9 max-md:min-h-11" maxLength={connectionLimits.reason} {...form.register("reason")}
      onChangeCapture={() => form.clearErrors("reason")} disabled={busy} />
  </FormField>;
  const cancel = <Button type="button" variant="outline" disabled={busy}
    onClick={() => reset("status")}>{t("common:actions.cancel")}</Button>;
  const currentFailed = status.lastTestSucceeded === false;
  const label = step === "review" ? "proof" : step === "conflict" ? "expired"
    : step === "rejected" || step === "denied" || step === "unknown" || currentFailed ? "check"
    : rotate ? "active" : `${scope}.empty`;
  const scopeText = <p className="text-[var(--t2)]">{t(`${scope}.scope`, { name })}</p>;
  const owner = <strong>{t(`${scope}.owner`, { name })}</strong>;
  return <Section title={t("title")} headingIcon={<Link2 className="size-4" />} phone="inset"
    meta={<span role="status" className="rounded-full bg-[var(--marca-t)] px-2 py-1 text-xs max-md:px-1.5 max-md:text-[0.6875rem] font-semibold text-[var(--marca-tx)]">
      {t(label)}</span>}>
    <SectionFields className="grid min-w-0 gap-3 text-sm wrap-anywhere max-md:[&_button]:min-h-11">
      {failed && <Banner tone="warning" role="alert">{wait.label || t("failed")}</Banner>}
      {step === "status" && <>
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1 basis-80"><strong>{t(rotate ? `${scope}.account` : `${scope}.intro`, { name })}</strong>{scopeText}</div>
          <div className={actions}>
            {rotate && <Button type="button" variant="outline" pending={busy} disabled={blocked}
              onClick={() => { setFailed(false); operation.submit({ test: { version } }); }}>{t("test")}</Button>}
            <Button type="button" disabled={blocked} onClick={() => reset("edit")}>{t(rotate ? "rotate" : `${scope}.start`)}</Button>
          </div>
        </div>
        {currentFailed && <Banner tone="warning">{t("currentFailed")} {t("verify")}</Banner>}
        {rotate && <div className="grid gap-1 text-[var(--t2)]">
          {status.lastTestSucceeded && status.lastTestedAtUtc && <p>{t("tested")} <DateText kind="dateTime" value={status.lastTestedAtUtc} /></p>}
          {status.changedAtUtc && <p>{t("changed")} <DateText kind="dateTime" value={status.changedAtUtc} /></p>}
        </div>}
      </>}
      {step === "edit" && <>
        <div>{owner}{rotate ? <p className="text-[var(--t2)]">{t("rotateHelp")}</p> : scopeText}</div>
        <div className="grid min-w-0 gap-3 lg:grid-cols-2">
          <FormField label={t(rotate ? "newKey" : "key")} required error={invalid ? t("invalid") : undefined}>
            <Input ref={input} type="password" autoComplete="new-password" disabled={busy} maxLength={connectionLimits.apiKey}
              onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} onChange={() => setInvalid(false)} />
          </FormField>
          {rotate && reason}
        </div>
        <p className="text-[var(--t2)]">{t("protected")}</p>
        <div className={actions}>{cancel}<Button type="button" pending={busy} disabled={blocked}
          onClick={testKey}>{t(rotate ? "newTest" : "test")}</Button></div>
      </>}
      {step === "review" && <>
        {owner}<Banner>{t(`${scope}.passed`)}</Banner>{reason}
        <p className="text-[var(--t2)]">{t("audit")}</p>
        <div className={actions}>
          <Button type="button" variant="outline" disabled={busy} onClick={() => reset("edit")}>{t("edit")}</Button>
          <Button type="button" pending={busy} disabled={blocked} onClick={save}>{t("save")}</Button>
        </div>
      </>}
      {step === "rejected" && <>
        {owner}<Banner tone="warning"><strong>{t("rejected")}</strong>
          <span className="block">{t("verify")} {rotate && t("unchanged")}</span></Banner>
        <div className={actions}>{cancel}<Button type="button" onClick={() => reset("edit")}>{t("review")}</Button></div>
      </>}
      {(step === "conflict" || step === "unknown") && <>
        {owner}<ConcurrencyBanner conflict isDirty={false} onContinueEditing={() => {}} onSeeNew={reload}
          texts={{ message: t(step), seeNew: t("reload") }} />
      </>}
      {step === "denied" && <Banner tone="warning">{t("denied")}</Banner>}
    </SectionFields>
  </Section>;
}
