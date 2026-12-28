
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileSearch, RotateCcw, Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { apiErrorMessage, toastActionError } from "@/shared/api/errorMessage";
import { AssistantProposalMark, useAssistantProposal, useAssistantProposalConfirmation } from "@/shared/assistant-actions";
import { useFormat } from "@/shared/format/useFormat";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { FilterBar } from "@/shared/ui/FilterBar";
import { BooleanText } from "@/shared/ui/format/BooleanText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { NumberText } from "@/shared/ui/format/NumberText";
import { DeleteIcon, EditIcon } from "@/shared/ui/icons";
import { Page, SublineSeparator } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { RowActions } from "@/shared/ui/RowActions";
import { StatusDot, StatusDotMark } from "@/shared/ui/StatusDot";
import { Surface } from "@/shared/ui/Surface";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import {
  fetchWhatsAppAgent, fetchWhatsAppAgentCounts, fetchWhatsAppAgents, setWhatsAppAgentActive,
  whatsAppAgentCountKey, whatsAppAgentDirectoryKey, whatsAppAgentQueryKey, whatsAppAgentQueryRoot, type WhatsAppAgentListItem, type WhatsAppAgentListQuery,
} from "../api/agent";
import { activeOrganization } from "@/tenancy/access";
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

/**
 * Los asistentes de WhatsApp de la organización: cuál es el principal y en qué equipos contesta cada uno. Desde acá se crean, se dan de
 * baja y se reactivan, con la versión de su ficha, que la lista no trae.
 */
export function AssistantsPage({ me }: ModuleContentProps) {
  const tenantId = me.activeTenantId ?? null;
  const { t } = useTranslation(["whatsapp", "common", "errors"]);
  const { formatList } = useFormat();
  const client = useQueryClient();
  const navigate = useNavigate();
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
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
  // La primera lectura de la lista crea el principal de una organización nueva: la cuenta va después, o diría cero.
  const { data: counts } = useQuery({
    enabled: result.data !== undefined,
    queryKey: whatsAppAgentCountKey(tenantId, query.search),
    queryFn: ({ signal }) => fetchWhatsAppAgentCounts(query.search, signal), meta: { silent: true },
  });
  const detail = useQuery({
    queryKey: whatsAppAgentQueryKey(tenantId, selected?.item.id ?? ""),
    queryFn: ({ signal }) => fetchWhatsAppAgent(selected?.item.id ?? "", signal),
    enabled: selected !== undefined, staleTime: 0, meta: { silent: true },
  });
  // Reactivar es un clic sin confirmación (§9): la lista no trae la versión, así que se lee la ficha en ese momento y se
  // manda la suya; si ya no está de baja, otra persona se adelantó y se avisa como un 409, sin escribir. Si falla esa lectura, lo
  // avisa la reactivación, que es lo que «Reintentar» tiene que repetir.
  const shownVersion = async (id: string, active: boolean) => {
    const current = await client.fetchQuery({
      queryKey: whatsAppAgentQueryKey(tenantId, id), queryFn: ({ signal }) => fetchWhatsAppAgent(id, signal), staleTime: 0, meta: { silent: true },
    });
    if (current.isActive === active) throw staleRow;
    return current.version;
  };
  const changeActive = useMutation({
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
  const rows = result.data?.items ?? [];
  const origin = useListOrigin(result.isSuccess && !result.isPlaceholderData && !result.isFetching);
  const { selection, open, close } = useQuickDetail(JSON.stringify(["agents", query]), result.isFetching);
  const visible = rows.some((item) => item.id === selection?.id);
  if (selection && !visible) close(Promise.resolve());
  const show = (item: WhatsAppAgentListItem, trigger: HTMLElement | null) => open(item.id, trigger, rows.indexOf(item));
  const labels = {
    name: t("whatsapp:agents.name"), principal: t("whatsapp:agents.primary"), status: t("whatsapp:agents.status"),
  };
  const rowActions = (item: WhatsAppAgentListItem) => <RowActions label={t("whatsapp:agents.actionsFor", { name: item.name })} title={item.name}
    pending={result.isPlaceholderData || changeActive.isPending && changeActive.variables?.item.id === item.id} actions={[
      { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: FileSearch, onSelect: (trigger) => show(item, trigger) },
      { label: t("whatsapp:agents.edit"), accessibleName: t("whatsapp:agents.edit"), icon: EditIcon,
        onSelect: () => { void navigate(assistantDetailPath(item.id), { state: origin(item.id) }); } },
      item.isActive ? { label: t("whatsapp:agents.deactivate"), accessibleName: t("whatsapp:agents.deactivate"), destructive: true, icon: DeleteIcon,
        disabledReason: item.isPrimary ? t("whatsapp:agents.primaryCannotDeactivate") : undefined,
        onSelect: (trigger) => setDeactivation({ item, trigger }) }
        : { label: t("whatsapp:agents.reactivate"), accessibleName: t("whatsapp:agents.reactivate"), icon: RotateCcw,
          onSelect: () => changeActive.mutate({ item, active: true }) },
    ]} />;
  const stateLabel = (active: boolean) => t(active ? "whatsapp:agents.activeState" : "whatsapp:agents.inactiveState");
  // Activo es lo habitual y va con el punto solo; la baja, escrita.
  const identity = (item: WhatsAppAgentListItem) => <CompactIdentity id={item.id} title={item.name} onOpen={(trigger) => show(item, trigger)}
    leading={<Avatar initials="" className="bg-[var(--marca-t)] text-[var(--marca-tx)]" icon={<Sparkles aria-hidden="true" className="size-4" />} />}
    mark={item.isActive ? <StatusDotMark tone="success" /> : undefined}
    status={item.isActive ? <span className="sr-only">{stateLabel(true)}</span>
      : <StatusDot tone="neutral" label={stateLabel(false)} />} />;
  const teamsLabel = (item: WhatsAppAgentListItem) => {
    const list = formatList(item.teams.map(({ name }) => name));
    return list ? <>{list}{item.teamCount > item.teams.length ? <>{" +"}<NumberText value={item.teamCount - item.teams.length} /></> : null}</> : <EmptyValue />;
  };
  const attends = (item: WhatsAppAgentListItem) => item.isPrimary ? labels.principal : teamsLabel(item);
  const columns: Column<WhatsAppAgentListItem>[] = [
    { id: "name", header: labels.name, type: "custom", mobile: "primary", sortable: true, cell: identity },
    { id: "attends", header: t("whatsapp:agents.attends"), type: "custom", cell: attends },
    { id: "actions", header: t("whatsapp:agents.actions"), type: "actions", cell: rowActions },
  ];
  const sortColumns = [...columns, { id: "isPrimary", header: labels.principal, type: "custom" as const, sortable: true },
    { id: "status", header: labels.status, type: "custom" as const, sortable: true }];
  const status = query.status ?? "all";
  const summary = counts ? <><span><NumberText value={counts.all} /> {t("whatsapp:agents.total", { count: counts.all })}</span>
    {counts.inactive > 0 ? <><SublineSeparator /><span><NumberText value={counts.inactive} /> {t("whatsapp:agents.inactiveCount")}</span></> : null}</> : activeOrganization(me)?.name;
  const tab = params.get("tab") ?? params.get(primaryAssistantParam);
  const principal = tab && !query.search && !query.status && !query.sort && query.page === 1
    ? result.data?.items.find(({ isPrimary }) => isPrimary) : undefined;
  if (principal && !result.isPlaceholderData) return <Navigate to={principalPath(principal.id, params)} replace />;

  const title = t("whatsapp:agents.title");
  const create = <Button type="button" variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] text-[var(--marca-tx)] max-md:px-2 max-md:text-xs"
    onClick={(event) => setCreation({ trigger: event.currentTarget })}>{t("whatsapp:agents.create")}</Button>;
  return <>
    <Page title={title} phoneBody="gray" summary={summary}
      cover={{ leading: <Sparkles className="size-5" />, phoneAction: create }} actions={phone ? undefined : create}>
      <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
        <FilterBar phoneTools="compact" className="rounded-none border-0 md:p-4" label={title} screen={title}
          searchLabel={t("whatsapp:agents.search")} searchValue={pagination.search ?? ""}
          onSearchChange={pagination.setSearch} clearLabel={t("common:actions.clearFilters")} onClear={filters.clear} filters={[{
          key: "status", label: labels.status, menuLabel: labels.status, value: status, active: status !== "all",
          options: statuses.map((value) => ({ value, label: t(`whatsapp:agents.filter.${value}`) })),
          onChange: (value) => filters.setFilter("status", value === "all" ? undefined : value),
        }]} sort={{ columns: sortColumns, value: query.sort, onChange: pagination.setSort }} />
        <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(item) => item.id} sort={query.sort} onSortChange={pagination.setSort}
          mobileRow={(item) => <CompactPhoneRow identity={identity(item)} summary={attends(item)} trailing={rowActions(item)} />}
          isLoading={result.isPending} isFetching={result.isFetching} error={result.error ? t("whatsapp:agents.loadFailed") : undefined}
          failure={result.error} onRetry={() => { void result.refetch(); }} emptyTitle={t("whatsapp:agents.empty")} />
        {paginationProps ? <Pagination {...paginationProps} /> : null}
      </Surface>
    </Page>
    {selection && visible ? <QuickDetail selection={selection} onClose={close}
      title={t("whatsapp:agents.detail")} queryKey={whatsAppAgentDirectoryKey(tenantId, query)}
      // La ficha del contrato no trae los equipos: salen de una lectura nueva de esta misma página de la lista.
      load={async (signal) => {
        const [agent, directory] = await Promise.all([fetchWhatsAppAgent(selection.id, signal), fetchWhatsAppAgents(query, signal)]);
        const listed = directory.items.find(({ id }) => id === selection.id);
        return listed && { agent, listed };
      }}
      matches={({ agent }) => agent.id === selection.id} onMissing={() => result.refetch()}
      onRead={({ listed }, at) => {
        if (at > Math.max(result.dataUpdatedAt, result.errorUpdatedAt) && !result.isFetching
          && JSON.stringify(rows.find(({ id }) => id === listed.id)) !== JSON.stringify(listed)) void result.refetch();
      }}
      footer={({ agent }) => <Button variant="outline" asChild className="min-h-11 max-md:w-full">
        <Link to={assistantDetailPath(agent.id)} state={origin(agent.id)}>{t("whatsapp:agents.edit")}</Link>
      </Button>}>
      {({ agent, listed }) => <DetailGrid layout="summary" items={[
        { key: "name", label: labels.name, value: agent.name },
        { key: "status", label: labels.status, value: <StatusDot tone={agent.isActive ? "success" : "neutral"} label={stateLabel(agent.isActive)} /> },
        { key: "primary", label: labels.principal, value: <BooleanText value={agent.isPrimary} /> },
        { key: "teams", label: t("whatsapp:teams.title"), value: teamsLabel(listed) },
        ...(agent.profile?.presentation ? [{ key: "presentation", label: t("whatsapp:assistant.profile.presentation"), value: agent.profile.presentation, valueClassName: "w-full text-left" }] : []),
        { key: "cases", label: t("whatsapp:assistant.tabs.cases"), value: <NumberText value={agent.cases.filter(({ isFallback }) => !isFallback).length} /> },
      ]} />}
    </QuickDetail> : null}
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
