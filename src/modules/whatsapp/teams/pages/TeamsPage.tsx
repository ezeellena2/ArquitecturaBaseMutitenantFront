import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Users } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { toastSuccess } from "@/shared/ui/sonner";
import { apiErrorMessage, toastActionError } from "@/shared/api/errorMessage";
import { assistantActionKey, assistantProposalParam, useAssistantProposalQuery, useDropAssistantProposal } from "@/shared/assistant-actions";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { FilterBar } from "@/shared/ui/FilterBar";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DeleteIcon, EditIcon } from "@/shared/ui/icons";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import type { WhatsAppTeamResponse } from "../../api/types";
import { deleteTeam, fetchTeam, teamQueryKey, fetchTeams, teamsQueryKey, teamsQueryRoot, type TeamScope, type TeamsQuery } from "../api/teams";
import { createTeamColumns, renderTeamDetail, teamPhoneRow } from "../columns";
import { TeamDialog } from "../components/TeamDialog";

const noFilters = [] as const;

type Editing = { team?: WhatsAppTeamResponse; returnFocusTo?: HTMLElement | null };

// F022 y F102. La consulta abre desde el equipo. Editar y borrar conservan su propio menú.
function TeamsPage({ scope, assistantTenantId }: { scope: TeamScope; assistantTenantId?: string }) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [params] = useSearchParams();
  const proposal = useAssistantProposalQuery(assistantTenantId ? params.get(assistantProposalParam) : null).data;
  const closeProposal = useDropAssistantProposal();
  const proposedTeamId = proposal?.kind === "action" && proposal.state === "new"
    && assistantActionKey(proposal.action, proposal.version) === "whatsappteams.assistant.edit@1"
    ? proposal.target?.id : undefined;
  const [deleting, setDeleting] = useState<{ team: WhatsAppTeamResponse; returnFocusTo: HTMLElement | null } | null>(null);
  const { filters, query, pagination, result: teams, paginationProps } = usePagedQuery({ defaultSort: "name",
    filterKeys: noFilters,
    toQuery: ({ page, pageSize, sort, search }): TeamsQuery => ({ page, pageSize, sort, search }),
    queryKey: (query) => teamsQueryKey(scope, query), queryFn: (query) => fetchTeams(scope, query), meta: { silent: true, blocksView: true },
  });
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const { selection, open, close } = useQuickDetail(JSON.stringify(["teams", scope, query]), teams.isFetching);
  const visible = teams.data?.items.some((team) => team.id === selection?.id);
  if (selection && !visible) close();
  const showTeam = (team: WhatsAppTeamResponse, trigger: HTMLElement) => open(team.id, trigger, teams.data?.items.indexOf(team));
  const remove = useMutation({
    mutationFn: (team: WhatsAppTeamResponse) => deleteTeam(scope, team.id, team.version),
    onSuccess: async (_result, team) => {
      setDeleting(null);
      toastSuccess(t("whatsapp:teams.messages.deleted", { name: team.name }));
      await queryClient.invalidateQueries({ queryKey: teamsQueryRoot(scope) });
    },
    // La confirmación espera la respuesta y se cierra con ella, sea cual sea («Criterio · Diálogos»).
    onError: (error) => { setDeleting(null); toastActionError(error, t); },
  });

  const rowActions = (team: WhatsAppTeamResponse) => <RowActions label={t("whatsapp:teams.rowActions", { name: team.name })} title={team.name} actions={[
    { label: t("whatsapp:teams.edit"), accessibleName: t("whatsapp:teams.edit"), icon: EditIcon, onSelect: (trigger) => setEditing({ team, returnFocusTo: trigger }) },
    { label: t("whatsapp:teams.delete"), accessibleName: t("whatsapp:teams.delete"), icon: DeleteIcon, destructive: true, onSelect: (trigger) => setDeleting({ team, returnFocusTo: trigger }) },
  ]} />;
  const columns: Column<WhatsAppTeamResponse>[] = [
    ...createTeamColumns(t, scope, showTeam),
    { id: "actions", header: t("whatsapp:teams.columns.actions"), type: "actions", cell: rowActions },
  ];
  const create = <Button type="button" variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] px-3 text-[var(--marca-tx)] max-md:px-2 max-md:text-xs"
    onClick={() => setEditing({})}>{!phone ? <Plus aria-hidden="true" className="size-3.5" /> : null}{t("whatsapp:teams.create")}</Button>;

  return <>
    <Page title={t("whatsapp:teams.title")} phoneBody="gray"
      summary={teams.data ? t("whatsapp:teams.summary", { count: teams.data.totalCount }) : undefined}
      cover={{ leading: <Users className="size-5" />, phoneAction: create }} actions={phone ? undefined : create}>
      <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
        <FilterBar phoneTools="compact" className="rounded-none border-0 md:p-4" screen={t("whatsapp:teams.title")}
          label={t("common:filters.title")} searchLabel={t("whatsapp:teams.search")} filters={[]}
          searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
          sort={{ columns: [...columns, { id: "memberCount", header: t("whatsapp:teams.columns.count"), type: "integer", sortable: true }],
            value: pagination.sort, onChange: pagination.setSort }} clearLabel={t("common:actions.clear")} onClear={filters.clear} />
        <DataTable preferList={narrow} columns={columns} rows={teams.data?.items ?? []} rowKey={(team) => team.id} sort={pagination.sort} onSortChange={pagination.setSort}
          mobileRow={(team) => teamPhoneRow(team, scope, t, rowActions(team), showTeam)}
          isLoading={teams.isPending} isFetching={teams.isFetching}
          error={teams.error ? apiErrorMessage(teams.error, t) : undefined} failure={teams.error} onRetry={() => { void teams.refetch(); }}
          emptyTitle={t(pagination.search ? "whatsapp:teams.noMatches" : "whatsapp:teams.empty")} />
        {paginationProps ? <Pagination {...paginationProps} /> : null}
      </Surface>
    </Page>
    {selection && visible ? <QuickDetail selection={selection} onClose={close}
      title={t("whatsapp:teams.detail")} queryKey={teamQueryKey(scope, selection.id)} fullRecord
      load={(signal) => fetchTeam(scope, selection.id, signal)} matches={(team) => team.id === selection.id}
      onMissing={() => queryClient.invalidateQueries({ queryKey: teamsQueryRoot(scope) })}>
      {(team) => renderTeamDetail({ team, scope, t })}
    </QuickDetail> : null}
    {editing ? <TeamDialog scope={scope} assistantTenantId={assistantTenantId} team={editing.team} returnFocusTo={editing.returnFocusTo} onClose={() => setEditing(null)} /> : null}
    {!editing && proposedTeamId ? <TeamDialog key={proposedTeamId} scope={scope} assistantTenantId={assistantTenantId}
      proposedTeamId={proposedTeamId} onClose={closeProposal} /> : null}
    <ConfirmDialog open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}
      description={t("whatsapp:teams.deleteEffect")} wrapLongWords
      title={t("whatsapp:teams.confirmDelete", { name: deleting?.team.name ?? "" })} confirmLabel={t("whatsapp:teams.delete")} destructive
      returnFocusTo={deleting?.returnFocusTo} pending={remove.isPending} pendingLabel={t("whatsapp:teams.deleting")}
      onConfirm={() => { if (deleting) remove.mutate(deleting.team); }} />
  </>;
}

export function OrganizationTeamsPage({ me }: ModuleContentProps) {
  return <TeamsPage key={`${me.id}:${me.activeTenantId}`} scope="organization" assistantTenantId={me.features.includes("assistant") ? me.activeTenantId ?? undefined : undefined} />;
}

export function PlatformTeamsPage({ me }: ModuleContentProps) {
  return <TeamsPage key={me.id} scope="platform" />;
}
