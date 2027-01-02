import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useParams } from "react-router";
import { apiErrorMessage, isNotFoundError, toastActionError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { usePagination } from "@/shared/hooks/usePagination";
import { AppBarTools } from "@/shared/ui/app/AppBarTools";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { FixedActions } from "@/shared/ui/app/FixedActions";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { EmptyState } from "@/shared/ui/EmptyState";
import { FilterBar } from "@/shared/ui/FilterBar";
import { IconButton } from "@/shared/ui/IconButton";
import { MoreVerticalIcon, UnlinkIcon, WhatsAppIcon } from "@/shared/ui/icons";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { LoadMore } from "@/shared/ui/LoadMore";
import { Page } from "@/shared/ui/Page";
import { RowActions } from "@/shared/ui/RowActions";
import type { PersonalWhatsAppConversationResponse } from "../../api/types";
import { OrganizationAvatar } from "../../chats/components/ChatAvatar";
import { ChatColumns, ChatLayout } from "../../chats/components/ChatColumns";
import { ConversationItem } from "../../chats/components/ConversationItem";
import { MessageThread } from "../../chats/components/MessageThread";
import { chatTime, chronological, phoneLabel, whatsappLink } from "../../chats/lib/conversation";
import { usePagedAccumulation } from "../../chats/lib/usePagedAccumulation";
import { personalConsentQuery } from "../../consent/api";
import { personalConsentOf } from "../../consent/paths";
import { countOf } from "../../lib/values";
import { fetchPersonalConversation, fetchPersonalConversations, personalConversationQueryKey, personalConversationsQueryKey, personalMessagesQueryRoot, unlinkConversation } from "../api/messages";

const basePath = "/mensajes";

/// «Mensajes» del perfil personal (WA-Mensajes, M-WA-Mensajes y M-WA-Mensaje): las conversaciones de la persona con las
/// organizaciones, vinculadas a su cuenta y de solo lectura. En la compu, la lista y la conversación lado a lado; en el
/// teléfono, la conversación es otra pantalla. «Seguir en WhatsApp» abre el chat y «Desvincular» (CC06) la saca de acá.
export function MessagesPage() {
  return <ChatLayout>{(single) => <PersonalInbox single={single} />}</ChatLayout>;
}

function PersonalInbox({ single }: { single: boolean }) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const { phone } = useAppChrome();
  const { conversationId } = useParams();
  const location = useLocation();
  const pagination = usePagination();
  const search = useDebouncedValue(pagination.search ?? "");
  const listVisible = !(single && conversationId);
  const list = usePagedAccumulation({
    resetKey: search,
    queryKey: (page, pageSize) => personalConversationsQueryKey({ page, pageSize, search: search || undefined }),
    queryFn: (page, pageSize, signal) => fetchPersonalConversations({ page, pageSize, search: search || undefined }, signal),
    selectItems: (data) => data.items,
    hasNext: (data) => data.hasNext === true,
    enabled: listVisible,
    placeholderData: keepPreviousData,
    meta: { silent: true, blocksView: true },
  });

  const title = t("personal.title");
  const back = { to: `${basePath}${location.search}`, label: t("personal.back") };
  if (phone && conversationId) return <PersonalConversation key={conversationId} id={conversationId} back={back} phone />;
  const data = list.firstPage;
  if (listVisible && !data && list.isError) return <LoadErrorPage screen={title} onRetry={() => { void list.refetchFirst(); }} />;

  const rows = list.items;
  const selectedId = conversationId ?? (single ? undefined : rows[0]?.id);
  const none = data !== undefined && data.totalCount === 0 && !search;
  const loadMore = list.hasMore ? <LoadMore hasMore isLoading={list.isLoadingMore} onLoadMore={list.loadMore} /> : null;
  const listColumn = <>
    <FilterBar label={t("personal.filters")} searchLabel={t("personal.search")} searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
      filters={[]} phoneTools="inline" clearLabel={t("common:actions.clear")} onClear={() => pagination.setSearch("")}
      className="rounded-none border-0 border-b shadow-none! md:px-3 md:py-3 md:[&>div:first-child]:w-full" />
    {data && rows.length === 0 ? <EmptyState framed={false} title={t("personal.noMatches")} /> : <ul aria-label={t("personal.list")} className={phone ? undefined : "min-h-0 flex-1 overflow-y-auto"}>
      {rows.map((row) => {
        const lastFormName = row.lastForm?.formName.trim();
        const formPreview = row.lastForm ? (lastFormName ? t("personal.lastForm", { name: lastFormName }) : t("personal.lastFormUnnamed")) : null;
        return <ConversationItem key={row.id} to={`${basePath}/${encodeURIComponent(row.id)}${location.search}`} selected={row.id === selectedId} phone={phone}
          avatar={<OrganizationAvatar name={row.organizationName} size="default" />} title={row.organizationName}
          actions={<PersonalActions id={row.id} name={row.organizationName} backTo={back.to} />}
          time={row.lastMessageAtUtc && !format.isLoading ? <time dateTime={row.lastMessageAtUtc}>{chatTime(format, row.lastMessageAtUtc)}</time> : null}
          preview={row.lastMessagePreview ?? formPreview} />;
      })}
    </ul>}
    {!data ? <p role="status" className="px-4 py-3 text-[var(--t2)]">{t("common:states.loading")}</p> : null}
    {loadMore}
  </>;
  const empty = <p className="flex flex-1 items-center justify-center p-12 text-center text-[0.875rem] font-semibold text-[var(--t2)]">{t("personal.empty")}</p>;

  const summary = data ? data.totalCount === 0 ? t("personal.noOrganizations") : t("personal.organizations", countOf(format, data.totalCount)) : undefined;
  return <ChatColumns title={title} summary={summary} label={t("personal.list")} list={none ? empty : listColumn} single={single} back={back}>
    {selectedId ? <PersonalConversation key={selectedId} id={selectedId} back={back} phone={false} /> : null}
  </ChatColumns>;
}

function PersonalActions({ id, name, backTo }: { id: string; name: string; backTo: string }) {
  const { t } = useTranslation("whatsapp");
  const [confirming, setConfirming] = useState<{ trigger: HTMLButtonElement | null } | null>(null);
  const label = t("personal.unlink");
  return <>
    <RowActions label={t("chats.optionsFor", { name })} title={name} showMenuTitle
      actions={[{ label, accessibleName: label, icon: UnlinkIcon, destructive: true, onSelect: (trigger) => setConfirming({ trigger }) }]} />
    {confirming ? <UnlinkConfirmation id={id} name={name} backTo={backTo} trigger={confirming.trigger} close={() => setConfirming(null)} /> : null}
  </>;
}

function UnlinkConfirmation({ id, name, backTo, trigger, close }: {
  id: string; name: string; backTo: string; trigger: HTMLButtonElement | null; close: () => void;
}) {
  const { t } = useTranslation("whatsapp");
  const navigate = useNavigate();
  const client = useQueryClient();
  const unlink = useMutation({
    mutationFn: () => unlinkConversation(id),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: personalMessagesQueryRoot }); void navigate(backTo); },
    onError: (error) => toastActionError(error, t),
  });

  return <ConfirmDialog open onOpenChange={(open) => { if (!open) close(); }} destructive returnFocusTo={trigger}
    title={t("personal.unlinkTitle", { name })} description={t("personal.unlinkDescription", { name })} confirmLabel={t("personal.unlink")}
    pending={unlink.isPending} pendingLabel={t("personal.unlinking")}
    // La confirmación espera la respuesta y se cierra con ella, sea cual sea («Criterio · Diálogos»).
    onConfirm={() => unlink.mutate(undefined, { onSettled: () => close() })} />;
}

/// La conversación con una organización, de solo lectura: lo que escribió la persona a la derecha y lo de la organización
/// a la izquierda, con su nombre. El ⋮ ofrece «Desvincular», que se confirma.
function PersonalConversation({ id, back, phone }: { id: string; back: { to: string; label: string }; phone: boolean }) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const [confirming, setConfirming] = useState<{ trigger: HTMLButtonElement | null } | null>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  // Solo si la organización lo ofrece o si ya estaba permitido, para poder cortarlo; un chat de clientes responde que no hay nada.
  const consent = useQuery({ ...personalConsentQuery(id), meta: { silent: true } }).data;
  const offersAssistant = consent !== undefined && (consent.enabled || Boolean(consent.allowedAtUtc));
  const openAssistant = () => { void navigate(personalConsentOf(id)); };
  const threadQuery = usePagedAccumulation({
    resetKey: id,
    queryKey: (page, pageSize) => personalConversationQueryKey(id, { page, pageSize }),
    queryFn: (page, pageSize, signal) => fetchPersonalConversation(id, { page, pageSize }, signal),
    selectItems: (data) => data.messages.items,
    hasNext: (data) => data.messages.hasNext === true,
    meta: { silent: true },
  });
  const data = threadQuery.firstPage;
  if (!data) {
    if (threadQuery.isError && phone && !isNotFoundError(threadQuery.error)) return <LoadErrorPage back={back} screen={t("personal.title")} onRetry={() => { void threadQuery.refetchFirst(); }} />;
    const body = threadQuery.isError ? <EmptyState framed={false} title={apiErrorMessage(threadQuery.error, t)} />
      : <p role="status" className="p-6 text-[var(--t2)]">{t("common:states.loading")}</p>;
    return phone ? <Page title={t("personal.title")} backTo={back} phoneBody="flush">{body}</Page> : <section className="flex min-w-0 flex-1 flex-col">{body}</section>;
  }

  const conversation: PersonalWhatsAppConversationResponse = data.conversation;
  const name = conversation.organizationName;
  const since = format.isLoading ? "" : t("personal.linkedSince", { date: format.formatDate(conversation.linkedAtUtc) });
  const thread = <MessageThread messages={chronological(threadQuery.items)} perspective={{ kind: "person", organizationName: name }} phone={phone}
    label={t("chats.thread.label", { name })} hasEarlier={threadQuery.hasMore}
    loadingEarlier={threadQuery.isLoadingMore} onLoadEarlier={threadQuery.loadMore} contactName={name} />;
  const follow = <Button asChild><a href={whatsappLink(conversation.displayNumber)} target="_blank" rel="noreferrer">
    <WhatsAppIcon aria-hidden="true" className="size-4" />{t("personal.continueOnWhatsApp")}
  </a></Button>;
  const confirm = confirming ? <UnlinkConfirmation id={id} name={name} backTo={back.to} trigger={confirming.trigger} close={() => setConfirming(null)} /> : null;

  if (phone) return <Page title={name} backTo={back} phoneBody="flush" phoneSubtitle={since || undefined}
    moreActions={{ label: t("personal.actionsOf", { name }), items: [
      { label: t("consent.title"), hidden: !offersAssistant, onSelect: openAssistant },
      { label: t("personal.unlink"), destructive: true, onSelect: (trigger) => setConfirming({ trigger }) }] }}>
    <AppBarTools placement="leading"><OrganizationAvatar name={name} size="bar" /></AppBarTools>
    {thread}
    <FixedActions>{follow}</FixedActions>
    {confirm}
  </Page>;

  return <section aria-label={name} className="flex min-w-0 flex-1 flex-col">
    <header className="flex min-h-15 shrink-0 items-center gap-3 border-b border-[var(--borde)] py-2 pr-3 pl-4">
      <OrganizationAvatar name={name} />
      <div className="flex min-w-0 flex-1 flex-col leading-[1.3]">
        <h2 className="wrap-break-word text-[0.875rem] font-semibold text-[var(--t1)]">{name}</h2>
        <span className="wrap-break-word text-[0.78125rem] text-[var(--t3)]">{[phoneLabel(format, conversation.displayNumber), since].filter(Boolean).join(" · ")}</span>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><IconButton ref={menuTrigger} label={t("personal.actionsOf", { name })}><MoreVerticalIcon className="size-4" /></IconButton></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {offersAssistant ? <DropdownMenuItem onSelect={openAssistant}><Sparkles className="size-4" />{t("consent.title")}</DropdownMenuItem> : null}
          {/* El menú se va con la opción: el diálogo le devuelve el foco al ⋮. */}
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming({ trigger: menuTrigger.current })}><UnlinkIcon className="size-4" />{t("personal.unlink")}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
    {thread}
    <div className="flex shrink-0 justify-center border-t border-[var(--borde)] bg-[var(--superficie)] px-4 py-3">{follow}</div>
    {confirm}
  </section>;
}
