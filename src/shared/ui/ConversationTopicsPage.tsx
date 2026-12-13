import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import type { ConversationTopic, ConversationTopicCounts, ConversationTopicQuery, conversationTopicsApi } from "@/shared/api/conversationTopics";
import { apiErrorMessage, isConcurrencyConflict, isPermissionLossError, toastActionError } from "@/shared/api/errorMessage";
import { AssistantProposalMark, useAssistantProposal, useAssistantProposalConfirmation, type AssistantActionKey } from "@/shared/assistant-actions";
import { defineStatusTones } from "@/shared/format/statusTones";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useConversationTopicCounts } from "@/shared/hooks/useConversationTopicCounts";
import { ListCard } from "./app/ListRow";
import { ConcurrencyBanner } from "./ConcurrencyBanner";
import { ConfirmDialog } from "./ConfirmDialog";
import { DataTable, type Column } from "./DataTable";
import { FilterBar } from "./FilterBar";
import { DateText } from "./format/DateText";
import { EmptyValue } from "./format/EmptyValue";
import { NumberText } from "./format/NumberText";
import { StatusBadge } from "./format/StatusBadge";
import { Page, SublineSeparator } from "./Page";
import { Pagination } from "./Pagination";
import { RowActions, type RowAction } from "./RowActions";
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
type TopicAction = "review" | "dismiss";
type TopicTarget = Pick<ConversationTopic, "id" | "topic" | "version">;
type DismissProposal = { readonly proposalId: string; readonly item: TopicTarget; readonly markApplied: () => Promise<void> };
const confirmProposal = () => true;

export function ConversationTopicsPage({ api, scope, title, help, empty, requestsLabel, lastLabel, nextAction, nextPath,
  summarizeRequests, dismissAction, afterChange, additionalActions }: {
  api: ReturnType<typeof conversationTopicsApi>; scope: string | null; title: string; help: string; empty: string;
  requestsLabel: string; lastLabel: string; nextAction: string; nextPath: string; summarizeRequests: (count: number) => ReactNode;
  dismissAction: AssistantActionKey;
  afterChange?: () => Promise<void>;
  additionalActions?: (item: ConversationTopic) => readonly RowAction[];
}) {
  const { t } = useTranslation(["common", "errors"]);
  const client = useQueryClient();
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
  const { filters, pagination, query, result, paginationProps } = usePagedQuery({
    filterKeys, defaultSort,
    toQuery: ({ page, pageSize, sort, search }, current): ConversationTopicQuery => {
      const status = statuses.find((item) => item === current.status) ?? "pending";
      return { page, pageSize, search, status, sort: status !== "dismissed" && sort && discardSorts.has(sort) ? defaultSort : sort };
    },
    queryKey: (query) => [...api.queryKey(query), scope], queryFn: api.fetch, meta: { silent: true, blocksView: true },
  });
  const status = statuses.find((item) => item === query.status) ?? "pending";
  const counts = useConversationTopicCounts(api, scope, query.search ?? undefined);
  const reload = async () => {
    await client.invalidateQueries({ queryKey: api.queryKeyRoot });
    setFailure(undefined);
  };
  const change = useMutation({
    meta: { handlesError: true },
    mutationFn: ({ item, action }: { item: TopicTarget; action: TopicAction; proposed?: DismissProposal }) => api[action](item.id, { version: item.version }),
    onSuccess: async (_version, { action, proposed }) => {
      setDismiss(undefined);
      if (proposed) {
        confirmation.close(proposed.proposalId);
        await proposed.markApplied();
      }
      toastSuccess(t(action === "review" ? "common:conversationTopics.reviewed" : "common:conversationTopics.removed"));
      await Promise.all([reload(), afterChange?.()]);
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
  const rowActions = (item: ConversationTopic) => item.state !== "Dismissed" ? <RowActions
    label={t("common:conversationTopics.rowActions", { topic: item.topic })} title={item.topic}
    pending={result.isPlaceholderData || failure !== undefined || change.isPending && change.variables?.item.id === item.id} actions={[
      { label: t("common:conversationTopics.review"), accessibleName: t("common:conversationTopics.review"), icon: Check,
        hidden: item.state !== "Unreviewed", onSelect: () => change.mutate({ item, action: "review" }) },
      { label: nextAction, accessibleName: nextAction, icon: ExternalLink, onSelect: () => navigate(nextPath) },
      ...(additionalActions?.(item) ?? []),
      { label: t("common:conversationTopics.dismiss"), accessibleName: t("common:conversationTopics.dismiss"), icon: Trash2,
        destructive: true, onSelect: (trigger) => setDismiss({ item, trigger }) },
    ]} /> : null;
  const labels = {
    topic: t("common:conversationTopics.topic"), description: t("common:conversationTopics.description"),
    people: t("common:conversationTopics.people"), status: t("common:conversationTopics.state"),
    dismissedBy: t("common:conversationTopics.dismissedBy"), dismissedAt: t("common:conversationTopics.dismissedAt"),
  };
  const discardColumns: Column<ConversationTopic>[] = status === "dismissed" ? [
    { id: "dismissedBy", header: labels.dismissedBy, type: "text", value: (item) => item.dismissedBy, sortable: true },
    { id: "dismissedAtUtc", header: labels.dismissedAt, type: "dateTime", value: (item) => item.dismissedAtUtc, sortable: true },
  ] : [];
  const columns: Column<ConversationTopic>[] = [
    { id: "topic", header: labels.topic, type: "text", value: (item) => item.topic, mobile: "primary", sortable: true },
    { id: "description", header: labels.description, type: "text", value: (item) => item.description, sortable: true },
    { id: "questions", header: requestsLabel, type: "integer", value: (item) => item.questions, sortable: true },
    { id: "people", header: labels.people, type: "integer", value: (item) => item.people, sortable: true },
    { id: "lastAtUtc", header: lastLabel, type: "dateTime", value: (item) => item.lastAtUtc, sortable: true },
    ...discardColumns,
    { id: "state", header: labels.status, type: "status", value: (item) => item.state, tones: topicTones, sortable: true },
    { id: "actions", header: t("common:conversationTopics.actions"), type: "actions", cell: rowActions },
  ];
  const countSummary = (totals: ConversationTopicCounts["pending"]) => <>
    <span><NumberText value={totals.topics} />{" "}{t(status === "dismissed" ? "common:conversationTopics.totalDismissed" : "common:conversationTopics.total", { count: totals.topics })}</span>
    <SublineSeparator />{summarizeRequests(totals.questions)}
  </>;
  const summary = counts.data ? countSummary(counts.data[status]) : undefined;
  return <>
    <Page title={title} help={help} phoneBody="flush" summary={summary} phoneSubtitle={summary}
      banner={<ConcurrencyBanner error={failure} isDirty={false} onSeeNew={() => { void reload(); }} onContinueEditing={() => setFailure(undefined)}
        texts={{ message: t("common:conversationTopics.conflict"), seeNew: t("common:conversationTopics.reload") }} />}>
      <FilterBar label={title} screen={title} searchLabel={t("common:conversationTopics.search")} searchValue={pagination.search ?? ""}
        onSearchChange={pagination.setSearch} onClear={filters.clear} filters={[{
          key: "status", label: labels.status, menuLabel: labels.status, value: status, active: status !== "pending",
          options: statuses.map((value) => ({ value, label: t(statusLabels[value]) })),
          onChange: (value) => filters.setFilter("status", value === "pending" ? undefined : value),
        }]} sort={{ columns, value: query.sort ?? undefined, onChange: pagination.setSort }} />
      <Surface className="overflow-hidden" phoneFlush>
        <DataTable columns={columns} rows={result.data?.items ?? []} rowKey={(item) => item.id} sort={query.sort ?? undefined}
          onSortChange={pagination.setSort} isLoading={result.isPending} isFetching={result.isFetching}
          error={result.error ? apiErrorMessage(result.error, t) : undefined} failure={result.error}
          onRetry={() => { void result.refetch(); }}
          emptyTitle={status === "pending" && !query.search ? empty : t("common:conversationTopics.empty")}
          mobileRow={(item) => <ListCard title={item.topic} trailing={rowActions(item)} fields={[
            { label: labels.description, value: item.description },
            { label: requestsLabel, value: <NumberText value={item.questions} /> },
            { label: labels.people, value: <NumberText value={item.people} /> },
            { label: lastLabel, value: <DateText value={item.lastAtUtc} kind="dateTime" /> },
            ...(status === "dismissed" ? [
              { label: labels.dismissedBy, value: item.dismissedBy ?? <EmptyValue /> },
              { label: labels.dismissedAt, value: <DateText value={item.dismissedAtUtc} kind="dateTime" /> },
            ] : []),
            { label: labels.status, value: <StatusBadge value={item.state} tones={topicTones} /> },
          ]} />} />
        {paginationProps ? <Pagination {...paginationProps} /> : null}
      </Surface>
    </Page>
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
