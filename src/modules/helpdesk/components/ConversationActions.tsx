/** Un borrador por apertura del pedido. Una respuesta aceptada no se reenvía al actualizar. */
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { sessionSignal } from "@/auth/sessionScope";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import type { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { MeResponse } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useResourceAction } from "@/shared/hooks/useResourceAction";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { Textarea } from "@/shared/ui/textarea";
import { helpdeskAccess } from "../access";
import { refreshRequest, replyLimit, sendReply } from "../api/conversation";

interface Props {
  id: string;
  reply: boolean;
  refresh: boolean;
  disabled: boolean;
  onRefresh: () => Promise<void>;
  onLost: () => void;
}

interface Submission { text?: string; signal: AbortSignal }

export function ConversationActions({ id, reply, refresh, disabled, onRefresh, onLost }: Props) {
  const { t } = useTranslation(["helpdeskRequests", "common"]);
  const { data: me } = useCurrentUser();
  const client = useQueryClient();
  const [text, setText] = useState("");
  const [failure, setFailure] = useState<ApiError>();
  const wait = useRetryAfterOf(failure);
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);

  function active({ signal }: Submission) {
    const account = client.getQueryData<MeResponse>(currentUserQueryKey);
    return !signal.aborted && !!account && account.id === me?.id && account.activeTenantId === me.activeTenantId
      && helpdeskAccess(account) === "allowed";
  }
  const action = useResourceAction<Submission>({
    isCurrent: active,
    onError(error) {
      if ([401, 403, 404].includes(error.status)) onLost();
      else {
        setFailure(error);
        if (error.status === 409) void onRefresh();
      }
    },
  });
  const send = useIdempotentMutation(action.guarded(async ({ text, signal }, key: string) => {
    if (text === undefined) await refreshRequest(id, key, signal);
    else await sendReply(id, text, key, signal);
  }, (_, sent) => {
    if (sent.text !== undefined) setText("");
    void onRefresh();
  }), {
    gcTime: 0, meta: { ...action.meta, handlesError: true },
    sameOperation: (a, b) => a.text === b.text,
    signal: sent => sent.signal,
  });
  const busy = send.isPending || action.isPending;
  const blocked = disabled || busy || wait.isRunning;
  function submit(value?: string) {
    if (blocked || current.current || (value === undefined ? !refresh : !reply || !value.trim())) return;
    const controller = new AbortController();
    const sent = { text: value, signal: AbortSignal.any([controller.signal, sessionSignal()]) };
    if (!active(sent)) return;
    current.current = controller;
    setFailure(undefined);
    send.mutate(sent, { onSettled: () => { current.current = null; send.reset(); } });
  }

  return <>
    {failure && <FormError message={[apiErrorMessage(failure, t), wait.label].filter(Boolean).join(" ")} />}
    <div className="flex min-w-0 flex-wrap items-end justify-end gap-2">
      {reply && <>
        <Textarea className="min-h-11 min-w-0 flex-1" rows={1} maxLength={replyLimit} disabled={busy || disabled}
          aria-label={t("conversation.reply")} placeholder={t("conversation.placeholder")}
          value={text} onChange={event => setText(event.target.value)} />
        <Button type="button" disabled={blocked || !text.trim()} onClick={() => submit(text)}>
          <Send aria-hidden="true" />{t("conversation.send")}
        </Button>
      </>}
      {refresh && <Button type="button" variant="outline" size="icon" aria-label={t("conversation.refresh")}
        disabled={blocked || !!text.trim()} onClick={() => submit()}><RefreshCw aria-hidden="true" /></Button>}
    </div>
  </>;
}
