import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { Building2, Contact, Users, ShieldCheck, Pencil, Plus, Power } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { usePermissions } from "@/auth/usePermissions";
import { apiErrorMessage, toastActionError } from "@/shared/api/errorMessage";
import type { CompanyResponse } from "@/shared/api/types";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DataTable } from "@/shared/ui/DataTable";
import { FormError } from "@/shared/ui/FormError";
import { FilterBar } from "@/shared/ui/FilterBar";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import { toastSuccess } from "@/shared/ui/sonner";
import {
  changeCompanyStatus,
  companiesCountQueryKey,
  companiesQueryKey,
  companiesQueryRoot,
  fetchCompany, companyQueryKey,
  fetchCompanies,
  fetchCompanyCounts,
  type CompaniesQuery,
} from "../api/companies";
import { createCompanyColumns, companyDetails, companyIdentity, companySortColumns, companySummary } from "../columns";
import { useFormat } from "@/shared/format/useFormat";
import { countOf } from "@/shared/format/countOf";
import { CompanyDialog } from "../components/CompanyDialog";

const statusValues = [undefined, "Active", "Inactive"] as const;
const companyFilterKeys = ["status"] as const;

// «Delta S.A.» + «. Quedaste…» no repite el punto final del nombre.
const sentence = (text: string) => text.replace("..", ".");

export function CompaniesPage() {
  const { t } = useTranslation(["companies", "common"]);
  const format = useFormat();
  const { can, canInCompany } = usePermissions();
  const canManage = can("companies.manage");
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { filters, pagination, query, result: companies, paginationProps } = usePagedQuery({
    filterKeys: companyFilterKeys,
    defaultSort: "name",
    toQuery: (page, values): CompaniesQuery => ({
      ...page,
      status: values.status === "Active" || values.status === "Inactive" ? values.status : undefined,
    }),
    queryKey: companiesQueryKey, queryFn: fetchCompanies, meta: { silent: true, blocksView: true },
  });
  const { status } = query;
  const counts = useQuery({ queryKey: companiesCountQueryKey(), queryFn: () => fetchCompanyCounts(), meta: { silent: true } });
  // «Crear empresa» o «Editar» de una fila: el diálogo se monta solo mientras está abierto y es dueño de su borrador.
  const [dialog, setDialog] = useState<{ company?: CompanyResponse; returnFocusTo?: HTMLElement | null } | null>(null);
  // «Inactivar» de una fila: la confirmación le devuelve el foco al ⋮ de esa fila.
  const [statusTarget, setStatusTarget] = useState<{ company: CompanyResponse; name: string; trigger: HTMLButtonElement | null } | null>(null);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: companiesQueryRoot });
  };
  const updateStatus = useMutation({
    mutationFn: (company: CompanyResponse) => changeCompanyStatus(company.id, { status: company.status === "Active" ? "Inactive" : "Active", version: company.version }),
    onSuccess: async (_result, company) => {
      setStatusTarget(null);
      toastSuccess(sentence(t(company.status === "Active" ? "companies:messages.deactivated" : "companies:messages.activated", { name: company.name })));
      await invalidate();
    },
    // La confirmación espera la respuesta y se cierra con ella, sea cual sea («Criterio · Diálogos»).
    onError: (error) => { setStatusTarget(null); toastActionError(error, t); },
  });

  if (!canManage) {
    if (dialog) setDialog(null);
    if (statusTarget) setStatusTarget(null);
  }
  const openCreate = () => setDialog({});

  const { phone } = useAppChrome();
  const { data: account } = useCurrentUser();
  const organization = account?.organizations.find((item) => item.id === account.activeTenantId)?.name;
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const rows = companies.data?.items ?? [];
  const origin = useListOrigin(companies.isSuccess && !companies.isPlaceholderData && !companies.isFetching);
  const { selection, open, close } = useQuickDetail(JSON.stringify(["companies", query, canManage, can("companies.read")]), companies.isFetching);
  const repeated = repeatedNames(rows, (company) => company.name);
  const identifier = (company: CompanyResponse) => repeated(company) && company.taxId && !format.isLoading
    ? format.formatTaxId(company.taxId) : undefined;
  const identity = (company: CompanyResponse) => companyIdentity(company, narrow,
    (trigger) => open(company.id, trigger, rows.indexOf(company)), identifier(company));
  const rowActions = (company: CompanyResponse) => {
    const members = canInCompany(company.id, "company.members.read");
    const roles = can("roles.read");
    if (!members && !roles && !canManage) return null;
    const path = `/org/empresas/${encodeURIComponent(company.id)}`;
    const tax = identifier(company);
    const name = tax ? `${company.name} · ${tax}` : company.name;
    return <RowActions label={t("companies:rowActions", { name })} title={name} showMenuTitle={Boolean(tax)} actions={[
        { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: Contact,
          onSelect: (trigger) => open(company.id, trigger, rows.indexOf(company)) },
        { label: t("companies:viewMembers"), accessibleName: t("companies:viewMembers"), icon: Users, hidden: !members,
          onSelect: () => { void navigate(path, { state: origin(company.id) }); } },
        { label: t("companies:viewRoles"), accessibleName: t("companies:viewRoles"), icon: ShieldCheck, hidden: !roles,
          onSelect: () => { void navigate(`${path}?tab=roles`, { state: origin(company.id) }); } },
        { label: t("companies:actions.edit"), accessibleName: t("companies:actions.edit"), icon: Pencil, onSelect: (trigger) => setDialog({ company, returnFocusTo: trigger }), hidden: !canManage },
        { label: t(company.status === "Active" ? "companies:actions.deactivate" : "companies:actions.activate"), accessibleName: t(company.status === "Active" ? "companies:actions.deactivate" : "companies:actions.activate"), icon: Power, destructive: company.status === "Active",
          onSelect: (trigger) => { if (company.status === "Active") setStatusTarget({ company, name, trigger }); else updateStatus.mutate(company); }, hidden: !canManage },
      ]} />;
  };
  const columns = createCompanyColumns(t, identity, rowActions);
  const listSummary = counts.data
    ? `${t("companies:summaryTotal", countOf(format, counts.data.all))} · ${t("companies:summaryActive", countOf(format, counts.data.active))}`
    : companies.data ? t("companies:summaryFallback", countOf(format, companies.data.totalCount))
      : counts.isError && companies.isError ? null : undefined;

  const create = canManage ? <Button type="button" variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] px-3 text-[var(--marca-tx)] max-md:px-2 max-md:text-xs" onClick={openCreate}>
    {!phone ? <Plus aria-hidden="true" className="size-3.5" /> : null}{t("companies:create")}
  </Button> : null;
  return <>
    <Page title={t("companies:title")} summary={listSummary} phoneBody="gray" phoneSubtitle={t("common:navigation.administration")}
      cover={{ leading: <Building2 className="size-5" />, phoneAction: create }} actions={phone ? undefined : create}>
      <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
        <FilterBar className="rounded-none border-0 md:p-4" sort={{ columns: companySortColumns(t), value: pagination.sort, onChange: pagination.setSort }} phoneTools="compact" screen={t("companies:title")}
          label={t("companies:filters.label")}
          searchLabel={t("companies:filters.search")}
          searchValue={pagination.search ?? ""}
          onSearchChange={pagination.setSearch}
          filters={[{
            key: "status", label: t("companies:filters.status"), menuLabel: t("companies:filters.status"),
            // Sin filtro el botón dice «Estado: todas» y el menú ofrece «Todas», como el tablero.
            value: status ?? "", active: status !== undefined,
            onChange: (value) => filters.setFilter("status", value === "all" ? undefined : value),
            options: statusValues.map((value) => ({ value: value ?? "all", label: value ? t(`companies:statusFilters.${value}`) : t("companies:filters.all") })),
          }]}
          clearLabel={t("common:actions.clear")}
          onClear={filters.clear}
        />
        {counts.isError ? <FormError message={apiErrorMessage(counts.error, t)} /> : null}
          <DataTable preferList={narrow}
            columns={columns}
            mobileRow={(company) => <CompactPhoneRow identity={identity(company)} summary={companySummary(company, true)} trailing={rowActions(company)} />}
            rows={companies.data?.items ?? []}
            rowKey={(company) => company.id}
            isLoading={companies.isPending}
            isFetching={companies.isFetching}
            error={companies.error ? apiErrorMessage(companies.error, t) : undefined}
            failure={companies.error} onRetry={() => { void companies.refetch(); void counts.refetch(); }}
            emptyTitle={status || pagination.search ? t("companies:empty.filtered") : t("companies:empty.all")}
            emptyAction={status || pagination.search ? <Button type="button" variant="outline" onClick={filters.clear}>{t("companies:empty.clear")}</Button> : undefined}
            sort={pagination.sort}
            onSortChange={pagination.setSort}
          />
          {paginationProps ? <Pagination {...paginationProps} /> : null}
        </Surface>
    </Page>
    {selection && can("companies.read") && rows.some((company) => company.id === selection.id) ?
      <QuickDetail selection={selection} onClose={close} title={t("companies:quickCompany")} fullRecord queryKey={companyQueryKey(selection.id)}
        load={(signal) => fetchCompany(selection.id, signal)} matches={(company) => company.id === selection.id} onMissing={() => companies.refetch()}>
        {(company) => companyDetails(company, t, organization)}
      </QuickDetail> : null}
    {dialog ? <CompanyDialog company={dialog.company} returnFocusTo={dialog.returnFocusTo} onClose={() => setDialog(null)} /> : null}
    {statusTarget ? <ConfirmDialog
      open
      onOpenChange={(open) => { if (!open) setStatusTarget(null); }}
      title={t("companies:confirm.deactivate", { name: statusTarget.name })}
      description={t("companies:confirm.deactivateDescription")}
      confirmLabel={t("companies:confirm.deactivateConfirm")}
      destructive
      returnFocusTo={statusTarget.trigger}
      pending={updateStatus.isPending} pendingLabel={t("companies:confirm.deactivating")}
      onConfirm={() => updateStatus.mutate(statusTarget.company)}
    /> : null}
  </>;
}
