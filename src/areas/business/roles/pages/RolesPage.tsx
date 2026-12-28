import { companyOptions } from "@/shared/api/resourceOptions";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import { Contact, ShieldCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { usePermissions } from "@/auth/usePermissions";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { apiErrorMessage, toastActionError } from "@/shared/api/errorMessage";
import type { Column } from "@/shared/ui/DataTable";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DataTable } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DialogDescription } from "@/shared/ui/dialog";
import { FilterBar } from "@/shared/ui/FilterBar";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import { toastSuccess } from "@/shared/ui/sonner";
import type { RoleResponse } from "@/shared/api/types";
import { AssistantProposalMark, AssistantProposalReturn, useAssistantProposal, useAssistantProposalConfirmation } from "@/shared/assistant-actions";
import { activeOrganization } from "@/tenancy/access";
import {
  deleteRole,
  fetchRole,
  fetchRoles,
  fetchRoleCounts,
  roleCountsQueryKey,
  roleQueryKey,
  rolesQueryKey,
  rolesQueryKeyRoot,
  type RolesQuery,
} from "../api/roles";
import { roleIdentity, roleScope, roleSortColumns, roleDetails } from "../columns";
import { useFormat } from "@/shared/format/useFormat";
import { countOf } from "@/shared/format/countOf";

// «Vale en» (tablero Roles): toda la organización o una empresa por nombre, en un solo filtro.
const roleFilterKeys = ["vale"] as const;

/** Dar de baja no tiene campos: lo que se confirma es cuál, que es el rol que nombra la propuesta. */
const toRemoveProposal = (): true => true;

interface RemoveVariables {
  readonly role: RoleResponse;
  readonly version: number;
  /** Con una propuesta del asistente: la tarjeta pasa a aplicada después de la baja. */
  readonly markApplied?: () => Promise<void>;
}

/** La lista de roles. Dar de baja se confirma acá, también cuando lo propone el asistente: la pregunta es la misma. */
export function RolesPage() {
  const { t } = useTranslation(["roles", "common"]);
  const format = useFormat();
  const { can } = usePermissions();
  const canManage = can("roles.manage");
  const { data: currentUser } = useCurrentUser();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { filters, pagination, query, result: roles, paginationProps } = usePagedQuery({
    filterKeys: roleFilterKeys,
    defaultSort: "name",
    toQuery: (page, values): RolesQuery => ({
      ...page,
      scope: values.vale === "Organization" ? "Organization" : undefined,
      companyId: values.vale && values.vale !== "Organization" ? values.vale : undefined,
    }),
    queryKey: rolesQueryKey, queryFn: fetchRoles, meta: { silent: true, blocksView: true },
  });
  const vale = filters.values.vale;
  const [companiesOpen, setCompaniesOpen] = useState(false);
  const companies = useResourceOptions(companyOptions, can("companies.read") && companiesOpen);
  const activeCompanies = (companies.data?.items ?? []).filter((company) => company.status === "Active");
  // El resumen cuenta todo lo de la lista: los conteos se piden una vez, sin la búsqueda ni los filtros, porque los filtros
  // no llevan cantidades (143).
  const counts = useQuery({ queryKey: roleCountsQueryKey(), queryFn: () => fetchRoleCounts(), meta: { silent: true } });
  const [deleteTrigger, setDeleteTrigger] = useState<HTMLButtonElement | null>(null);
  const [roleToDelete, setRoleToDelete] = useState<RoleResponse | null>(null);
  // Confirmar-Propuesta y su M- (ADR 0068 §9): con `?proposal=<id>`, la confirmación de dar de baja abre sobre el rol que
  // nombra la propuesta, con «Propuesta del asistente» en el título, hasta que se cierra. Lo lee de nuevo para decir si
  // alguien lo tiene, como siempre: con personas, «Dar de baja» queda apagado con su motivo. Cerrarla saca `?proposal` y la
  // lista vuelve a ser la de siempre.
  const removeProposal = useAssistantProposal("roles.remove@1", toRemoveProposal);
  const proposedRoleId = removeProposal.status === "ready" ? removeProposal.proposal.target?.id : undefined;
  const proposedRole = useQuery({ queryKey: roleQueryKey(proposedRoleId ?? ""), queryFn: () => fetchRole(proposedRoleId!),
    enabled: canManage && Boolean(proposedRoleId), meta: { silent: true } });
  const removeConfirmation = useAssistantProposalConfirmation(removeProposal.status === "ready" ? removeProposal : undefined);
  const closeProposal = removeConfirmation.close;
  const removing = removeConfirmation.open && canManage && proposedRole.data && proposedRole.data.id === proposedRoleId
    && !proposedRole.data.isSystemRole && roleToDelete === null
    ? { proposal: removeConfirmation.open, role: proposedRole.data } : undefined;
  const remove = useMutation({
    mutationFn: ({ role, version }: RemoveVariables) => deleteRole(role.id, version),
    onSuccess: async (_result, { role, markApplied }) => {
      if (markApplied) void markApplied();
      setRoleToDelete(null);
      toastSuccess(t("roles:removed", { name: role.name }));
      await queryClient.invalidateQueries({ queryKey: rolesQueryKeyRoot });
    },
    // La confirmación espera la respuesta y se cierra con ella, sea cual sea («Criterio · Diálogos»).
    onError: (error) => { setRoleToDelete(null); toastActionError(error, t); },
  });
  if (!canManage && roleToDelete) setRoleToDelete(null);
  const confirmRole = canManage ? removing?.role ?? roleToDelete : null;
  const confirmInUse = removing && removing.role.userCount > 0 ? removing.role.userCount : 0;
  function confirmRemove() {
    if (!canManage) return;
    if (removing) {
      // Manda la versión que leyó la propuesta al abrirse; la confirmación se cierra con la respuesta, junto con la propuesta.
      const { proposal, role } = removing;
      remove.mutate({ role, version: proposal.proposal.target?.version ?? role.version, markApplied: proposal.markApplied },
        { onSettled: () => closeProposal(proposal.proposalId) });
    }
    else if (roleToDelete) remove.mutate({ role: roleToDelete, version: roleToDelete.version });
  }

  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const rows = roles.data?.items ?? [];
  const ambiguous = repeatedNames(rows, (role) => role.name);
  const label = (role: RoleResponse) => ambiguous(role) ? `${role.name} · ${roleScope(role, t)}` : role.name;
  const origin = useListOrigin(roles.isSuccess && !roles.isPlaceholderData && !roles.isFetching);
  const { selection, open, close } = useQuickDetail(JSON.stringify(["roles", query, canManage, can("roles.read")]), roles.isFetching);
  const identity = (role: RoleResponse) => roleIdentity(role, t, (trigger) => open(role.id, trigger, rows.indexOf(role)));
  const showEditor = (role: RoleResponse) => { void navigate(`/org/roles/${encodeURIComponent(role.id)}`, { state: origin(role.id) }); };
  const rowActions = (role: RoleResponse) => <RowActions
        label={t("roles:rowActions", { name: label(role) })}
        title={label(role)} showMenuTitle={ambiguous(role)}
        actions={[
          { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: Contact, onSelect: (trigger) => open(role.id, trigger, rows.indexOf(role)) },
          { label: t("roles:viewPermissions"), accessibleName: t("roles:viewPermissions"), icon: ShieldCheck, onSelect: () => showEditor(role), hidden: !role.isSystemRole && canManage },
          { label: t("roles:edit"), accessibleName: t("roles:edit"), icon: Pencil, onSelect: () => showEditor(role), hidden: role.isSystemRole || !canManage },
          // Con usuarios no se puede inactivar: la opción va apagada y con el motivo debajo (pantallas-y-ui, 13/10).
          { label: t("roles:deactivate"), accessibleName: t("roles:deactivate"), icon: Trash2, onSelect: (trigger) => { setDeleteTrigger(trigger); setRoleToDelete(role); },
            disabledReason: role.userCount > 0 ? t("roles:inUse", countOf(format, role.userCount)) : undefined,
            destructive: true, hidden: role.isSystemRole || !canManage },
        ]}
      />;
  const columns: Column<RoleResponse>[] = [
    { id: "name", header: t("roles:columns.name"), type: "custom", mobile: "primary", sortable: true, cell: identity },
    { id: "scope", header: t("roles:columns.scope"), type: "custom", sortable: true, sortAs: "status", className: "w-[38%]", cell: (role) => roleScope(role, t) },
    { id: "actions", header: t("roles:columns.actions"), type: "actions", cell: rowActions },
  ];

  const totals = counts.data?.total;
  const listSummary = roles.data ? totals
    ? t("roles:listSummary", { ...countOf(format, totals.all), organization: format.formatInteger(totals.organization), company: format.formatInteger(totals.company) })
    : t("roles:listSummaryFallback", countOf(format, roles.data.totalCount)) : roles.isError ? null : undefined;
  const filterValue = vale ?? "";

  const create = canManage ? <Button asChild variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] px-3 text-[var(--marca-tx)] max-md:px-2 max-md:text-xs">
    <Link to="/org/roles/nuevo" state={origin("")}>{!phone ? <Plus aria-hidden="true" className="size-3.5" /> : null}{t("roles:create")}</Link>
  </Button> : null;
  return <>
    <Page title={t("roles:title")} summary={listSummary} phoneBody="gray" phoneSubtitle={t("common:navigation.administration")}
      cover={{ leading: <ShieldCheck className="size-5" />, phoneAction: create }} actions={phone ? undefined : create}>
      <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
        <FilterBar className="rounded-none border-0 md:p-4" sort={{ columns: roleSortColumns(t), value: pagination.sort, onChange: pagination.setSort }} phoneTools="compact" screen={t("roles:title")}
          label={t("roles:filters.label")}
          searchLabel={t("roles:filters.search")}
          searchValue={pagination.search ?? ""}
          onSearchChange={pagination.setSearch}
          filters={[{
            key: "vale",
            label: t("roles:filters.scope"),
            menuLabel: t("roles:filters.scopeMenu"),
            value: filterValue,
            active: vale !== undefined, remote: companies.remote, onOpenChange: setCompaniesOpen, selectedLabel: companies.knownItems.find((item) => item.id === vale)?.name,
            onChange: (value) => filters.setFilter("vale", value === "all" ? undefined : value),
            options: [
              { value: "all", label: t("roles:filters.allScopes") },
              { value: "Organization", label: t("roles:scope.organization") },
              ...activeCompanies.map((company) => ({ value: company.id, label: company.name })),
            ],
          }]}
          clearLabel={t("common:actions.clear")}
          onClear={filters.clear}
        />
          <DataTable preferList={narrow}
            columns={columns}
            mobileRow={(role) => <CompactPhoneRow identity={identity(role)} summary={roleScope(role, t)} trailing={rowActions(role)} />}
            rows={roles.data?.items ?? []}
            rowKey={(role) => role.id}
            isLoading={roles.isPending}
            isFetching={roles.isFetching}
            error={roles.error ? apiErrorMessage(roles.error, t) : undefined}
            failure={roles.error} onRetry={() => { void roles.refetch(); }}
            emptyTitle={vale || pagination.search ? t("roles:emptyFiltered") : t("roles:empty")}
            emptyAction={vale || pagination.search ? <Button type="button" variant="outline" onClick={filters.clear}>{t("common:actions.clearFilters")}</Button> : undefined}
            sort={pagination.sort}
            onSortChange={pagination.setSort}
          />
          {paginationProps ? <Pagination {...paginationProps} /> : null}
        </Surface>
    </Page>
    {selection && !confirmRole && can("roles.read") && rows.some((role) => role.id === selection.id) ?
      <QuickDetail selection={selection} onClose={close} title={t("roles:quickDetail")} fullRecord queryKey={roleQueryKey(selection.id)}
        load={(signal) => fetchRole(selection.id, signal)} matches={(role) => role.id === selection.id} onMissing={() => roles.refetch()}>
        {(role) => roleDetails(role, t)}
      </QuickDetail> : null}
    <ConfirmDialog
      open={confirmRole !== null} returnFocusTo={removing ? undefined : deleteTrigger}
      onOpenChange={(open) => {
        if (open) return;
        setRoleToDelete(null);
        if (removing) closeProposal(removing.proposal.proposalId);
      }}
      title={t("roles:confirmDeactivate", { name: confirmRole ? label(confirmRole) : "" })}
      titleAside={removing ? <AssistantProposalMark /> : undefined}
      banner={<DetailGrid phone={phone} items={[
        { key: "organization", label: t("common:assistantProposal.organization"), value: activeOrganization(currentUser)?.name },
        { key: "role", label: t("roles:columns.name"), value: confirmRole ? label(confirmRole) : null },
      ]} />}
      // Desde la propuesta puede abrir sobre un rol que alguien tiene: lo que la ruta frena lo dice la confirmación.
      notice={<>
        <Banner tone="warning"><DialogDescription asChild><span>
          {confirmInUse ? t("roles:inUse", countOf(format, confirmInUse)) : t("roles:confirmDeactivateDescription")}
        </span></DialogDescription></Banner>
        {removing ? <AssistantProposalReturn disabled={remove.isPending} /> : null}
      </>}
      confirmDisabledReason={confirmInUse ? t("roles:inUse", countOf(format, confirmInUse)) : undefined}
      confirmLabel={t("roles:deactivate")}
      destructive
      pending={remove.isPending} pendingLabel={t("roles:deactivating")}
      onConfirm={confirmRemove}
    />
  </>;
}
