import { useTranslation } from "react-i18next";
import { Contact, Pencil, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router";
import { usePermissions } from "@/auth/usePermissions";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { CompanyResponse, RoleResponse } from "@/shared/api/types";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { DataTable } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { Pagination } from "@/shared/ui/Pagination";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { RoleIdentity, RoleSummary } from "@/shared/ui/RoleSummary";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import { createCompanyRoleColumns } from "../columns";
import type { CompanyRoles } from "./useCompanyRoles";

/** Solo roles propios. El detalle relee la misma página por el origen autorizado de la empresa. */
export function CompanyRolesTab({ roles, company }: { roles: CompanyRoles; company: CompanyResponse }) {
  const { t } = useTranslation(["companies", "roles", "common"]);
  const format = useFormat();
  const { can } = usePermissions();
  const canEdit = can("roles.manage");
  const navigate = useNavigate();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const { result, query, pagination, paginationProps } = usePagedQuery({ filterKeys: [] as const, prefix: "roles.", defaultSort: "name",
    toQuery: ({ page, pageSize, sort }) => ({ page, pageSize, sort }),
    queryKey: (page) => [...roles.own.queryKeyRoot, page], queryFn: (page) => roles.own.queryFn(page),
    enabled: roles.canReadRoles, staleTime: 30_000, meta: { silent: true } });
  const origin = useListOrigin(result.isSuccess && !result.isPlaceholderData && !result.isFetching);
  const { selection, open, close } = useQuickDetail(JSON.stringify([company.id, query, canEdit, roles.canReadRoles]), result.isFetching);
  const own = (role: RoleResponse) => role.scope === "SpecificCompany" && role.companyId === company.id;
  const rows = (result.data?.items ?? []).filter(own);
  const identity = (role: RoleResponse) => <RoleIdentity role={role} onOpen={(trigger) => open(role.id, trigger, rows.indexOf(role))} />;
  const roleActions = (role: RoleResponse) => {
    if (!roles.canReadRoles) return null;
    const edit = canEdit && !role.isSystemRole;
    const label = t(edit ? "companies:actions.edit" : "roles:viewPermissions");
    return <RowActions label={t("companies:roleActions", { name: role.name })} title={role.name} actions={[
      { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: Contact, onSelect: (trigger) => open(role.id, trigger, rows.indexOf(role)) },
      { label, accessibleName: label, icon: edit ? Pencil : ShieldCheck,
        onSelect: () => { void navigate(`/org/roles/${encodeURIComponent(role.id)}`, { state: origin(role.id) }); } },
    ]} />;
  };
  const columns = createCompanyRoleColumns(t, identity, roleActions);

  return <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
    {/* Solo ordena: en el teléfono va «Ordenar por» a la vista, sin un botón de filtro que abra una pantalla para eso. */}
    <div className="max-md:pt-2"><FilterBar label={t("companies:detail.roles")} filters={[]} onClear={() => pagination.setSort("name")} phoneTools="none"
      sort={{ columns: [...columns, { id: "permissions", sortable: true, header: t("companies:roleColumns.permissions"), type: "integer" }],
        value: pagination.sort, onChange: pagination.setSort }} /></div>
    <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(role) => role.id} sort={pagination.sort} onSortChange={pagination.setSort}
      mobileRow={(role) => <CompactPhoneRow identity={identity(role)} summary={t("companies:roleUsers", countOf(format, role.userCount))} trailing={roleActions(role)} />}
      isLoading={result.isPending} isFetching={result.isFetching} error={result.error ? apiErrorMessage(result.error, t) : undefined}
      failure={result.error} onRetry={() => { void result.refetch(); }} emptyTitle={t("companies:detail.rolesEmpty")} />
    {paginationProps ? <Pagination {...paginationProps} /> : null}
    {selection && roles.canReadRoles && rows.some((role) => role.id === selection.id) ?
      <QuickDetail selection={selection} onClose={close} title={t("roles:quickDetail")} queryKey={[...roles.own.queryKeyRoot, query]}
        load={async (signal) => (await roles.own.queryFn(query, signal)).items.find((item) => item.id === selection.id)}
        matches={(role) => role.id === selection.id && own(role)} onMissing={() => result.refetch()}>
        {(role) => <RoleSummary role={role} scope={company.name} permissionCount={role.permissions.length} />}
      </QuickDetail> : null}
  </Surface>;
}
