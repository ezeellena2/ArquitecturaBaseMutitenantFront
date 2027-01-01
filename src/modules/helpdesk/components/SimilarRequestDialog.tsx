/** El resultado orienta. Solo la ficha vigente y la lectura completa permiten ofrecer la adhesión. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import type { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { MeResponse } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useResourceAction } from "@/shared/hooks/useResourceAction";
import { Button } from "@/shared/ui/button";
import { DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Spinner } from "@/shared/ui/Spinner";
import { Textarea } from "@/shared/ui/textarea";
import { requestAccess } from "../access";
import { replyLimit, type ConversationDetail } from "../api/conversation";
import { fetchHelpdeskRequest, helpdeskQueryRoot } from "../api/helpdesk";
import { joinRequest, type JoinBody } from "../api/similar";
import { RequestConversation } from "./RequestConversation";

interface Props { id: string; session: AbortSignal; close: () => void; retire: () => void; returnFocus: () => void }
interface Submission { body: JoinBody; signal: AbortSignal }

export function SimilarRequestDialog({ id, session, close, retire, returnFocus }: Props) {
  const { t } = useTranslation(["helpdeskNew", "common"]);
  const { data: me } = useCurrentUser();
  const client = useQueryClient();
  const instance = useId();
  const [lost, setLost] = useState(false);
  const [joinedMessageId, setJoinedMessageId] = useState<string>();
  const [review, setReview] = useState<number>();
  const [text, setText] = useState("");
  const [failure, setFailure] = useState<ApiError>();
  const sending = useRef<AbortController | null>(null);
  useEffect(() => () => sending.current?.abort(), []);
  const query = useQuery({
    queryKey: [...helpdeskQueryRoot, "detail", id, instance],
    queryFn: ({ signal }) => fetchHelpdeskRequest("organization", id, AbortSignal.any([signal, session])),
    gcTime: 0, staleTime: 0, retry: false, enabled: !lost,
    meta: { silent: true, refreshesScreenOnForbidden: true },
  });
  const detail: (ConversationDetail & { can: { join?: boolean } }) | undefined =
    query.isSuccess && query.data.request.id === id && !query.data.request.isPrivate ? query.data : undefined;
  const organization = me?.organizations.find(item => item.id === me.activeTenantId);
  const closed = detail && detail.request.status !== "Received" && detail.request.status !== "InProgress";
  const unavailable = lost || (!query.isPending && !detail);
  const drop = useEffectEvent(retire);
  useEffect(() => { if (closed || unavailable) drop(); }, [closed, unavailable]);
  const wait = useRetryAfterOf(failure);
  const action = useResourceAction<Submission>({
    isCurrent({ signal }) {
      const current = client.getQueryData<MeResponse>(currentUserQueryKey);
      return !signal.aborted && !!current && current.id === me?.id && current.activeTenantId === me.activeTenantId
        && requestAccess(current) === "allowed";
    },
    onError(error) {
      if ([401, 403, 404].includes(error.status)) setLost(true);
      else {
        setFailure(error);
        if (error.status === 409) void query.refetch();
      }
    },
  });
  const mutation = useIdempotentMutation(action.guarded(
    ({ body, signal }, key: string) => joinRequest(id, body, key, signal),
    message => {
      setJoinedMessageId(message.id);
      setText("");
      void query.refetch();
      void client.invalidateQueries({ queryKey: [...helpdeskQueryRoot, "list"] });
      void client.invalidateQueries({ queryKey: [...helpdeskQueryRoot, "messages", instance] });
    },
  ), {
    gcTime: 0, meta: { ...action.meta, handlesError: true }, signal: sent => sent.signal,
    sameOperation: (a, b) => a.body.version === b.body.version && a.body.text === b.body.text,
  });

  const busy = action.isPending || mutation.isPending;
  const changed = failure?.status === 409 || (review !== undefined && review !== detail?.version);
  const allowed = !closed && !unavailable && !changed && !joinedMessageId && !!organization && !!detail?.can.join && detail.version != null;
  function submit() {
    if (!allowed || query.isFetching || sending.current || session.aborted || review === undefined || busy || wait.isRunning) return;
    sending.current = new AbortController();
    const signal = AbortSignal.any([session, sending.current.signal]);
    setFailure(undefined);
    mutation.mutate({ body: { version: review, text: text.trim() || undefined }, signal },
      { onSettled: () => { sending.current = null; mutation.reset(); } });
  }
  if (session.aborted) return null;
  return <DialogContent onCloseAutoFocus={event => { event.preventDefault(); returnFocus(); }}>
    <DialogHeader>
      <DialogTitle>{t("similar.detail")}</DialogTitle>
      <DialogDescription className="wrap-anywhere">{organization?.name}</DialogDescription>
    </DialogHeader>
    <DialogBody>
      {joinedMessageId && !unavailable && <p role="status">{t("similar.joined")}</p>}
      {query.isPending && !lost && <Spinner />}
      {unavailable ? <p role="status">{t("similar.unavailable")}</p>
        : closed ? <p role="status">{t("similar.closed")}</p>
        : detail && <>
          <div className="flex flex-wrap items-center gap-2">
            {detail.request.number && <span className="text-xs text-[var(--t2)]">{detail.request.number}</span>}
            <strong className="wrap-anywhere">{detail.request.title}</strong>
          </div>
          <p className="wrap-anywhere whitespace-pre-wrap">{detail.description}</p>
          {changed && !joinedMessageId && <p role="status">{t("similar.changed")}</p>}
          <RequestConversation detail={detail} scope={instance} onClose={() => setLost(true)} joinedMessageId={joinedMessageId}
            preview={ready => allowed && (review === undefined
              ? <Button type="button" className="max-md:min-h-11" disabled={!ready || query.isFetching}
                  onClick={() => setReview(detail.version)}>{t("similar.also")}</Button>
              : <>
                <div className="grid gap-1">
                  <strong>{t("similar.share")}</strong>
                  <div id={instance} className="grid gap-1 text-sm text-[var(--t2)]">
                    <p>{t("similar.disclosure")}</p>
                    <p>{t("similar.audience")}</p>
                    <p>{t("similar.draft")}</p>
                  </div>
                </div>
                <FormField label={t("similar.comment")}>
                  <Textarea value={text} maxLength={replyLimit} disabled={busy} onChange={event => setText(event.target.value)} />
                </FormField>
                {failure && <FormError message={apiErrorMessage(failure, t)} />}
                <Button type="button" className="max-md:min-h-11" aria-describedby={instance} pending={busy} disabled={!ready || query.isFetching || wait.isRunning}
                  onClick={submit}>{wait.label || t("similar.join")}</Button>
              </>)} />
        </>}
    </DialogBody>
    <DialogFooter><Button type="button" variant="outline" onClick={close}>{t("similar.back")}</Button></DialogFooter>
  </DialogContent>;
}
