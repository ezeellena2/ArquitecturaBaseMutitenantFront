import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useParams } from "react-router";
import type { MeResponse } from "@/shared/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useFilters } from "@/shared/hooks/useFilters";
import { usePagination } from "@/shared/hooks/usePagination";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { EmptyState } from "@/shared/ui/EmptyState";
import { FilterBar, type FilterBarFilter } from "@/shared/ui/FilterBar";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { LoadMore } from "@/shared/ui/LoadMore";
import { ArrowNextIcon, EyeIcon, UserIcon } from "@/shared/ui/icons";
import { RowActions } from "@/shared/ui/RowActions";
import { SublineSeparator } from "@/shared/ui/Page";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { inboxPermission } from "../../access";
import type { WhatsAppConversationFilter, WhatsAppConversationRowResponse, WhatsAppUntakenResponse } from "../../api/types";
import { platformUntakenQueryKey, untakenQueryKey } from "../../api/untaken";
import { countOf } from "../../lib/values";
import { conversationsQueryKey, fetchConversations, inboxTeamOptions, type ChatsScope, type ConversationsQuery, type InboxKey } from "../api/chats";
import { chatTime, isUntaken, phoneLabel, rowAssignment } from "../lib/conversation";
import { usePagedAccumulation } from "../lib/usePagedAccumulation";
import { ChatAvatar } from "./ChatAvatar";
import { ChatColumns, ChatLayout } from "./ChatColumns";
import { TransferSheet } from "./TransferMenu";
import { useConversationManagement } from "./useConversationManagement";
import { ConversationView, type ConversationLinks } from "./ConversationView";
import { ConversationItem } from "./ConversationItem";
import { NeedsPersonLabel } from "./ConversationAttention";

const filterKeys = ["inbox", "teamId", "state"] as const;
const inboxKeys = Object.keys(inboxPermission) as InboxKey[];
const inboxEnum = { customers: "Customers", internal: "Internal" } as const satisfies Record<InboxKey, string>;
const states = ["All", "Untaken", "Mine"] as const satisfies readonly NonNullable<WhatsAppConversationFilter>[];
const assistantState = "NeedsPerson" satisfies NonNullable<WhatsAppConversationFilter>;

export type ChatsVariant = "organization" | "platform";

/// Chats de la organización (WA-Chats, M-WA-Chats) y Consultas de Plataforma (Plat-WA-Chats, M-Plat-WA-Chats): en la compu
/// la bandeja y la conversación abierta lado a lado; en el teléfono, la lista y, al tocar una, otra pantalla. Las bandejas
/// «Clientes | Internos» van con el segmentado y solo las que la persona puede ver: con una sola, sin segmentado. La
/// búsqueda, los filtros y la bandeja viven en la URL; la bandeja se relee cada 10 s (decisión técnica 12).
export function ChatsWorkspace(props: { me: MeResponse; variant: ChatsVariant }) {
  return <ChatLayout>{(single) => <ChatsInbox {...props} single={single} />}</ChatLayout>;
}

function ChatsInbox({ me, variant, single }: { me: MeResponse; variant: ChatsVariant; single: boolean }) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const { phone } = useAppChrome();
  const { conversationId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const updateQuery = useQueryUpdate();
  const platform = variant === "platform";
  const basePath = platform ? "/plataforma/whatsapp" : "/org/whatsapp/chats";
  // La conversación abierta: en Plataforma, debajo de «consultas», para no chocar con Número, Bot, Equipos y Plantillas.
  const conversationsPath = platform ? "/plataforma/whatsapp/consultas" : basePath;
  const organization = me.effectivePermissions.organization;
  const inboxes = platform ? [] : inboxKeys.filter((key) => organization.includes(inboxPermission[key]));
  const filters = useFilters(filterKeys);
  const pagination = usePagination();
  const inbox = inboxes.find((key) => key === filters.values.inbox) ?? inboxes[0] ?? "customers";
  const scope: ChatsScope = platform ? { kind: "platform" } : { kind: "organization", inbox };
  const listScopeKey = scope.kind === "platform" ? "platform" : scope.inbox;
  const management = useConversationManagement(scope);
  const search = useDebouncedValue(pagination.search ?? "");
  const assistantEnabled = !platform && me.features.includes("assistant");
  const attentionStates: readonly NonNullable<WhatsAppConversationFilter>[] = assistantEnabled ? [...states, assistantState] : states;
  const state = attentionStates.find((value) => value === filters.values.state);
  const teamId = filters.values.teamId;
  // Con un chat abierto en una sola columna no se lee ni se sondea la bandeja hasta volver.
  const listVisible = !(single && conversationId);
  const listKey = JSON.stringify([listScopeKey, search, teamId ?? "", state ?? ""]);
  const list = usePagedAccumulation({
    resetKey: listKey,
    queryKey: (page, pageSize) => {
      const request: ConversationsQuery = { page, pageSize, search: search || undefined, teamId, state };
      return conversationsQueryKey(scope, request);
    },
    queryFn: (page, pageSize, signal) => {
      const request: ConversationsQuery = { page, pageSize, search: search || undefined, teamId, state };
      return fetchConversations(scope, request, signal);
    },
    selectItems: (data) => data.conversations.items,
    hasNext: (data) => data.conversations.hasNext === true,
    enabled: listVisible,
    // Al cambiar de bandeja no se muestran las filas de la otra mientras llegan las nuevas.
    placeholderData: (previous, previousQuery) => previousQuery?.queryKey[2] === listScopeKey ? keepPreviousData(previous) : undefined,
    meta: { silent: true, blocksView: true },
  });

  // El filtro «Equipo» (CC14): los equipos de esta bandeja, para quien la atiende.
  const [teamsOpen, setTeamsOpen] = useState(false);
  const teams = useResourceOptions(inboxTeamOptions(scope), listVisible && teamsOpen);
  const links: ConversationLinks = platform
    ? me.effectivePermissions.platform.includes("platform.accounts.read") ? { account: (id) => `/plataforma/cuentas/${encodeURIComponent(id)}` } : {}
    : organization.includes(inboxPermission.customers) ? { contact: (id) => `/org/whatsapp/contactos/${encodeURIComponent(id)}` } : {};

  const data = list.firstPage;
  const counts = data?.counts;
  const client = useQueryClient();
  // Sincroniza el contador del menú con la bandeja ya cargada para evitar otra consulta del mismo contador (KAN-30).
  useEffect(() => {
    if (!counts || list.isPlaceholderData) return;
    if (platform) {
      client.setQueryData(platformUntakenQueryKey, counts.untaken);
    } else {
      client.setQueryData<WhatsAppUntakenResponse>(untakenQueryKey, (previous) => ({
        customers: inbox === "customers" ? counts.untaken : (previous?.customers ?? null),
        internal: inbox === "internal" ? counts.untaken : (previous?.internal ?? null),
      }));
    }
  }, [client, counts, inbox, list.isPlaceholderData, platform]);

  const title = t(platform ? "chats.platform.title" : "chats.title");
  const back = { to: `${basePath}${location.search}`, label: t(platform ? "chats.platform.back" : "chats.back") };
  const [autoSelection, setAutoSelection] = useState<{ scopeKey: string; listKey: string; id: string } | null>(null);
  const rows = list.items;
  // Sin conversación en la URL (escritorio), se fija la elegida inicialmente mientras siga en la bandeja (KAN-282).
  const currentAuto = single || conversationId || !data
    ? null
    : list.isPlaceholderData
      ? (autoSelection?.scopeKey === listScopeKey ? autoSelection : null)
      : {
          scopeKey: listScopeKey,
          listKey,
          id: autoSelection && autoSelection.listKey === listKey && rows.some((row) => row.id === autoSelection.id)
            ? autoSelection.id
            : rows[0]?.id ?? "",
        };
  const nextAutoSelection = currentAuto?.id ? currentAuto : null;
  if (autoSelection?.scopeKey !== nextAutoSelection?.scopeKey || autoSelection?.listKey !== nextAutoSelection?.listKey || autoSelection?.id !== nextAutoSelection?.id) {
    setAutoSelection(nextAutoSelection);
  }

  if (phone && conversationId) return <ConversationView key={conversationId} scope={scope} id={conversationId} links={links} back={back} phone />;

  if (listVisible && !data && list.isError) return <LoadErrorPage screen={title} onRetry={() => { void list.refetchFirst(); }} />;
  const selectedId = conversationId ?? nextAutoSelection?.id;
  // Los counts cuentan la bandeja entera, sin la búsqueda ni los filtros. Plataforma tiene una sola: todas las consultas
  // vienen en `customers` (`internal` llega en 0).
  const total = counts ? platform ? counts.customers : counts[inbox] : undefined;
  const filtered = Boolean(search) || state !== undefined || teamId !== undefined;

  const filterBar: readonly FilterBarFilter[] = [
    {
      key: "teamId", label: t("chats.filters.team"), menuLabel: t("chats.filters.teamMenu"), value: teamId ?? "", active: teamId !== undefined,
      remote: teams.remote, onOpenChange: setTeamsOpen, selectedLabel: teams.knownItems.find((team) => team.id === teamId)?.name,
      onChange: (value: string) => filters.setFilter("teamId", value === "all" ? undefined : value),
      options: [{ value: "all", label: t("chats.filters.allTeams") }, ...teams.items.map((team) => ({ value: team.id, label: team.name }))],
    },
    {
      key: "state", label: format.isLoading ? "" : format.formatEnum("WhatsAppConversationFilter", "All"), menuLabel: t("chats.filters.stateMenu"),
      value: state ?? "", active: state !== undefined && state !== "All",
      onChange: (value: string) => filters.setFilter("state", value === "All" ? undefined : value),
      options: attentionStates.map((value) => ({
        value,
        label: value === assistantState ? t("chats.attention.needsPerson")
          : format.isLoading ? value : format.formatEnum("WhatsAppConversationFilter", value),
      })),
    },
  ];
  const conversationLink = (id: string) => `${conversationsPath}/${encodeURIComponent(id)}${location.search}`;
  const loadMore = list.hasMore ? <LoadMore hasMore isLoading={list.isLoadingMore} onLoadMore={list.loadMore} /> : null;

  const heading = platform || format.isLoading ? title : format.formatEnum("WhatsAppInbox", inboxEnum[inbox]);
  const inboxColumn = <>
    {inboxes.length > 1 ? <div className="px-3 pt-2">
      <SegmentedControl fullWidth aria-label={t("chats.inbox")} options={inboxes.map((key) => ({
        key, label: format.isLoading ? "" : format.formatEnum("WhatsAppInbox", inboxEnum[key]), pressed: key === inbox,
        detail: counts ? format.formatInteger(counts[key]) : undefined,
        onSelect: () => {
          // Los equipos y el chat abierto son de una bandeja: al cambiarla se sueltan.
          const value = key === inboxes[0] ? undefined : key;
          if (conversationId) void navigate({ pathname: basePath, search: value ? `?inbox=${value}` : "" });
          else updateQuery({ inbox: value, teamId: undefined, page: undefined });
        },
      }))} />
    </div> : null}
    <FilterBar label={t("chats.filters.label")} searchLabel={t("chats.filters.search")} searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
      filters={filterBar} clearLabel={t("common:actions.clearFilters")} onClear={filters.clear} singleRow phoneTools="compact" screen={heading}
      // Una fila mientras quepan el buscador, el equipo elegido y la acción de limpiar.
      className="rounded-none border-0 border-b shadow-none! md:px-3 md:py-3 [&>div:first-child]:flex-wrap [&_[data-slot=filter-pills]]:max-w-full [&_[data-slot=filter-pills]]:flex-wrap [&_[data-slot=filter-pills]>button]:max-w-full" />
    {data && rows.length === 0
      ? <EmptyState framed={false} title={t(filtered ? "chats.list.noMatches" : "chats.list.empty")} />
      : <ul aria-label={t("chats.list.label")} aria-busy={list.isFetching || undefined} className={phone ? undefined : "min-h-0 flex-1 overflow-y-auto"}>
        {rows.map((row) => <InboxRow key={`${listScopeKey}:${row.id}`} scope={scope} links={links} management={management} row={row} to={conversationLink(row.id)} selected={row.id === selectedId} phone={phone}
          needsPerson={assistantEnabled && Boolean(row.needsPerson)}
          assistantName={assistantEnabled && row.attentionMode === "Assistant" ? row.assistantName : undefined} />)}
      </ul>}
    {!data ? <p role="status" className="px-4 py-3 text-[var(--t2)]">{t("common:states.loading")}</p> : null}
    {loadMore}
  </>;

  const summary = counts && total !== undefined ? <>{t("chats.conversations", countOf(format, total))}<SublineSeparator />{t("chats.untakenCount", countOf(format, counts.untaken))}</> : undefined;
  return <ChatColumns title={heading} summary={summary} label={t("chats.list.label")} list={inboxColumn} single={single} back={back}>
    {selectedId ? <ConversationView key={selectedId} scope={scope} id={selectedId} links={links} back={back} phone={false} /> : null}
  </ChatColumns>;
}

/** Una fila de la bandeja: quién es, cuándo escribió, qué dijo y quién lo atiende. */
function InboxRow({ scope, links, management, row, to, selected, phone, needsPerson, assistantName }: {
  scope: ChatsScope; links: ConversationLinks; management: ReturnType<typeof useConversationManagement>;
  row: WhatsAppConversationRowResponse; to: string; selected: boolean; phone: boolean; needsPerson: boolean; assistantName?: string | null;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const navigate = useNavigate();
  const [transfer, setTransfer] = useState<{ trigger: HTMLButtonElement | null } | null>(null);
  const untaken = isUntaken(row);
  const readOnly = row.readOnly || row.channel.status === "Disconnected";
  const name = row.contactName ?? phoneLabel(format, row.displayNumber);
  const contact = row.contactId && links.contact?.(row.contactId);
  const account = row.accountId && links.account?.(row.accountId);
  const { take, transfer: move } = management;
  const takeLabel = t(row.attentionMode === "Assistant" ? "chats.attention.takeManually" : "chats.header.take");
  const transferLabel = t("chats.header.transfer");
  const viewLabel = t(contact ? "chats.header.viewContact" : "chats.header.viewAccount");
  const destination = contact || account;
  const actions = <>
    <RowActions label={t("chats.optionsFor", { name })} title={`${name} · ${rowAssignment(row, t("chats.list.untaken"))}`} showMenuTitle
      pending={(take.isPending && take.variables === row.id) || (move.isPending && move.variables?.id === row.id)}
      actions={[
        { label: takeLabel, accessibleName: takeLabel, icon: UserIcon, hidden: readOnly || (!untaken && row.attentionMode !== "Assistant"), onSelect: () => take.mutate(row.id) },
        { label: transferLabel, accessibleName: transferLabel, icon: ArrowNextIcon, hidden: readOnly, onSelect: (trigger) => setTransfer({ trigger }) },
        { label: viewLabel, accessibleName: viewLabel, icon: EyeIcon, hidden: !destination, onSelect: () => { if (destination) void navigate(destination); } },
      ]} />
    {transfer && !readOnly ? <TransferSheet scope={scope} row={row} returnFocusTo={transfer.trigger} onClose={() => setTransfer(null)}
      onTransfer={(target, version) => move.mutate({ id: row.id, target, version })} /> : null}
  </>;
  return <ConversationItem to={to} selected={selected} phone={phone} unread={row.unread} unreadLabel={t("chats.list.unread")}
    avatar={<ChatAvatar name={row.contactName} size="default" />}
    title={name} actions={actions}
    time={format.isLoading ? null : <time dateTime={row.lastMessageAtUtc}>{chatTime(format, row.lastMessageAtUtc)}</time>}
    preview={row.lastMessagePreview} lastForm={row.lastForm} assignment={assistantName ?? (row.assignedToMe ? t("chats.assignedToYou") : row.assignee?.name ?? t("chats.list.untaken"))} assignmentTone={untaken && !assistantName ? "untaken" : undefined}
    badge={needsPerson ? <NeedsPersonLabel /> : undefined} />;
}
