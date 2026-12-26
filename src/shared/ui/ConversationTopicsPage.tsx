import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, FileSearch, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import type { ConversationTopic, ConversationTopicCounts, ConversationTopicQuery, conversationTopicsApi } from "@/shared/api/conversationTopics";
import { apiErrorMessage, isConcurrencyConflict, isPermissionLossError, toastActionError } from "@/shared/api/errorMessage";
import { activeOrganization } from "@/tenancy/access";
import { AssistantProposalMark, useAssistantProposal, useAssistantProposalConfirmation, type AssistantActionKey } from "@/shared/assistant-actions";
import { defineStatusTones } from "@/shared/format/statusTones";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useConversationTopicCounts } from "@/shared/hooks/useConversationTopicCounts";
import { focusIdentity } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { CompactIdentity, CompactPhoneRow } from "./app/ListRow";
import { Avatar } from "./Avatar";
import { ConcurrencyBanner } from "./ConcurrencyBanner";
import { ConfirmDialog } from "./ConfirmDialog";
import { DataTable, type Column } from "./DataTable";
import { DetailGrid } from "./DetailGrid";
import { FilterBar } from "./FilterBar";
import { DateText } from "./format/DateText";
import { EmptyValue } from "./format/EmptyValue";
import { EnumText } from "./format/EnumText";
import { NumberText } from "./format/NumberText";
import { StatusBadge, StatusMark } from "./format/StatusBadge";
import { Page, SublineSeparator } from "./Page";
import { Pagination } from "./Pagination";
import { QuickDetail } from "./QuickDetail";
import { RowActions, type RowAction } from "./RowActions";
import { StatusDot } from "./StatusDot";
import { toastSuccess } from "./sonner";
import { Surface } from "./Surface";

const filterKeys = ["status"] as const;
const defaultSort = "-lastAtUtc";
const statuses = ["pending", "unreviewed", "open", "dismissed"] as const;
const discardSorts = new Set(["dismissedBy", "dismissedAtUtc", "-dismissedBy", "-dismissedAtUtc"]);
const statusLabels = {
  pending: "common:conversationTopics.pending", unreviewed: "common:conversationTopics.unreviewed",
  open: "common:conversationTopics.open", dismissed: "common:conversationTopics.dismissed",
} as const;
const topicTones = defineStatusTones("UnansweredTopicState", { Unreviewed: "warning", Open: "success", Dismissed: "neutral" });
/** Una pestaña es una vista de la consulta; la primera es la que abre la pantalla. */
export interface TopicTab { readonly status: (typeof statuses)[number]; readonly label: string }
type TopicAction = "review" | "dismiss";
type TopicTarget = Pick<ConversationTopic, "id" | "topic" | "version">;
type DismissProposal = { readonly proposalId: string; readonly item: TopicTarget; readonly markApplied: () => Promise<void> };
const confirmProposal = () => true;

/**
 * La pantalla de temas que alguien pidió y nadie pudo resolver: la comparten «Preguntas sin respuesta» de WhatsApp y «Formularios que
 * faltan», que solo cambian los textos y adónde se resuelve cada tema.
 */
export function ConversationTopicsPage({ api, scope, title, icon: Icon, tabs, help, empty, requestsLabel, lastLabel, openLabel, nextAction, nextPath,
  summarizeRequests, dismissAction, afterChange, additionalActions }: {
  api: ReturnType<typeof conversationTopicsApi>; scope: string | null; title: string;
  icon: ComponentType<{ className?: string }>; tabs: readonly [TopicTab, TopicTab]; help: string; empty: string;
  /** Cómo se llama un tema abierto donde su pestaña no dice «Abiertos». */
  openLabel?: string;
  requestsLabel: string; lastLabel: string; nextAction: string; nextPath: string; summarizeRequests: (count: number) => ReactNode;
  dismissAction: AssistantActionKey;
  afterChange?: () => Promise<void>;
  additionalActions?: (item: ConversationTopic) => readonly RowAction[];
}) {
  const { t } = useTranslation(["common", "errors"]);
  const client = useQueryClient();
  const { data: me } = useCurrentUser();
  const navigate = useNavigate();
  const [dismiss, setDismiss] = useState<{ item: ConversationTopic; trigger: HTMLElement | null }>();
  const [failure, setFailure] = useState<unknown>();
  const proposal = useAssistantProposal(dismissAction, confirmProposal);
  const target = proposal.status === "ready" ? proposal.proposal.target : undefined;
  const confirmation = useAssistantProposalConfirmation<DismissProposal>(proposal.status === "ready" && target?.id && target.label
    && proposal.proposal.baseVersion === target.version ? {
      proposalId: proposal.proposalId, item: { id: target.id, topic: target.label, version: target.version }, markApplied: proposal.markApplied,
    } : undefined);
  const proposed = dismiss ? undefined : confirmation.open;
  const candidate = dismiss?.item ?? proposed?.item;
  // «Pendientes» junta lo sin revisar y lo abierto: solo se ofrece donde una pestaña es esa vista.
  const options = statuses.filter((item) => item !== "pending" || tabs.some((tab) => tab.status === item));
  const { filters, pagination, query, result, paginationProps } = usePagedQuery({
    filterKeys, defaultSort,
    toQuery: ({ page, pageSize, sort, search }, current): ConversationTopicQuery => {
      const status = options.find((item) => item === current.status) ?? options[0];
      return { page, pageSize, search, status, sort: status !== "dismissed" && sort && discardSorts.has(sort) ? defaultSort : sort };
    },
    queryKey: (query) => [...api.queryKey(query), scope], queryFn: api.fetch, meta: { silent: true, blocksView: true },
  });
  const status = options.find((item) => item === query.status) ?? options[0];
  const tab = tabs.find((item) => item.status === status) ?? tabs[0];
  const statusLabel = (value: (typeof statuses)[number]) =>
    (openLabel && value === "open" ? tabs.find((item) => item.status === value)?.label : undefined) ?? t(statusLabels[value]);
  // Lo descartado no entra en ninguna vista: suma su pestaña mientras el filtro lo elige, así no queda marcada otra.
  const shownTabs = status === "dismissed" ? [...tabs, { status, label: statusLabel(status) }] : tabs;
  const shownTab = shownTabs.find((item) => item.status === status) ?? tab;
  const setStatus = (value: string) => filters.setFilter("status", value === options[0] ? undefined : value);
  const update = useQueryUpdate();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const rows = result.data?.items ?? [];
  const { selection, open, close } = useQuickDetail(JSON.stringify(["topics", scope, query]), result.isFetching);
  const visible = rows.some((item) => item.id === selection?.id);
  if (selection && !visible) close(Promise.resolve());
  const show = (item: ConversationTopic, trigger: HTMLElement | null) => open(item.id, trigger, rows.indexOf(item));
  const counts = useConversationTopicCounts(api, scope, query.search ?? undefined);
  // Cambiar de pestaña desde el filtro vuelve a armar la lista, con el filtro adentro: el foco pasa a la pestaña abierta.
  const filtered = useRef(false);
  const filterStatus = (value: string) => { filtered.current = value !== status; setStatus(value); };
  const focusedTab = useRef(shownTab.status);
  useEffect(() => {
    if (focusedTab.current === shownTab.status) return;
    focusedTab.current = shownTab.status;
    if (!filtered.current) return;
    filtered.current = false;
    const opened = document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    opened?.focus();
    // En el teléfono, «Filtros» se va con la lista y al cerrarse suelta el foco.
    const timer = setTimeout(() => { if (document.activeElement === document.body) opened?.focus(); }, 100);
    return () => clearTimeout(timer);
  }, [shownTab.status]);
  // Revisar o descartar puede sacar la fila que tenía el foco: después de la relectura pasa a la que quedó en su lugar.
  const [changed, setChanged] = useState<{ id: string; index: number }>();
  const focusedChange = useRef(changed);
  useEffect(() => {
    if (!changed || result.isFetching || focusedChange.current === changed) return;
    focusedChange.current = changed;
    // La confirmación puede estar todavía cerrándose, con el foco adentro.
    const active = document.activeElement;
    if (active === document.body || active?.closest('[role="dialog"][data-state="closed"]')) focusIdentity(changed.id, changed.index);
  }, [changed, result.isFetching]);
  const reload = async () => {
    await client.invalidateQueries({ queryKey: api.queryKeyRoot });
    setFailure(undefined);
  };
  const change = useMutation({
    mutationFn: ({ item, action }: { item: TopicTarget; action: TopicAction; proposed?: DismissProposal }) => api[action](item.id, { version: item.version }),
    onSuccess: async (_version, { item, action, proposed }) => {
      const index = rows.findIndex((row) => row.id === item.id);
      setDismiss(undefined);
      if (proposed) {
        confirmation.close(proposed.proposalId);
        await proposed.markApplied();
      }
      toastSuccess(t(action === "review" ? "common:conversationTopics.reviewed" : "common:conversationTopics.removed"));
      await Promise.all([reload(), afterChange?.()]);
      setChanged({ id: item.id, index });
    },
    onError: (error, { proposed }) => {
      setDismiss(undefined);
      if (proposed) confirmation.close(proposed.proposalId);
      if (isConcurrencyConflict(error)) setFailure(error);
      else if (isPermissionLossError(error)) {
        void client.invalidateQueries({ queryKey: currentUserQueryKey });
        void reload();
      } else toastActionError(error, t);
    },
  });
  const rowActions = (item: ConversationTopic) => <RowActions
    label={t("common:conversationTopics.rowActions", { topic: item.topic })} title={item.topic}
    pending={result.isPlaceholderData || failure !== undefined || change.isPending && change.variables?.item.id === item.id} actions={[
      { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: FileSearch, onSelect: (trigger) => show(item, trigger) },
      { label: t("common:conversationTopics.review"), accessibleName: t("common:conversationTopics.review"), icon: Check,
        hidden: item.state !== "Unreviewed", onSelect: () => change.mutate({ item, action: "review" }) },
      // Lo descartado solo se consulta.
      ...(item.state === "Dismissed" ? [] : [
        { label: nextAction, accessibleName: nextAction, icon: ExternalLink, onSelect: () => navigate(nextPath) },
        ...(additionalActions?.(item) ?? []),
        { label: t("common:conversationTopics.dismiss"), accessibleName: t("common:conversationTopics.dismiss"), icon: Trash2,
          destructive: true, onSelect: (trigger: HTMLElement | null) => setDismiss({ item, trigger }) },
      ]),
    ]} />;
  const labels = {
    topic: t("common:conversationTopics.topic"), description: t("common:conversationTopics.description"),
    people: t("common:conversationTopics.people"), status: t("common:conversationTopics.state"),
    dismissedBy: t("common:conversationTopics.dismissedBy"), dismissedAt: t("common:conversationTopics.dismissedAt"),
  };
  // El estado va en la fila, con su punto, solo donde la vista mezcla lo sin revisar con lo abierto.
  const identity = (item: ConversationTopic) => <CompactIdentity id={item.id} title={item.topic} onOpen={(trigger) => show(item, trigger)}
    leading={<Avatar initials="" className="bg-[var(--marca-t)] text-[var(--marca-tx)]" icon={<Icon aria-hidden="true" className="size-4" />} />}
    mark={status === "pending" ? <StatusMark tones={topicTones} value={item.state} /> : undefined}
    status={status === "pending" ? <span className="sr-only"><EnumText enum={topicTones.enum} value={item.state} /></span> : null} />;
  const requests = (item: ConversationTopic) => summarizeRequests(item.questions);
  const columns: Column<ConversationTopic>[] = [
    { id: "topic", header: labels.topic, type: "custom", cell: identity, mobile: "primary", sortable: true },
    { id: "questions", header: requestsLabel, type: "custom", sortAs: "number", cell: requests, sortable: true },
    { id: "actions", header: t("common:conversationTopics.actions"), type: "actions", cell: rowActions },
  ];
  // Lo que pasó a la consulta sigue ordenando desde «Ordenar por».
  const sortColumns = [...columns,
    { id: "description", header: labels.description, type: "text" as const, sortable: true },
    { id: "people", header: labels.people, type: "integer" as const, sortable: true },
    { id: "lastAtUtc", header: lastLabel, type: "dateTime" as const, sortable: true },
    ...(status === "dismissed" ? [
      { id: "dismissedBy", header: labels.dismissedBy, type: "text" as const, sortable: true },
      { id: "dismissedAtUtc", header: labels.dismissedAt, type: "dateTime" as const, sortable: true },
    ] : []),
    { id: "state", header: labels.status, type: "status" as const, sortable: true },
  ];
  const countSummary = (totals: ConversationTopicCounts["pending"]) => <>
    <span><NumberText value={totals.topics} />{" "}{t(status === "dismissed" ? "common:conversationTopics.totalDismissed" : "common:conversationTopics.total", { count: totals.topics })}</span>
    <SublineSeparator />{summarizeRequests(totals.questions)}
  </>;
  const summary = counts.data ? countSummary(counts.data[status]) : activeOrganization(me)?.name;
  const nothingPending = !query.search && status === options[0] && (status === "pending" || counts.data?.pending.topics === 0);
  const list = <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
    <FilterBar phoneTools="compact" className="rounded-none border-0 md:p-4" label={title} screen={title}
      searchLabel={t("common:conversationTopics.search")} searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
      clearLabel={t("common:actions.clearFilters")}
      onClear={() => {
        filtered.current = shownTab.status !== tab.status;
        update({ status: tab.status === options[0] ? undefined : tab.status, search: undefined, page: undefined });
      }}
      filters={[{
        key: "status", label: labels.status, menuLabel: labels.status, value: status, active: status !== tab.status,
        options: options.map((value) => ({ value, label: statusLabel(value) })), onChange: filterStatus,
      }]} sort={{ columns: sortColumns, value: query.sort ?? undefined, onChange: pagination.setSort }} />
    <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(item) => item.id} sort={query.sort ?? undefined}
      onSortChange={pagination.setSort} isLoading={result.isPending} isFetching={result.isFetching}
      error={result.error ? apiErrorMessage(result.error, t) : undefined} failure={result.error}
      onRetry={() => { void result.refetch(); }}
      emptyTitle={nothingPending ? empty : t("common:conversationTopics.empty")}
      mobileRow={(item) => <CompactPhoneRow identity={identity(item)} summary={requests(item)} trailing={rowActions(item)} />} />
    {paginationProps ? <Pagination {...paginationProps} /> : null}
  </Surface>;
  return <>
    <Page title={title} help={help} phoneBody="gray" summary={summary} cover={{ leading: <Icon className="size-5" /> }}
      tabs={{ label: labels.status, value: shownTab.status, onValueChange: setStatus, items: shownTabs.map((item) => ({ value: item.status, label: item.label, content: list })) }}
      banner={<ConcurrencyBanner error={failure} isDirty={false} onSeeNew={() => { void reload(); }} onContinueEditing={() => setFailure(undefined)}
        texts={{ message: t("common:conversationTopics.conflict"), seeNew: t("common:conversationTopics.reload") }} />} />
    {selection && visible ? <QuickDetail selection={selection} onClose={close}
      title={t("common:conversationTopics.detail")} queryKey={[...api.queryKey(query), scope]}
      // Un tema no tiene lectura propia en el contrato: se vuelve a leer esta página de la lista y se busca ahí.
      load={async (signal) => (await api.fetch(query, signal)).items.find((item) => item.id === selection.id)}
      matches={(item) => item.id === selection.id} onMissing={reload}
      onRead={(item, at) => {
        if (at > Math.max(result.dataUpdatedAt, result.errorUpdatedAt) && !result.isFetching
          && rows.find((row) => row.id === item.id)?.version !== item.version) void result.refetch();
      }}>
      {(item) => <DetailGrid layout="summary" items={[
        { key: "topic", label: labels.topic, value: item.topic },
        { key: "description", label: labels.description, value: item.description, valueClassName: "w-full text-left" },
        { key: "requests", label: requestsLabel, value: <NumberText value={item.questions} /> },
        { key: "people", label: labels.people, value: <NumberText value={item.people} /> },
        { key: "last", label: lastLabel, value: <DateText value={item.lastAtUtc} kind="dateTime" /> },
        { key: "state", label: labels.status, value: openLabel && item.state === "Open"
          ? <StatusDot tone={topicTones.tones.Open} label={openLabel} /> : <StatusBadge value={item.state} tones={topicTones} /> },
        ...(item.state === "Dismissed" ? [
          { key: "dismissedBy", label: labels.dismissedBy, value: item.dismissedBy ?? <EmptyValue /> },
          { key: "dismissedAt", label: labels.dismissedAt, value: <DateText value={item.dismissedAtUtc} kind="dateTime" /> },
        ] : []),
      ]} />}
    </QuickDetail> : null}
    <ConfirmDialog open={candidate !== undefined} onOpenChange={(open) => {
      if (open) return;
      if (proposed) confirmation.close(proposed.proposalId);
      setDismiss(undefined);
    }}
      title={t("common:conversationTopics.confirmDismiss", { topic: candidate?.topic ?? "" })}
      titleAside={proposed ? <AssistantProposalMark /> : undefined}
      description={t("common:conversationTopics.dismissHelp")} confirmLabel={t("common:conversationTopics.dismiss")}
      pending={change.isPending && change.variables?.action === "dismiss"} destructive returnFocusTo={dismiss?.trigger}
      onConfirm={() => { if (candidate) change.mutate({ item: candidate, action: "dismiss", proposed }); }} />
  </>;
}
