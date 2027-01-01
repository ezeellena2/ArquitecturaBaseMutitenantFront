/** La última página contigua acredita lo que se mostró. Una lectura en segundo plano no consume novedades. */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { sessionSignal } from "@/auth/sessionScope";
import { ApiError } from "@/shared/api/ApiError";
import { defaultPageSize } from "@/shared/api/pageSizes";
import { notificationsQueryKey } from "@/shared/api/queryKeys";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useCursorList } from "@/shared/hooks/useCursorList";
import { Button } from "@/shared/ui/button";
import { DateText } from "@/shared/ui/format/DateText";
import { FormError } from "@/shared/ui/FormError";
import { LoadMore } from "@/shared/ui/LoadMore";
import { Spinner } from "@/shared/ui/Spinner";
import { fetchMessages, markSeen, type ConversationDetail, type ConversationMessage, type ConversationPage } from "../api/conversation";
import { helpdeskQueryRoot } from "../api/helpdesk";
import { ConversationActions } from "./ConversationActions";
import { RequestResolution } from "./RequestResolution";

const lost = (error: unknown) => error instanceof ApiError && [401, 403, 404].includes(error.status);
const listKey = [...helpdeskQueryRoot, "list"];

function ReadReceipt({ id, page, onLost, reload }: {
  id: string; page?: ConversationPage; onLost: () => void; reload: () => void;
}) {
  const { t } = useTranslation(["helpdeskRequests", "common"]);
  const client = useQueryClient();
  const last = useRef<number | undefined>(undefined);
  const rejected = useRef<string | undefined>(undefined);
  const [failure, setFailure] = useState<unknown>();
  const [attempt, retry] = useState(0);
  const wait = useRetryAfterOf(failure);
  const denied = useEffectEvent(onLost);
  const reread = useEffectEvent(reload);
  const { seenRevision, receipt } = page ?? {};
  useEffect(() => {
    if (seenRevision == null || !receipt || rejected.current === receipt
      || (last.current != null && last.current >= seenRevision)) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([sessionSignal(), controller.signal]);
    let frame: number;
    let sent = false;
    function visible() {
      cancelAnimationFrame(frame);
      if (sent || document.visibilityState !== "visible") return;
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(async () => {
          if (signal.aborted || document.visibilityState !== "visible" || seenRevision == null || !receipt) return;
          sent = true;
          try {
            await markSeen(id, { seenRevision, receipt }, signal);
            if (signal.aborted) return;
            last.current = seenRevision;
            rejected.current = undefined;
            setFailure(undefined);
            void client.invalidateQueries({ queryKey: listKey });
            void client.invalidateQueries({ queryKey: notificationsQueryKey });
          } catch (error) {
            if (signal.aborted) return;
            if (lost(error)) denied();
            else {
              setFailure(error);
              if (error instanceof ApiError && error.status === 409) {
                const firstConflict = !rejected.current;
                rejected.current = receipt;
                if (firstConflict) reread();
              }
            }
          }
        });
      });
    }
    visible();
    document.addEventListener("visibilitychange", visible);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", visible);
      cancelAnimationFrame(frame);
    };
  }, [id, seenRevision, receipt, client, attempt]);
  if (!failure || !receipt || seenRevision == null) return null;
  function retryReading() {
    if (failure instanceof ApiError && failure.status === 409) reload();
    else {
      setFailure(undefined);
      retry(value => value + 1);
    }
  }
  return <FormError message={<>
    <span>{t("conversation.seenFailed")}</span>
    <Button type="button" variant="outline" disabled={wait.isRunning} onClick={retryReading}>
      {wait.label || t("common:actions.retry")}
    </Button>
  </>} />;
}

function Message({ item, ownJoin }: { item: ConversationMessage; ownJoin: boolean }) {
  const { t } = useTranslation("helpdeskRequests");
  return <li className={item.fromSupport
    ? "max-w-[90%] justify-self-start rounded-xl bg-[var(--fondo)] px-3 py-2"
    : "max-w-[90%] justify-self-end rounded-xl bg-[var(--marca-t)] px-3 py-2"}>
    <strong className="block wrap-anywhere text-xs">{item.authorName || t(item.fromSupport ? "conversation.support" : "conversation.author")}</strong>
    <p className="my-1 wrap-anywhere whitespace-pre-wrap text-sm">{item.text}</p>
    <div className="flex flex-wrap gap-2 text-xs text-[var(--t2)]">
      <DateText kind="dateTime" value={item.createdAtUtc} />
      {item.editedAtUtc && <span>{t("conversation.edited")} <DateText kind="dateTime" value={item.editedAtUtc} /></span>}
      {!item.fromSupport && item.deliveryState !== "Delivered" && <span>{t(`conversation.${item.deliveryState}`)}</span>}
      {ownJoin && !item.fromSupport && item.deliveryState === "Delivered" &&
        <span role="status">{t("conversation.joinDelivered")}</span>}
    </div>
  </li>;
}

export function RequestConversation({ detail, scope, onClose, preview, joinedMessageId }: {
  detail: ConversationDetail; scope: string; onClose: () => void;
  joinedMessageId?: string;
  /** En Similares se lee sin ofrecer acciones del autor. */
  preview?: (complete: boolean) => ReactNode;
}) {
  const { t } = useTranslation(["helpdeskRequests", "common"]);
  const { request: { id }, can } = detail;
  const client = useQueryClient();
  const instance = useId();
  const key = useMemo(() => [...helpdeskQueryRoot, "messages", scope, instance], [scope, instance]);
  const query = useCursorList(key, (after, signal) => fetchMessages(id, after, defaultPageSize, signal),
    { retainPreviousData: false, staleTime: 0, meta: { silent: true, refreshesScreenOnForbidden: true } });
  useEffect(() => () => client.removeQueries({ queryKey: key, exact: true }), [client, key]);
  const wait = useRetryAfterOf(query.error);
  const close = () => {
    onClose();
    void client.invalidateQueries({ queryKey: listKey });
    void client.invalidateQueries({ queryKey: notificationsQueryKey });
  };
  const denied = useEffectEvent(close);
  const forbidden = lost(query.error);
  useEffect(() => { if (forbidden) denied(); }, [forbidden]);
  if (forbidden) return null;
  const loaded = query.isFetchedAfterMount && !query.isPlaceholderData;
  const messages = loaded ? [...new Map(query.items.map(item => [item.id, item])).values()] : [];
  const page = loaded && query.isSuccess && !query.isFetching ? query.data.pages.at(-1) : undefined;
  const refresh = async () => { await client.invalidateQueries({ queryKey: helpdeskQueryRoot }); };
  const reply = !!can.reply && !can.confirm && !messages.some(item => !item.fromSupport && item.deliveryState !== "Delivered");
  return <section className="grid min-w-0 gap-3" aria-label={t("conversation.title")}>
    {query.isPending && <Spinner />}
    {messages.length > 0 && <ol className="grid min-w-0 gap-3">{messages.map(item =>
      <Message key={item.id} item={item} ownJoin={item.id === joinedMessageId} />)}</ol>}
    {query.isError ? <FormError message={<>
      <span>{t("conversation.partial")}</span>
      <Button type="button" variant="outline" disabled={wait.isRunning || query.isFetching}
        onClick={() => void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())}>
        {wait.label || t("common:actions.retry")}
      </Button>
    </>} /> : <LoadMore hasMore={query.hasNextPage} isLoading={query.isFetching}
      onLoadMore={() => void query.fetchNextPage({ cancelRefetch: false })} />}
    <ReadReceipt id={id} page={page} onLost={close} reload={() => void query.refetch()} />
    {preview ? preview(!!page && !page.hasMore) : loaded && <>
      <RequestResolution detail={detail} onRefresh={refresh} onClose={close} onLost={close} />
      <ConversationActions key={String(reply)} id={id} reply={reply} refresh={!!can.refresh}
        disabled={!page || page.hasMore} onRefresh={refresh} onLost={close} />
    </>}
  </section>;
}
