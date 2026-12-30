/** La respuesta y el borrado corresponden a la versión y al episodio vistos en el panel. */
import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { sessionSignal } from "@/auth/sessionScope";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import type { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isNotFoundError, isStateConflict } from "@/shared/api/errorMessage";
import type { MeResponse } from "@/shared/api/types";
import { sameRequestBody, useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceAction } from "@/shared/hooks/useResourceAction";
import { parseUtcInstant } from "@/shared/time/parseUtcInstant";
import { isPast, now } from "@/shared/time/serverClock";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { Textarea } from "@/shared/ui/textarea";
import { deleteOthersAccess, helpdeskAccess } from "../access";
import { confirmResolution, deleteRequest, explanationLimit, type ConversationDetail } from "../api/conversation";

interface Props {
  detail: ConversationDetail;
  onClose: () => void;
  onLost: () => void;
  onRefresh: () => Promise<void>;
}

type Decision = { version: number } | { fixed: boolean; resolution: string; text?: string };
type Submission = { decision: Decision; signal: AbortSignal };

export function RequestResolution(props: Props) {
  const { data: me } = useCurrentUser();
  const { request, resolution, version, confirmUntilUtc, can } = props.detail;
  if (!me || helpdeskAccess(me) !== "allowed" || (!can.confirm && !can.delete)) return null;
  const org = me.organizations.find(item => item.id === me.activeTenantId)?.name;
  if (!org) return null;
  const scope = [me.id, me.activeTenantId, request.id, version, resolution, confirmUntilUtc, can.confirm, can.delete];
  return <Episode key={JSON.stringify(scope)} {...props} me={me} org={org} />;
}

function Episode({ detail, onClose, onLost, onRefresh, me, org }: Props & { me: MeResponse; org: string }) {
  const { t } = useTranslation(["helpdeskRequests", "common"]);
  const format = useFormat();
  const client = useQueryClient();
  const { request, resolution, version, confirmUntilUtc, can } = detail;
  const deadline = can.confirm && resolution ? confirmUntilUtc : null;
  const [expired, setExpired] = useState(() => !!deadline && isPast(deadline));
  const [reason, setReason] = useState<string>();
  const [deleting, setDeleting] = useState(false);
  const [result, setResult] = useState<"changed" | "done">();
  const [failure, setFailure] = useState<ApiError>();
  const wait = useRetryAfterOf(failure);
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);

  useEffect(() => {
    if (!deadline || expired) return;
    let timer: ReturnType<typeof setTimeout>;
    function check() {
      clearTimeout(timer);
      if (!deadline) return;
      const remaining = parseUtcInstant(deadline).getTime() - now();
      if (remaining <= 0) { setExpired(true); setReason(undefined); }
      else timer = setTimeout(check, Math.min(Math.ceil(remaining), 2_147_483_647));
    }
    check();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [deadline, expired]);

  function active({ signal }: Submission) {
    const account = client.getQueryData<MeResponse>(currentUserQueryKey);
    return !signal.aborted && account?.id === me.id && account.activeTenantId === me.activeTenantId
      && helpdeskAccess(account) === "allowed" && deleteOthersAccess(account) === deleteOthersAccess(me);
  }
  const action = useResourceAction<Submission>({
    isCurrent: active,
    onError(error) {
      current.current = null;
      const { status, code } = error;
      if (isNotFoundError(error) || status === 403 || status === 401) {
        setReason(undefined);
        setResult("done");
        onLost();
      } else if (isStateConflict(error) || (status === 409 && code !== "Request.InProgress")) {
        setReason(undefined);
        setResult("changed");
        void onRefresh();
      } else setFailure(error);
    },
  });
  const send = useIdempotentMutation(action.guarded(({ decision, signal }, key: string) =>
    "version" in decision ? deleteRequest(request.id, decision.version, signal)
      : confirmResolution(request.id, decision, key, signal),
  (_, { decision }) => {
    setReason(undefined);
    setResult("done");
    if ("version" in decision) onClose();
    else void onRefresh();
  }), {
    gcTime: 0, meta: { ...action.meta, handlesError: true },
    sameOperation: (a, b) => sameRequestBody(a.decision, b.decision),
    signal: sent => sent.signal,
  });

  function submit(decision: Decision) {
    if (current.current || result || wait.isRunning) return;
    if ("fixed" in decision && (!deadline || isPast(deadline))) { setExpired(true); return; }
    const controller = new AbortController();
    const sent = { decision, signal: AbortSignal.any([controller.signal, sessionSignal()]) };
    if (!active(sent)) return;
    current.current = controller;
    setFailure(undefined);
    // El panel puede quedar abierto tras la respuesta. Soltá también el cuerpo que observa la mutación.
    send.mutate(sent, { onSettled: () => send.reset() });
  }

  if (result === "done") return null;
  if (result === "changed") return <Banner>{t("resolution.changed")}</Banner>;
  const busy = action.isPending || send.isPending;
  const blocked = busy || wait.isRunning;
  const error = failure && <FormError message={[apiErrorMessage(failure, t), wait.label].filter(Boolean).join(" ")} />;
  const remove = t("resolution.delete");
  return <>
    {can.delete && version != null && <>
      <Button type="button" variant="icon" size="icon" aria-label={remove} disabled={blocked}
        className="justify-self-end" onClick={() => { setFailure(undefined); setDeleting(true); }}>
        <Trash2 aria-hidden="true" />
      </Button>
      <ConfirmDialog open={deleting} title={t("resolution.deleteTitle")} destructive confirmLabel={remove}
        description={t("resolution.deleteBody", { org })} pending={busy} confirmDisabled={wait.isRunning}
        onOpenChange={setDeleting} onConfirm={() => submit({ version })}
        notice={<><DetailGrid items={[
          { key: "number", label: t("resolution.request"), value: request.number || <EmptyValue /> },
          { key: "title", label: t("resolution.title"), value: request.title },
        ]} />{error}</>} />
    </>}
    {!deleting && error}
    {expired && <Banner>{t("resolution.expired")}</Banner>}
    {deadline && resolution && !expired && <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
      {reason === undefined ? <>
        <div className="min-w-0 grow max-md:basis-full">
          <strong>{t("resolution.question")}</strong>
          <p className="text-sm text-[var(--t2)]">{t("resolution.until", { date: format.formatDate(deadline) })}</p>
        </div>
        <Button type="button" variant="outline" disabled={blocked}
          onClick={() => { setFailure(undefined); setReason(""); }}>{t("resolution.problem")}</Button>
        <Button type="button" pending={busy} disabled={wait.isRunning}
          onClick={() => submit({ fixed: true, resolution })}>{t("resolution.fixed")}</Button>
      </> : <>
        <div className="min-w-0 grow basis-full">
          <FormField label={t("resolution.reason")} required>
            <Textarea maxLength={explanationLimit} value={reason} onChange={event => setReason(event.target.value)} disabled={busy} />
          </FormField>
        </div>
        <Button type="button" variant="outline" disabled={busy}
          onClick={() => { setReason(undefined); setFailure(undefined); send.reset(); }}>{t("common:actions.cancel")}</Button>
        <Button type="button" pending={busy} disabled={!reason.trim() || wait.isRunning}
          onClick={() => submit({ fixed: false, resolution, text: reason.trim() })}>{t("resolution.reopen")}</Button>
      </>}
    </div>}
  </>;
}
