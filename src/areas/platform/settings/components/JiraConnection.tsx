/** Una sola conexión de Plataforma. El permiso de configuración es independiente de los módulos consumidores. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link2 } from "lucide-react";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ApiError } from "@/shared/api/ApiError";
import { useRetryAfterCountdown, useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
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
  fetchJiraConnection, jiraFields, jiraQueryKey, jiraSite, type JiraStatus, type JiraTestResult,
} from "../api/jiraConnection";
import { useJiraConnectionOperation } from "../lib/jiraConnectionOperation";

type Props = { operator: string; onDirty: (dirty: boolean) => void; ref: Ref<() => void> };
type Step = "status" | "edit" | "review" | "rejected" | "conflict" | "denied";
const actions = "flex min-w-0 flex-wrap justify-end gap-2 max-md:justify-start";

export function JiraConnection({ operator, onDirty, ref }: Props) {
  const { t } = useTranslation(["platformSettings", "common"]);
  const [revision, setRevision] = useState(0);
  const query = useQuery({
    queryKey: jiraQueryKey(operator), queryFn: ({ signal }) => fetchJiraConnection(signal),
    gcTime: 0, staleTime: 0, retry: false, meta: { silent: true },
  });
  const wait = useRetryAfterOf(query.error);
  if (query.isSuccess && query.isFetchedAfterMount) {
    return <ConnectionEditor key={JSON.stringify([query.data.version, revision])} operator={operator} onDirty={onDirty} ref={ref} status={query.data}
      reload={() => query.refetch().then(result => { if (result.isSuccess) setRevision(value => value + 1); })} />;
  }
  return <Section title={t("jira.title")} headingIcon={<Link2 className="size-4" />} phone="inset">
    <SectionFields>{query.isError
      ? <Banner tone="warning" action={<Button type="button" variant="link" disabled={wait.isRunning}
        onClick={() => void query.refetch()}>{wait.label || t("common:actions.retry")}</Button>}>{t("jira.failure")}</Banner>
      : <Spinner />}</SectionFields>
  </Section>;
}

function ConnectionEditor({ status, operator, onDirty, ref, reload }: Props & { status: JiraStatus; reload: () => Promise<void> }) {
  const { t } = useTranslation(["platformSettings", "common"]);
  const client = useQueryClient();
  const rotate = status.configured;
  const currentFailed = status.lastTestSucceeded === false;
  const [step, setStep] = useState<Step>(currentFailed ? "rejected" : "status");
  const [failure, setFailure] = useState<ApiError>();
  const [keyError, setKeyError] = useState(false);
  const apiKey = useRef<HTMLInputElement>(null);
  const proof = useRef<string | null>(null);
  const testingSaved = useRef(false);
  const wait = useRetryAfterCountdown();
  const defaultValues = { site: status.site ?? "", email: status.email ?? "", reason: "" };
  const form = useForm({ defaultValues });
  const { errors } = form.formState;
  const editing = step === "edit" || step === "review";

  function reset(next: Step) {
    proof.current = null;
    setStep(next);
    setFailure(undefined);
    setKeyError(false);
    if (apiKey.current) apiKey.current.value = "";
    form.clearErrors();
    // Sin valores explícitos, react-hook-form restablece también el formulario general que contiene este bloque.
    if (next !== "edit") form.reset(defaultValues);
  }

  function tested(result: JiraTestResult) {
    // Una prueba de la vigente registra el resultado y puede cambiar la versión aun si falla.
    if (testingSaved.current) {
      client.setQueryData<JiraStatus>(jiraQueryKey(operator), current => current?.version === status.version
        ? { ...current, version: result.version, lastTestSucceeded: result.success, lastTestedAtUtc: result.testedAtUtc }
        : undefined);
      if (result.version === status.version) reset(result.success ? "status" : "rejected");
      return;
    }
    // El comprobante de una candidata solo sirve para la versión que se envió a probar.
    if (result.version !== status.version) { reset("conflict"); return; }
    if (!result.success) { reset("rejected"); return; }
    if (!result.testId || result.site.replace(/\/$/, "").toLowerCase() !== form.getValues("site").trim().replace(/\/$/, "").toLowerCase()
      || result.email.toLowerCase() !== form.getValues("email").toLowerCase()) {
      reset("rejected");
      return;
    }
    proof.current = result.testId;
    setStep("review");
  }

  const operation = useJiraConnectionOperation(operator, tested, saved => {
    proof.current = null;
    client.setQueryData(jiraQueryKey(operator), saved);
  }, error => {
    if (error.status === 409 || error.status === 410) reset("conflict");
    else if ([401, 403, 404].includes(error.status)) reset("denied");
    else { wait.startFromError(error); setFailure(ApiError.client(error.status, "Jira.Unavailable")); }
  });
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
    if (saved) { operation.start({ test: { version: status.version } }); return; }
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
      setKeyError(true);
      field?.focus();
      return;
    }
    if (rotate && !validReason()) return;
    const value = field.value;
    field.value = "";
    operation.start({ test: { version: status.version, apiKey: value, ...(rotate ? {} : { site: site.trim(), email }) } });
  }

  function save() {
    if (blocked || step !== "review" || !proof.current || !validReason()) return;
    setFailure(undefined);
    operation.start({ save: { version: status.version, testId: proof.current, reason: form.getValues("reason").trim() } });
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
    onClick={() => reset(currentFailed ? "rejected" : "status")}>{t("common:actions.cancel")}</Button>;

  return <Section title={t("jira.title")} headingIcon={<Link2 className="size-4" />} phone="inset"
    meta={<span className="rounded-full bg-[var(--marca-t)] px-2 py-1 text-xs font-semibold text-[var(--marca-tx)]">
      {t(`jira.${label}`)}</span>}>
    <SectionFields className="grid min-w-0 gap-3 text-sm" >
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
        </> : <>
          <div className="min-w-0 grow"><strong>{t("jira.intro")}</strong>
            <p className="text-[var(--t2)]">{t("jira.introHelp")}</p></div>
          <Button type="button" onClick={() => reset("edit")}>{t("jira.configure")}</Button>
        </>}
      </div>}
      {step === "edit" && <>
        {rotate ? <>{identity}<Banner>{t("jira.rotateHelp")}</Banner></> : <p>{t("jira.account")}</p>}
        <div className="grid min-w-0 gap-3 lg:grid-cols-2">
          {!rotate && <>
            <FormField label={t("jira.site")} required error={errors.site?.message}>
              <Input type="url" autoComplete="off" {...form.register("site")} maxLength={jiraFields.site.maxLength}
                onChangeCapture={() => form.clearErrors("site")} disabled={operation.busy} />
            </FormField>
            <Controller control={form.control} name="email" render={({ field }) =>
              <FormField label={t("jira.email")} required error={errors.email?.message}>
                <EmailField {...field} onChange={value => { field.onChange(value ?? ""); form.clearErrors("email"); }}
                  autoComplete="off" maxLength={jiraFields.email.maxLength} disabled={operation.busy} />
              </FormField>} />
          </>}
          <FormField label={t(rotate ? "jira.newKey" : "jira.key")} required error={keyError ? t("jira.invalidKey") : undefined}>
            <Input ref={apiKey} type="password" autoComplete="new-password" maxLength={jiraFields.apiKey.maxLength}
              onChange={() => setKeyError(false)} disabled={operation.busy} />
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
        {reason}
        <p>{t("jira.audit")}</p>
        <div className={actions}>
          <Button type="button" variant="outline" disabled={operation.busy} onClick={() => reset("edit")}>{t("jira.edit")}</Button>
          <Button type="button" pending={operation.busy} disabled={wait.isRunning} onClick={save}>{t("jira.review")}</Button>
        </div>
      </>}
      {step === "rejected" && <>
        {rotate && identity}
        <Banner tone="warning"><strong>{t("jira.rejected")}</strong><span className="block">{t("jira.retryHelp")} {rotate && t("jira.unchanged")}</span></Banner>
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
