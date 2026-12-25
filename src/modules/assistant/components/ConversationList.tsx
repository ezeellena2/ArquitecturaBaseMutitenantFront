import { AssistantRuntimeProvider, ThreadListItemPrimitive, ThreadListPrimitive, useExternalStoreRuntime, type ThreadMessageLike } from "@assistant-ui/react";
import type { ReactNode } from "react";
import { MessagesSquare, Plus, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AssistantConversationSummaryResponse } from "@/modules/assistant/api/types";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { DateText } from "@/shared/ui/format/DateText";
import { Button } from "@/shared/ui/button";
import { RowActions, type RowAction } from "@/shared/ui/RowActions";
import { MoreVerticalIcon } from "@/shared/ui/icons";
import { InfoButton } from "@/shared/ui/InfoButton";
import { useFormat } from "@/shared/format/useFormat";
import { useCursorList } from "@/shared/hooks/useCursorList";
import { assistantConversationsQueryKey, fetchAssistantConversations, type AssistantScope } from "../api/assistant";
import type { AssistantLifetime } from "../runtime/assistantLifetime";
import { assistantConversationTitle } from "../lib/conversationTitle";

export interface ConversationListProps {
  scope: AssistantScope; lifetime: AssistantLifetime; enabled: boolean; selectedId: string | null; retentionDays: number;
  onSelect: (id: string) => void; onNew: () => void; actions: (conversation: AssistantConversationSummaryResponse) => readonly RowAction[];
  onActions?: (conversation: AssistantConversationSummaryResponse) => void;
  onRetentionInfo: () => void;
  toggle?: ReactNode;
}
function useConversationGroup(props: ConversationListProps, saved: boolean) {
  return useCursorList([...assistantConversationsQueryKey(props.scope, { saved }), "pages"],
    async (after, signal) => {
      const controller = props.lifetime.controller();
      try {
        const result = await fetchAssistantConversations(props.scope, { saved, cursor: after ?? undefined }, AbortSignal.any([signal, controller.signal]));
        props.lifetime.assertActive();
        signal.throwIfAborted();
        return result;
      } finally { props.lifetime.release(controller); }
    }, { enabled: props.enabled, retainPreviousData: false, meta: { silent: true } });
}
function Group({ saved, query, ...props }: ConversationListProps & { saved: boolean; query: ReturnType<typeof useConversationGroup> }) {
  const { t } = useTranslation("assistant");
  const format = useFormat();
  // Sin guardadas no va su título: solo, parece que falta algo.
  if (saved && !query.isError && query.items.length === 0 && !query.hasNextPage) return null;
  return <section className="flex flex-col">
    <h2 className="flex items-center gap-1.5 border-y border-[var(--borde)] bg-[var(--s2)] px-3 py-2 text-[0.78125rem] font-semibold text-[var(--t3)]">{t(saved ? "history.saved" : "history.recent")}
      {!saved ? <InfoButton tone="inherit" label={t("history.retention", { days: format.formatInteger(props.retentionDays) })} onClick={props.onRetentionInfo} /> : null}
    </h2>
    <ThreadListPrimitive.Items>{({ threadListItem }) => {
      const conversation = query.items.find((item) => item.id === threadListItem.id);
      if (!conversation) return null;
      const title = assistantConversationTitle(conversation, t);
      return <ThreadListItemPrimitive.Root className={`flex min-w-0 items-center gap-1 border-b border-[var(--borde)] pr-1 last:border-b-0 ${props.selectedId === conversation.id ? "bg-[var(--marca-t)] shadow-[inset_3px_0_0_var(--marca)]" : "hover:bg-[var(--s2)]"}`}>
      <ThreadListItemPrimitive.Trigger asChild><button type="button" aria-current={props.selectedId === conversation.id ? "true" : undefined}
        className="flex min-h-13 min-w-0 flex-1 items-center gap-2 px-2 py-2 text-left text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--foco)]">
        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-[var(--marca-t)] text-[var(--marca-tx)]">
          <Sparkles aria-hidden="true" className="size-4" />
        </span>
        <span className="min-w-0 flex-1 font-medium wrap-anywhere"><ThreadListItemPrimitive.Title /></span>
      </button></ThreadListItemPrimitive.Trigger>
      {conversation.available ? <DateText value={conversation.lastActivityAtUtc} kind="dateTime" className="w-min text-right text-xs text-[var(--t3)]" /> : null}
      {props.onActions ? <button type="button" aria-label={t("history.actions", { title })} className="flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[var(--foco)]" onClick={() => props.onActions?.(conversation)}><MoreVerticalIcon className="size-5" /></button>
        : <RowActions label={t("history.actions", { title })} title={title} actions={props.actions(conversation)} />}
    </ThreadListItemPrimitive.Root>;
    }}</ThreadListPrimitive.Items>
    {query.isError ? <div role="alert"><p>{apiErrorMessage(query.error, t)}</p><Button variant="link" onClick={() => void query.refetch()}>{t("retry")}</Button></div> : null}
    {!saved && query.isSuccess && query.items.length === 0 ? <p className="px-2.5 py-4 text-[0.84375rem] text-[var(--t3)]">{t("history.empty")}</p> : null}
    {query.hasNextPage ? <Button variant="link" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>{t("history.more")}</Button> : null}
  </section>;
}
export function ConversationList(props: ConversationListProps) {
  const { t } = useTranslation("assistant");
  const saved = useConversationGroup(props, true);
  const recent = useConversationGroup(props, false);
  const conversations = [...saved.items, ...recent.items];
  // Sólo metadatos: cambiar threadId en este adaptador no descarta el borrador
  // del runtime de mensajes cuando el servidor asigna el primer id real.
  const runtime = useExternalStoreRuntime<ThreadMessageLike>({ messages: [], convertMessage: (message) => message, onNew: async () => {}, adapters: { threadList: {
    threadId: props.selectedId ?? undefined, isLoading: saved.isLoading || recent.isLoading,
    threads: conversations.filter((item, index) => conversations.findIndex((other) => other.id === item.id) === index).map((item) => ({ id: item.id, remoteId: item.id, status: "regular", title: assistantConversationTitle(item, t) })),
    onSwitchToNewThread: props.onNew, onSwitchToThread: props.onSelect,
  } } });
  return <AssistantRuntimeProvider runtime={runtime}><ThreadListPrimitive.Root className="flex min-h-0 flex-1 flex-col">
    <div data-slot="page-cover" className="relative isolate mb-3 flex min-h-15 shrink-0 flex-wrap items-center gap-2 px-3 py-3 text-[var(--superficie)] lg:min-h-22">
      <span className="min-w-0 flex-1 font-semibold wrap-anywhere md:max-xl:basis-full">{t(props.toggle ? "history.title" : "title")}</span>
      <ThreadListPrimitive.New asChild>
        <Button type="button" variant="outline" className="h-auto min-h-11 min-w-0 max-w-[55%] md:max-xl:max-w-none md:max-xl:flex-1 bg-[var(--superficie)] px-1.5 py-1.5 text-center text-[0.8125rem] whitespace-normal text-[var(--marca-tx)] hover:bg-[var(--marca-t)]">
          <Plus aria-hidden="true" className="size-4" strokeWidth={2.25} />{t("history.new")}
        </Button>
      </ThreadListPrimitive.New>
      {props.toggle ? <span className="rounded-lg bg-[var(--superficie)] text-[var(--t1)]">{props.toggle}</span> : null}
    </div>
    <div className="min-h-0 flex-1 overflow-auto rounded-[var(--radius-card)] border border-[var(--borde)] bg-[var(--superficie)] pb-3">
      {saved.isSuccess && recent.isSuccess && conversations.length === 0
        ? <p className="flex flex-col items-center gap-2 px-2 py-6 text-center text-[0.84375rem] text-balance text-[var(--t3)]">
          <MessagesSquare className="size-5" aria-hidden="true" />{t("history.empty")}
        </p>
        : <><Group {...props} query={saved} saved /><Group {...props} query={recent} saved={false} /></>}
    </div>
  </ThreadListPrimitive.Root></AssistantRuntimeProvider>;
}
