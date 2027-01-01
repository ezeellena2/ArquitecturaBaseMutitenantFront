/** B14. El servidor determina la acción disponible, incluso si un pedido ambiguo aparece como frenado. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { sessionSignal } from "@/auth/sessionScope";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import type { MeResponse } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useFormat } from "@/shared/format/useFormat";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { useUnsavedWork } from "@/shared/hooks/useUnsavedWork";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { PickerInline } from "@/shared/ui/PickerInline";
import { manageDeliveryAccess, platformHelpdeskAccess } from "../access";
import { platformHelpdeskQueryRoot } from "../api/helpdesk";
import { applyIntervention, fetchIntervention, verifyOperator, type Intervention } from "../api/jiraIntervention";
import type { PlatformHelpdeskRequestDetailResponse as Detail } from "../api/types";

export function JiraIntervention({ row }: { row: Detail }) {
  const { data: me } = useCurrentUser();
  if (!me || platformHelpdeskAccess(me) !== "allowed" || manageDeliveryAccess(me) !== "allowed") return null;
  return <Offer key={JSON.stringify([me.id, row.request.id, row.deliveryState])} operator={me.id} row={row} />;
}

function Offer({ operator, row }: { operator: string; row: Detail }) {
  const { t } = useTranslation(["platformHelpdesk", "common"]);
  const id = row.request.id;
  const [revision, setRevision] = useState(0);
  const query = useQuery({
    queryKey: ["helpdesk-intervention", operator, id, row.deliveryState],
    queryFn: ({ signal }) => fetchIntervention(id, AbortSignal.any([signal, sessionSignal()])),
    gcTime: 0, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false,
    meta: { silent: true, refreshesScreenOnForbidden: true },
  });
  const wait = useRetryAfterOf(query.error);
  if (query.error instanceof ApiError && [401, 403, 404, 409].includes(query.error.status)) return null;
  if (query.isError) return <FormError message={<>
    {apiErrorMessage(query.error, t)}
    <Button type="button" variant="link" disabled={query.isFetching || wait.isRunning} onClick={() => void query.refetch()}>
      {wait.label || t("common:actions.retry")}
    </Button>
  </>} />;
  if (!query.isFetchedAfterMount || !query.data) return null;
  return <Review key={JSON.stringify([revision, query.data])} operator={operator} row={row} offer={query.data}
    reload={restart => void query.refetch().then(result => {
      // Tras «Volver a leer» la oferta puede seguir idéntica si el servidor no llegó a guardar.
      if (restart && result.isSuccess && result.fetchStatus === "idle") setRevision(value => value + 1);
    })} />;
}

function Review({ operator, row, offer, reload }: { operator: string; row: Detail; offer: Intervention; reload: (restart: boolean) => void }) {
  const { t } = useTranslation(["platformHelpdesk", "common"]);
  const client = useQueryClient();
  const mounted = useMountedRef();
  const format = useFormat();
  const [key, choose] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [review, setReview] = useState(false);
  const [code, setCode] = useState("");
  const [failure, setFailure] = useState<unknown>();
  const [status, setStatus] = useState<"ready" | "busy" | "changed" | "unsure" | "denied" | "done">("ready");
  const wait = useRetryAfterOf(failure);
  const active = useRef<AbortController | null>(null);
  const attempt = useRef<{ code: string; signal: AbortSignal } | null>(null);
  useEffect(() => () => { active.current?.abort(); attempt.current = null; }, []);
  useUnsavedWork(status !== "done" && status !== "denied" && (!!key || !!reason || review));
  // La caché de mutaciones no recibe el código ni el motivo.
  const verify = useIdempotentMutation((_: void, requestKey) => {
    const current = attempt.current;
    if (!current) throw new DOMException("", "AbortError");
    return verifyOperator(current.code, requestKey, current.signal);
  }, { gcTime: 0, meta: { handlesError: true }, sameOperation: () => false });
  const link = offer.action === "Link";
  const options = offer.candidates.map(item => ({ value: item.key, label: item.key + " · " + format.formatDateTime(item.createdAtUtc) }));
  const selected = options.find(item => item.value === key);
  const valid = !!reason.trim() && (!link || !!selected);
  const busy = status === "busy";
  const blocked = status === "changed" || status === "unsure";
  // La confirmación con autenticador usa la longitud corta. La mayor admite códigos de recuperación.
  const digits = validationConstraints.PlatformReauthenticationHttpRequest.code.minLength;
  const complete = code.length === digits && /^\d+$/u.test(code);

  function cancel() {
    if (active.current) return;
    setCode("");
    setFailure(undefined);
    if (!review) { setReason(""); choose(null); }
    setReview(false);
  }

  async function refresh() {
    await client.invalidateQueries({ queryKey: platformHelpdeskQueryRoot });
    if (mounted.current) reload(blocked);
  }

  async function confirm() {
    if (active.current || !valid || !review || !complete || status !== "ready" || wait.isRunning) return;
    const controller = new AbortController();
    active.current = controller;
    const signal = AbortSignal.any([controller.signal, sessionSignal()]);
    attempt.current = { code, signal };
    setCode("");
    setFailure(undefined);
    setStatus("busy");
    let sending = false;
    try {
      await verify.mutateAsync();
      attempt.current = null;
      signal.throwIfAborted();
      const current = client.getQueryData<MeResponse>(currentUserQueryKey);
      if (!current || current.id !== operator || platformHelpdeskAccess(current) !== "allowed" || manageDeliveryAccess(current) !== "allowed") {
        setStatus("denied");
        return;
      }
      sending = true;
      await applyIntervention(row.request.id, { action: offer.action, version: offer.version, key, reason: reason.trim() }, signal);
      if (!signal.aborted) {
        setStatus("done");
        await refresh();
      }
    } catch (error) {
      if (signal.aborted) return;
      setFailure(error);
      const http = error instanceof ApiError ? error.status : 0;
      if (sending && [401, 403, 404].includes(http)) setStatus("denied");
      else if (sending && http === 409) setStatus("changed");
      else if (sending && (!http || http >= 500)) setStatus("unsure");
      else setStatus("ready");
    } finally {
      active.current = null;
      attempt.current = null;
    }
  }

  if (status === "denied") return <FormError message={t("intervention.denied")} />;
  if (status === "done") return null;
  const message = failure instanceof ApiError && failure.code === "Auth.TwoFactor.Invalid"
    ? t("intervention.invalid") : failure ? apiErrorMessage(failure, t) : null;
  return <section className="grid min-w-0 gap-3 rounded-xl border border-[var(--borde)] bg-[var(--superficie)] p-4 text-sm wrap-anywhere">
    <h3 className="font-semibold">{review
      ? t(link ? "intervention.confirmLink" : "intervention.confirmResume")
      : t(link ? "intervention.link" : "intervention.resume")}</h3>
    {!review ? <>
      <p className="text-[0.8125rem] text-[var(--t2)]">{!link ? t("intervention.check")
        : t(options.length === 2 ? "intervention.two" : "intervention.many")}</p>
      {link && <PickerInline label={t("intervention.choices")} options={options} value={key} onChange={choose} />}
      <FormField label={t("intervention.reason")} required>
        <Input className="max-md:placeholder:text-[0.8125rem]" value={reason} onChange={event => setReason(event.target.value)} placeholder={t("intervention.why")}
          maxLength={validationConstraints.HelpdeskInterventionHttpRequest.reason.maxLength} />
      </FormField>
      <p className="text-[0.8125rem] text-[var(--t2)]">{t("intervention.next")}</p>
    </> : <>
      <p className="text-[var(--t2)]">{t("intervention.subject", { organization: row.organizationName, title: row.request.title })}</p>
      {selected && <strong>{selected.label}</strong>}
      <div>{t("intervention.reason")}<p className="text-[var(--t2)]">{reason.trim()}</p></div>
      {!blocked && <>
        <FormField label={t("intervention.code")} required>
          <Input inputMode="numeric" autoComplete="one-time-code" value={code} maxLength={digits} disabled={busy}
            placeholder={t("intervention.digits")} onChange={event => setCode(event.target.value)} />
        </FormField>
        <p className="text-[0.8125rem] text-[var(--t2)]">{t("intervention.audit")}</p>
      </>}
    </>}
    {blocked ? <FormError message={t(status === "changed" ? "intervention.changed" : "intervention.unsure")} />
      : message && <FormError message={message} />}
    <div className="flex flex-wrap justify-end gap-2">
      {blocked ? <Button type="button" onClick={() => void refresh()}>{t("intervention.reload")}</Button> : <>
        <Button type="button" variant="outline" disabled={busy} onClick={cancel}>{t("common:actions.cancel")}</Button>
        {review ? <Button type="button" disabled={!complete || !valid || wait.isRunning} pending={busy} onClick={() => void confirm()}>
          {wait.label || t(link ? "intervention.submitLink" : "intervention.submitResume")}
        </Button> : <Button type="button" disabled={!valid} onClick={() => setReview(true)}>
          {t(link ? "intervention.reviewLink" : "intervention.reviewResume")}
        </Button>}
      </>}
    </div>
  </section>;
}
