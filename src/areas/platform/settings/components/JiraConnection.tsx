/** Una sola conexión de Plataforma. El permiso de configuración es independiente de los módulos consumidores. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link2 } from "lucide-react";
import { useEffect, useEffectEvent, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ApiError } from "@/shared/api/ApiError";
import { useRetryAfterCountdown, useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { ConcurrencyBanner } from "@/shared/ui/ConcurrencyBanner";
import { FormField } from "@/shared/ui/FormField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Spinner } from "@/shared/ui/Spinner";
import { EmailField } from "@/shared/ui/fields/EmailField";
import { DateText } from "@/shared/ui/format/DateText";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import {
  fetchJiraConnection, jiraFields, jiraQueryKey, jiraSite, serviceAccountEmailCode, type JiraPermissionsResult, type JiraStatus, type JiraTestResult,
} from "../api/jiraConnection";
import { useJiraConnectionOperation } from "../lib/jiraConnectionOperation";
import { JiraPermissions } from "./JiraPermissions";

type Props = { operator: string; onDirty: (dirty: boolean) => void; ref: Ref<() => void> };
type Step = "status" | "edit" | "editConflict" | "review" | "rejected" | "conflict" | "denied";
const actions = "flex min-w-0 flex-wrap justify-end gap-2 max-md:justify-start";

export function JiraConnection({ operator, onDirty, ref }: Props) {
  const { t } = useTranslation(["platformSettings", "common"]);
  const [revision, setRevision] = useState(0);
  const query = useQuery({
    queryKey: jiraQueryKey(operator), queryFn: ({ signal }) => fetchJiraConnection(signal),
    gcTime: 0, staleTime: 0, retry: false, meta: { silent: true },
  });
  const wait = useRetryAfterOf(query.error);
  const denied = query.error instanceof ApiError && [401, 403, 404].includes(query.error.status);
  if (query.data && query.isFetchedAfterMount && !denied) {
    return <ConnectionEditor key={revision} operator={operator} onDirty={onDirty} ref={ref} read={query.data}
      readError={query.error} retry={() => void query.refetch()}
      reload={() => query.refetch().then(result => { if (result.isSuccess) setRevision(value => value + 1); })} />;
  }
  return <Section title={t("jira.title")} headingIcon={<Link2 className="size-4" />} phone="inset">
    <SectionFields>{query.isError
      ? <Banner tone="warning" action={<Button type="button" variant="link" disabled={wait.isRunning}
        onClick={() => void query.refetch()}>{wait.label || t("common:actions.retry")}</Button>}>{t("jira.failure")}</Banner>
      : <Spinner />}</SectionFields>
  </Section>;
}

function ConnectionEditor({ read, readError, retry, operator, onDirty, ref, reload }: Props & {
  read: JiraStatus; readError: unknown; retry: () => void; reload: () => Promise<void>;
}) {
  const { t } = useTranslation(["platformSettings", "common"]);
  const client = useQueryClient();
  const [status, setStatus] = useState(read);
  const readWait = useRetryAfterOf(readError);
  const rotate = status.configured;
  const currentFailed = status.lastTestSucceeded === false;
  const [step, setStep] = useState<Step>(currentFailed ? "rejected" : "status");
  const [failure, setFailure] = useState<ApiError>();
  const [keyError, setKeyError] = useState<"invalidKey" | "serviceAccountKey">();
  const emailHint = useId();
  const [permissions, setPermissions] = useState<JiraPermissionsResult | null>();
  const apiKey = useRef<HTMLInputElement>(null);
  const proof = useRef<string | null>(null);
  const testingSaved = useRef(false);
  const wait = useRetryAfterCountdown();
  const { form, version, resetTo } = useEditForm({
    read, toValues: value => ({ site: value.site ?? "", email: value.email ?? "", reason: "" }),
  });
  const { errors } = form.formState;
  const entering = step === "edit" || step === "editConflict";
  const editing = entering || step === "review";

  function reset(next: Step, source = status) {
    proof.current = null;
    setStep(next);
    setFailure(undefined);
    setKeyError(undefined);
    setPermissions(null);
    if (apiKey.current) apiKey.current.value = "";
    form.clearErrors();
    // Sin valores explícitos, react-hook-form restablece también el formulario general que contiene este bloque.
    if (next !== "edit" && next !== "editConflict" && next !== "conflict") {
      setStatus(source);
      resetTo(source);
    }
  }

  function adopt(saved: JiraStatus) {
    reset(saved.lastTestSucceeded === false ? "rejected" : "status", saved);
  }

  function showConflict(concurrent = false) {
    // El 409 puede anticipar otra versión o indicar que venció la prueba sin que cambiara la versión.
    reset(editing && (concurrent || read.version !== version) ? "editConflict" : "conflict");
  }

  function publish(saved: JiraStatus) {
    // Una lectura anterior a la escritura no puede devolver la pantalla a la versión previa.
    const queryKey = jiraQueryKey(operator);
    void client.cancelQueries({ queryKey, exact: true });
    client.setQueryData(queryKey, saved);
    adopt(saved);
  }

  function tested(result: JiraTestResult) {
    // Una prueba de la vigente registra el resultado y puede cambiar la versión aun si falla.
    if (testingSaved.current) {
      publish({ ...status, version: result.version, lastTestSucceeded: result.success, lastTestedAtUtc: result.testedAtUtc });
      setPermissions(result.permissions);
      return;
    }
    // El comprobante de una candidata solo sirve para la versión que se envió a probar.
    if (result.version !== version) { showConflict(); return; }
    if (!result.success) { reset("rejected"); return; }
    if (!result.testId || result.site.replace(/\/$/, "").toLowerCase() !== form.getValues("site").trim().replace(/\/$/, "").toLowerCase()
      || result.email.toLowerCase() !== form.getValues("email").toLowerCase()) {
      reset("rejected");
      return;
    }
    proof.current = result.testId;
    setPermissions(result.permissions);
    setStep("review");
  }

  const operation = useJiraConnectionOperation(operator, tested, publish, error => {
    if (error.status === 409 || error.status === 410) showConflict(error.status === 409);
    else if ([401, 403, 404].includes(error.status)) reset("denied");
    else if (error.code === serviceAccountEmailCode) {
      reset("edit");
      // Al renovar el correo no se edita: la clave es la que corresponde cambiar.
      if (rotate) setKeyError("serviceAccountKey");
      else form.setError("email", { message: t("jira.serviceAccountEmail") }, { shouldFocus: true });
    }
    else { wait.startFromError(error); setFailure(ApiError.client(error.status, "Jira.Unavailable")); }
  });
  // Una lectura de fondo no decide por quien edita. Retirá la clave y la prueba antes de mostrar la elección.
  const receiveRead = useEffectEvent((next: JiraStatus, error: unknown) => {
    if (!error && next.version === version) return;
    operation.cancel();
    if (editing) reset(next.version !== version ? "editConflict" : "edit");
    else if (!error) adopt(next);
  });
  useLayoutEffect(() => { receiveRead(read, readError); }, [read, readError]);

  function seeNew() {
    operation.cancel();
    if (read.version !== version) adopt(read);
    else {
      reset("conflict");
      void reload();
    }
  }
  const blocked = operation.busy || wait.isRunning;
  // El intento de salir retira la clave y el comprobante aunque el operador elija seguir editando.
  useImperativeHandle(ref, () => () => {
    operation.cancel();
    if (editing) reset("edit");
  });
  useEffect(() => {
    onDirty(editing || operation.busy);
    return () => onDirty(false);
  }, [onDirty, editing, operation.busy]);

  function validReason() {
    if (form.getValues("reason").trim()) return true;
    form.setError("reason", { message: t("jira.required") }, { shouldFocus: true });
    return false;
  }

  function test(saved: boolean) {
    if (blocked) return;
    testingSaved.current = saved;
    setFailure(undefined);
    setPermissions(null);
    if (saved) { operation.start({ test: { version } }); return; }
    const { site, email } = form.getValues();
    form.clearErrors();
    if (!rotate && !jiraSite.safeParse(site.trim()).success) {
      form.setError("site", { message: t("jira.invalidSite") }, { shouldFocus: true });
      return;
    }
    if (!rotate && !z.email().safeParse(email).success) {
      form.setError("email", { message: t("jira.invalidEmail") }, { shouldFocus: true });
      return;
    }
    const field = apiKey.current;
    if (!field || !/^[!-~]+$/u.test(field.value)) {
      setKeyError("invalidKey");
      field?.focus();
      return;
    }
    if (rotate && !validReason()) return;
    const value = field.value;
    field.value = "";
    operation.start({ test: { version, apiKey: value, ...(rotate ? {} : { site: site.trim(), email }) } });
  }

  function save() {
    if (blocked || step !== "review" || !proof.current || !validReason()) return;
    setFailure(undefined);
    operation.start({ save: { version, testId: proof.current, reason: form.getValues("reason").trim() } });
  }

  const label = step === "rejected" || step === "denied" || step === "conflict" ? "check"
    : step === "review" ? "passed" : currentFailed ? "check" : rotate ? "active" : "empty";
  const identity = <div className="min-w-0 grow wrap-anywhere">
    <strong className="text-sm">{form.getValues("site")}</strong>
    <p className="text-sm text-[var(--t2)]">{form.getValues("email")}</p>
  </div>;
  const reason = <FormField label={t("jira.reason")} required error={errors.reason?.message}>
    <Textarea rows={2} maxLength={jiraFields.reason.maxLength} {...form.register("reason")}
      onChangeCapture={() => form.clearErrors("reason")} disabled={operation.busy} />
  </FormField>;
  const cancel = <Button type="button" variant="outline" disabled={operation.busy}
    onClick={() => adopt(read)}>{t("common:actions.cancel")}</Button>;

  return <Section title={t("jira.title")} headingIcon={<Link2 className="size-4" />} phone="inset"
    meta={<span className="rounded-full bg-[var(--marca-t)] px-2 py-1 text-xs font-semibold text-[var(--marca-tx)]">
      {t(`jira.${label}`)}</span>}>
    <SectionFields className="grid min-w-0 gap-3 text-sm" >
      {readError != null && <Banner tone="warning" role="alert"
        action={<Button type="button" variant="link" disabled={readWait.isRunning} onClick={retry}>
          {readWait.label || t("common:actions.retry")}</Button>}>{t("jira.readFailed")}</Banner>}
      {step === "editConflict" && <ConcurrencyBanner conflict isDirty message={t("jira.editConflict")}
        onContinueEditing={() => setStep("edit")} onSeeNew={seeNew} />}
      {failure && <Banner tone="warning" role="alert">{wait.label || t(step === "review" ? "jira.saveFailed" : "jira.failure")}</Banner>}
      {step === "status" && <div className="flex min-w-0 flex-wrap items-center gap-3">
        {rotate ? <>
          {identity}
          <div className={actions}>
            <Button type="button" variant="outline" pending={operation.busy} disabled={wait.isRunning}
              onClick={() => test(true)}>{t("jira.test")}</Button>
            <Button type="button" disabled={blocked} onClick={() => reset("edit")}>{t("jira.rotate")}</Button>
          </div>
          <div className="grid basis-full gap-1 text-[var(--t2)]">
            {status.lastTestedAtUtc && status.lastTestSucceeded &&
              <p>{t("jira.tested")} <DateText kind="dateTime" value={status.lastTestedAtUtc} /></p>}
            {status.changedAtUtc && <p className="wrap-anywhere">{t("jira.updated")} <DateText kind="dateTime" value={status.changedAtUtc} />
              {status.changedBy && <> {t("jira.by", { name: status.changedBy })}</>}</p>}
          </div>
          <div className="min-w-0 basis-full empty:hidden"><JiraPermissions result={permissions} /></div>
        </> : <>
          <div className="min-w-0 grow"><strong>{t("jira.intro")}</strong>
            <p className="text-[var(--t2)]">{t("jira.introHelp")}</p></div>
          <Button type="button" onClick={() => reset("edit")}>{t("jira.configure")}</Button>
        </>}
      </div>}
      {entering && <>
        {rotate ? <>{identity}<Banner>{t("jira.rotateHelp")}</Banner></> : <p>{t("jira.account")}</p>}
        <div className="grid min-w-0 gap-3 lg:grid-cols-2">
          {!rotate && <>
            <FormField label={t("jira.site")} required error={errors.site?.message}>
              <Input type="url" autoComplete="off" {...form.register("site")} maxLength={jiraFields.site.maxLength}
                onChangeCapture={() => form.clearErrors("site")} disabled={operation.busy} />
            </FormField>
            <div className="grid min-w-0 content-start gap-1">
              <Controller control={form.control} name="email" render={({ field }) =>
                <FormField label={t("jira.email")} required error={errors.email?.message} describedBy={emailHint}>
                  <EmailField {...field} onChange={value => { field.onChange(value ?? ""); form.clearErrors("email"); }}
                    autoComplete="off" maxLength={jiraFields.email.maxLength} disabled={operation.busy} />
                </FormField>} />
              <p id={emailHint} className="text-xs wrap-anywhere text-[var(--t2)]">{t("jira.emailHint")}</p>
            </div>
          </>}
          <FormField label={t(rotate ? "jira.newKey" : "jira.key")} required error={keyError && t(`jira.${keyError}`)}>
            <Input ref={apiKey} type="password" autoComplete="new-password" maxLength={jiraFields.apiKey.maxLength}
              onChange={() => setKeyError(undefined)} disabled={operation.busy} />
          </FormField>
          {rotate && reason}
        </div>
        <p className="text-[var(--t2)]">{t("jira.protected")}</p>
        <div className={actions}>{cancel}
          <Button type="button" pending={operation.busy} disabled={wait.isRunning}
            onClick={() => test(false)}>{t(rotate ? "jira.testNew" : "jira.test")}</Button></div>
      </>}
      {step === "review" && <>
        {identity}
        <Banner>{t("jira.success")}</Banner>
        <JiraPermissions result={permissions} />
        {reason}
        <p>{t("jira.audit")}</p>
        <div className={actions}>
          <Button type="button" variant="outline" disabled={operation.busy} onClick={() => reset("edit")}>{t("jira.edit")}</Button>
          <Button type="button" pending={operation.busy} disabled={wait.isRunning} onClick={save}>{t("jira.review")}</Button>
        </div>
      </>}
      {step === "rejected" && <>
        {rotate && identity}
        <Banner tone="warning"><strong>{t("jira.rejected")}</strong>
          <span className="block">{t("jira.retryHelp")}</span>
          {rotate && <span className="block">{t("jira.unchanged")}</span>}
        </Banner>
        <div className={actions}>
          {rotate && <Button type="button" variant="outline" pending={operation.busy} disabled={wait.isRunning}
            onClick={() => test(true)}>{t("jira.testAgain")}</Button>}
          <Button type="button" disabled={blocked} onClick={() => reset("edit")}>{t("jira.reviewAccess")}</Button>
        </div>
      </>}
      {step === "conflict" && <ConcurrencyBanner conflict isDirty={false} onContinueEditing={() => {}} onSeeNew={() => void reload()}
        texts={{ message: t("jira.conflict"), seeNew: t("jira.reload") }} />}
      {step === "denied" && <Banner tone="warning">{t("jira.revoked")}</Banner>}
    </SectionFields>
  </Section>;
}
