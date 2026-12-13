
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { apiErrorMessage, toastActionError } from "@/shared/api/errorMessage";
import { AssistantProposalMark, useAssistantProposal, useAssistantProposalConfirmation } from "@/shared/assistant-actions";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import type { ModuleContentProps } from "@/shared/modules/types";
import { ListCard } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { NumberText } from "@/shared/ui/format/NumberText";
import { DeleteIcon, EditIcon } from "@/shared/ui/icons";
import { Page, SublineSeparator } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { StatusDot } from "@/shared/ui/StatusDot";
import { Surface } from "@/shared/ui/Surface";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import {
  fetchWhatsAppAgent, fetchWhatsAppAgentCounts, fetchWhatsAppAgents, setWhatsAppAgentActive,
  whatsAppAgentCountKey, whatsAppAgentDirectoryKey, whatsAppAgentQueryKey, whatsAppAgentQueryRoot, type WhatsAppAgentListItem, type WhatsAppAgentListQuery,
} from "../api/agent";
import { teamsQueryRoot } from "../../teams/api/teams";
import { NewAssistantDialog } from "../components/NewAssistantDialog";
import { assistantDetailPath, primaryAssistantParam, principalPath } from "../paths";

const statuses = ["all", "active", "inactive"] as const;
const sorts = ["name", "-name", "isPrimary", "-isPrimary", "status", "-status"] as const;
const filterKeys = ["status"] as const;
type SelectedAgent = { item: Pick<WhatsAppAgentListItem, "id" | "name">; trigger: HTMLElement | null };
const confirmRemoval = () => true;
/** La fila mostraba otro estado: alguien ya lo cambió, como un 409. */
const staleRow = new Error("stale-row");

export function AssistantsPage({ me }: ModuleContentProps) {
  const tenantId = me.activeTenantId ?? null;
  const { t } = useTranslation(["whatsapp", "common", "errors"]);
  const { formatList } = useFormat();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [creation, setCreation] = useState<{ trigger: HTMLElement | null }>();
  const [deactivation, setDeactivation] = useState<SelectedAgent>();
  const removal = useAssistantProposal("assistants.remove@1", confirmRemoval);
  const confirmation = useAssistantProposalConfirmation(removal.status === "ready" ? removal : undefined);
  const reviewed = confirmation.open;
  const target = reviewed?.proposal.target;
  const selected = deactivation ?? (target?.version != null ? { item: { id: target.id, name: target.label }, trigger: null } : undefined);
  const closeDeactivation = () => {
    if (deactivation) setDeactivation(undefined);
    if (reviewed) confirmation.close(reviewed.proposalId);
  };
  const { filters, pagination, paginationProps, query, result } = usePagedQuery({
    filterKeys,
    toQuery: ({ page, pageSize, sort, search }, current): WhatsAppAgentListQuery => ({
      page, pageSize, search, status: statuses.find((status) => current.status === status), sort: sorts.find((mode) => mode === sort),
    }),
    queryKey: (query) => whatsAppAgentDirectoryKey(tenantId, query), queryFn: fetchWhatsAppAgents,
    meta: { silent: true, blocksView: true },
  });
  const { data: counts } = useQuery({
    queryKey: whatsAppAgentCountKey(tenantId, query.search),
    queryFn: ({ signal }) => fetchWhatsAppAgentCounts(query.search, signal), meta: { silent: true },
  });
  const detail = useQuery({
    queryKey: whatsAppAgentQueryKey(tenantId, selected?.item.id ?? ""),
    queryFn: ({ signal }) => fetchWhatsAppAgent(selected?.item.id ?? "", signal),
    enabled: selected !== undefined, staleTime: 0, meta: { silent: true },
  });
  // Reactivar es un clic sin confirmación (§9): la lista no trae la versión, así que se lee la ficha en ese momento y se
  // manda la suya; si ya no está de baja, otra persona se adelantó y se avisa como un 409, sin escribir.
  const shownVersion = async (id: string, active: boolean) => {
    const current = await client.fetchQuery({
      queryKey: whatsAppAgentQueryKey(tenantId, id), queryFn: ({ signal }) => fetchWhatsAppAgent(id, signal), staleTime: 0,
    });
    if (current.isActive === active) throw staleRow;
    return current.version;
  };
  const changeActive = useMutation({
    meta: { handlesError: true },
    mutationFn: async ({ item, active, version }: { item: SelectedAgent["item"]; active: boolean; version?: number; confirmed?: typeof reviewed }) =>
      setWhatsAppAgentActive(item.id, active, version ?? await shownVersion(item.id, active)),
    onSuccess: async (_, { active, confirmed }) => {
      await confirmed?.markApplied();
      if (!active) closeDeactivation();
      toastSuccess(t(active ? "whatsapp:agents.reactivated" : "whatsapp:agents.deactivated"));
      void client.invalidateQueries({ queryKey: whatsAppAgentQueryRoot });
      void client.invalidateQueries({ queryKey: teamsQueryRoot("organization") });
    },
    onError: (error, { active }) => {
      if (!active) closeDeactivation();
      if (error === staleRow) toastError(t("errors:concurrency.banner"));
      else toastActionError(error, t);
      void client.invalidateQueries({ queryKey: whatsAppAgentQueryRoot });
    },
  });

  // Como en TeamDialog: la propuesta se armó sobre otra versión que la que se acaba de leer; confirmarla daría un 409.
  const staleProposal = !deactivation && Boolean(reviewed) && detail.data !== undefined && !detail.isFetching
    && target?.version !== detail.data.version;
  const labels = {
    name: t("whatsapp:agents.name"), principal: t("whatsapp:agents.primary"), teams: t("whatsapp:teams.title"), status: t("whatsapp:agents.status"),
  };
  const rowActions = (item: WhatsAppAgentListItem) => <RowActions label={t("whatsapp:agents.actionsFor", { name: item.name })} title={item.name}
    pending={result.isPlaceholderData || changeActive.isPending && changeActive.variables?.item.id === item.id} actions={[
      { label: t("whatsapp:agents.edit"), accessibleName: t("whatsapp:agents.edit"), icon: EditIcon,
        onSelect: () => { void navigate(assistantDetailPath(item.id)); } },
      item.isActive ? { label: t("whatsapp:agents.deactivate"), accessibleName: t("whatsapp:agents.deactivate"), destructive: true, icon: DeleteIcon,
        disabledReason: item.isPrimary ? t("whatsapp:agents.primaryCannotDeactivate") : undefined,
        onSelect: (trigger) => setDeactivation({ item, trigger }) }
        : { label: t("whatsapp:agents.reactivate"), accessibleName: t("whatsapp:agents.reactivate"), icon: RotateCcw,
          onSelect: () => changeActive.mutate({ item, active: true }) },
    ]} />;
  const stateMark = (item: WhatsAppAgentListItem) => <StatusDot tone={item.isActive ? "success" : "neutral"}
    label={t(item.isActive ? "whatsapp:agents.activeState" : "whatsapp:agents.inactiveState")} />;
  const primaryMark = (item: WhatsAppAgentListItem) => item.isPrimary ? t("whatsapp:agents.primaryYes") : <EmptyValue />;
  const teamsLabel = (item: WhatsAppAgentListItem) => {
    const list = formatList(item.teams.map(({ name }) => name));
    return list ? <>{list}{item.teamCount > item.teams.length ? <>{" +"}<NumberText value={item.teamCount - item.teams.length} /></> : null}</> : <EmptyValue />;
  };
  const columns: Column<WhatsAppAgentListItem>[] = [
    { id: "name", header: labels.name, type: "custom", mobile: "primary", sortable: true,
      cell: (item) => <Link className="font-medium hover:underline focus-visible:underline" to={assistantDetailPath(item.id)}>{item.name}</Link> },
    { id: "isPrimary", header: labels.principal, type: "custom", sortable: true, cell: primaryMark },
    { id: "teams", header: labels.teams, type: "custom", cell: teamsLabel },
    { id: "status", header: labels.status, type: "custom", sortable: true, cell: stateMark },
    { id: "actions", header: t("whatsapp:agents.actions"), type: "actions", cell: rowActions },
  ];
  const status = query.status ?? "all";
  const summary = counts ? <><span><NumberText value={counts.all} /> {t("whatsapp:agents.total", { count: counts.all })}</span>
    {counts.inactive > 0 ? <><SublineSeparator /><span><NumberText value={counts.inactive} /> {t("whatsapp:agents.inactiveCount")}</span></> : null}</> : undefined;
  const tab = params.get("tab") ?? params.get(primaryAssistantParam);
  const principal = tab && !query.search && !query.status && !query.sort && query.page === 1
    ? result.data?.items.find(({ isPrimary }) => isPrimary) : undefined;
  if (principal && !result.isPlaceholderData) return <Navigate to={principalPath(principal.id, params)} replace />;

  const title = t("whatsapp:agents.title");
  return <>
    <Page title={title} phoneBody="flush" summary={summary} phoneSubtitle={summary}
      fab={{ label: t("whatsapp:agents.create"), onClick: () => setCreation({ trigger: document.activeElement instanceof HTMLElement ? document.activeElement : null }) }}
      actions={<Button type="button" onClick={(event) => setCreation({ trigger: event.currentTarget })}>
        <Plus aria-hidden="true" />{t("whatsapp:agents.create")}</Button>}>
      <FilterBar label={title} screen={title} searchLabel={t("whatsapp:agents.search")} searchValue={pagination.search ?? ""}
        onSearchChange={pagination.setSearch} onClear={filters.clear} filters={[{
          key: "status", label: labels.status, menuLabel: labels.status, value: status, active: status !== "all",
          options: statuses.map((value) => ({ value, label: t(`whatsapp:agents.filter.${value}`) })),
          onChange: (value) => filters.setFilter("status", value === "all" ? undefined : value),
        }]} sort={{ columns, value: query.sort, onChange: pagination.setSort }} />
      <Surface className="overflow-hidden" phoneFlush>
        <DataTable columns={columns} rows={result.data?.items ?? []} rowKey={(item) => item.id} sort={query.sort} onSortChange={pagination.setSort}
          mobileRow={(item) => <ListCard title={item.name} to={assistantDetailPath(item.id)} trailing={rowActions(item)}
            fields={[{ label: labels.principal, value: primaryMark(item) }, { label: labels.teams, value: teamsLabel(item) }, { label: labels.status, value: stateMark(item) }]} />}
          isLoading={result.isPending} isFetching={result.isFetching} error={result.error ? t("whatsapp:agents.loadFailed") : undefined}
          onRetry={() => { void result.refetch(); }} emptyTitle={t("whatsapp:agents.empty")} />
        {paginationProps ? <Pagination {...paginationProps} /> : null}
      </Surface>
    </Page>
    {creation ? <NewAssistantDialog onClose={() => setCreation(undefined)} returnFocusTo={creation.trigger} /> : null}
    <ConfirmDialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) closeDeactivation(); }}
      title={t("whatsapp:agents.confirmDeactivate", { name: selected?.item.name })}
      titleAside={!deactivation && reviewed ? <AssistantProposalMark /> : undefined}
      description={t("whatsapp:agents.deactivateHelp")} confirmLabel={t("whatsapp:agents.deactivate")} destructive
      returnFocusTo={selected?.trigger} pending={changeActive.isPending && Boolean(selected)}
      confirmDisabled={!detail.data || detail.isFetching || detail.data.isPrimary || !detail.data.isActive || detail.isError || staleProposal}
      banner={detail.error ? <p role="alert">{apiErrorMessage(detail.error, t)}</p>
        : staleProposal ? <p role="alert">{t("errors:concurrency.banner")}</p> : undefined}
      onConfirm={() => {
        if (!selected || !detail.data) return;
        changeActive.mutate({ item: selected.item, active: false, version: deactivation ? detail.data.version : target?.version ?? undefined,
          confirmed: deactivation ? undefined : reviewed });
      }} />
  </>;
}
