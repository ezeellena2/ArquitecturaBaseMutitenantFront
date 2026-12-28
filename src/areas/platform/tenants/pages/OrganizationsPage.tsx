import type { PagedResultOfPlatformTenantResponse } from "@/shared/api/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { FileText, Info, Landmark, Plus, Power, RotateCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toastSuccess } from "@/shared/ui/sonner";
import { usePermissions } from "@/auth/usePermissions";
import { invalidateNotifications } from "@/layouts/notifications/api";
import { apiErrorMessage, toastActionError } from "@/shared/api/errorMessage";
import type { PlatformTenantResponse, TenantRegistrationSource, TenantStatus } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { maskEmail } from "@/shared/format/personalData";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { CheckIcon, CloseIcon } from "@/shared/ui/icons";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import { fetchTenant, tenantQueryKey, fetchTenantCounts, fetchTenants, retryTenantProvisioning, tenantCountsQueryKey, tenantsQueryKey, tenantsQueryRoot, type TenantAction, type TenantsQuery } from "../api/tenants";
import { createOrganizationColumns, organizationPath, organizationDetails, organizationException, organizationIdentity, organizationSort } from "../columns";
import { CreateOrganizationDialog } from "../components/CreateOrganizationDialog";
import { OrganizationStateDialog, type OrganizationStateConfirmation } from "../components/OrganizationStateDialog";

const filterKeys = ["status", "source"] as const;
const statuses: readonly (TenantStatus | undefined)[] = [undefined, "PendingApproval", "Active", "Suspended", "Provisioning", "Closed"];
const sources: readonly (TenantRegistrationSource | undefined)[] = [undefined, "SelfService", "Platform"];
interface OwnWrite { version: number; status: TenantStatus }
type Confirmation = OrganizationStateConfirmation<PlatformTenantResponse>;

export function OrganizationsPage() {
  const { t } = useTranslation(["platformTenants", "common"]);
  const format = useFormat();
  const { canPlatform } = usePermissions();
  const canRead = canPlatform("platform.tenants.read");
  const canManage = canPlatform("platform.tenants.manage");
  const client = useQueryClient();
  const navigate = useNavigate();
  const { filters, pagination, query, result: organizations, paginationProps } = usePagedQuery({
    filterKeys, defaultSort: "name", enabled: canRead,
    toQuery: (page, values): TenantsQuery => ({ ...page, status: statuses.find((value) => value === values.status), source: sources.find((value) => value === values.source) }),
    queryKey: tenantsQueryKey, queryFn: fetchTenants, meta: { silent: true, blocksView: true },
  });
  // El resumen cuenta todo lo de la lista: los conteos se piden una vez, sin la búsqueda ni los filtros, porque los filtros
  // no llevan cantidades (143).
  const globalCounts = useQuery({ queryKey: tenantCountsQueryKey({}), queryFn: () => fetchTenantCounts({}), enabled: canRead, meta: { silent: true } });
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  // Sólo coordinación de escrituras propias, nunca una copia del listado: los datos siguen en TanStack Query.
  const [ownWrites, setOwnWrites] = useState(() => new Map<string, OwnWrite>());
  const effective = (organization: PlatformTenantResponse): PlatformTenantResponse => {
    const written = ownWrites.get(organization.id);
    return written ? { ...organization, ...written } : organization;
  };
  // Un cambio de estado también resuelve la organización que esperaba aprobación en la campana.
  const invalidate = async () => { await Promise.all([client.invalidateQueries({ queryKey: tenantsQueryRoot }), invalidateNotifications(client)]); };
  function wrote(id: string, version: number, status: TenantStatus) {
    setOwnWrites((previous) => new Map(previous).set(id, { version, status }));
    client.setQueriesData<PagedResultOfPlatformTenantResponse>({ queryKey: [...tenantsQueryRoot, "paged"] }, (data) => data ? { ...data, items: data.items.map((item) => item.id === id ? { ...item, version, status } : item) } : data);
  }
  const retry = useIdempotentMutation((organization: PlatformTenantResponse, key) => retryTenantProvisioning(organization.id, { version: organization.version }, key), {
    sameOperation: (previous, next) => previous.id === next.id && previous.version === next.version,
  });
  const rows = (organizations.data?.items ?? []).map(effective);
  const duplicate = repeatedNames(rows, (row) => row.name);
  const label = (row: PlatformTenantResponse) => duplicate(row) && (row.slug || row.ownerName || row.ownerEmail)
    ? [row.name, row.slug || row.ownerName || row.ownerEmail].join(" · ") : row.name;
  const openConfirmation = (organization: PlatformTenantResponse, action: TenantAction, trigger: HTMLElement | null) => {
    setConfirmation({ organization: { ...organization, name: label(organization) }, action, trigger });
  };
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const origin = useListOrigin(organizations.isSuccess && !organizations.isPlaceholderData && !organizations.isFetching);
  const { selection, open, close } = useQuickDetail(JSON.stringify([canRead, canManage, query]), organizations.isFetching);
  const show = (row: PlatformTenantResponse, trigger: HTMLElement | null) => open(row.id, trigger, rows.indexOf(row));
  const identity = (row: PlatformTenantResponse) => organizationIdentity(row, show, label(row));
  // «Reintentar el alta» va directo a la red: mientras espera, el ⋮ de su fila muestra que trabaja (115).
  const rowActions = (organization: PlatformTenantResponse) => <RowActions label={t("platformTenants:rowActions", { name: label(organization) })} title={label(organization)}
    pending={retry.isPending && retry.variables?.id === organization.id} actions={[
    { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: Info, onSelect: (trigger) => show(organization, trigger) },
    { label: t("platformTenants:actions.view"), accessibleName: t("platformTenants:actions.view"), icon: FileText, onSelect: () => { void navigate(organizationPath(organization.id), { state: origin(organization.id) }); } },
    { label: t("platformTenants:actions.approve"), accessibleName: t("platformTenants:actions.approve"), icon: CheckIcon, hidden: !canManage || organization.status !== "PendingApproval", onSelect: (trigger) => openConfirmation(organization, "approve", trigger) },
    { label: t("platformTenants:actions.retry"), accessibleName: t("platformTenants:actions.retry"), icon: RotateCw, hidden: !canManage || organization.status !== "Provisioning", onSelect: () => retry.mutate(organization, { onSuccess: (response) => { wrote(organization.id, response.version, "Active"); toastSuccess(t("platformTenants:messages.retried", { name: organization.name })); void invalidate(); }, onError: (error) => toastActionError(error, t) }) },
    { label: t("platformTenants:actions.reactivate"), accessibleName: t("platformTenants:actions.reactivate"), icon: Power, hidden: !canManage || organization.status !== "Suspended", onSelect: (trigger) => openConfirmation(organization, "reactivate", trigger) },
    { label: t("platformTenants:actions.reject"), accessibleName: t("platformTenants:actions.reject"), icon: CloseIcon, destructive: true, hidden: !canManage || organization.status !== "PendingApproval", onSelect: (trigger) => openConfirmation(organization, "reject", trigger) },
    { label: t("platformTenants:actions.suspend"), accessibleName: t("platformTenants:actions.suspend"), icon: Power, destructive: true, hidden: !canManage || organization.status !== "Active", onSelect: (trigger) => openConfirmation(organization, "suspend", trigger) },
    { label: t("platformTenants:actions.close"), accessibleName: t("platformTenants:actions.close"), icon: Trash2, destructive: true, hidden: !canManage || organization.status !== "Suspended", onSelect: (trigger) => openConfirmation(organization, "close", trigger) },
  ]} />;
  const columns: Column<PlatformTenantResponse>[] = [...createOrganizationColumns(t, identity), { id: "actions", header: t("platformTenants:columns.actions"), type: "actions", cell: rowActions }];
  const pending = globalCounts.data?.statuses.find((item) => item.status === "PendingApproval")?.count ?? 0;
  const summary = globalCounts.data ? t("platformTenants:summary", { total: format.formatInteger(globalCounts.data.total), pending: format.formatInteger(pending), count: pending }) : globalCounts.isError ? null : undefined;
  const filtered = Boolean(query.status || query.source || pagination.search);
  const createButton = canManage ? <Button type="button" variant="outline" onClick={() => setCreateOpen(true)}
    className="min-h-11 shrink-0 bg-[var(--superficie)] px-3 text-[var(--marca-tx)] max-md:px-2 max-md:text-xs">
    {!phone ? <Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} /> : null}{t("platformTenants:create.title")}
  </Button> : null;
  return <>
    <Page title={t("platformTenants:title")} summary={summary} phoneSubtitle={t("platformTenants:platform")} phoneBody="gray"
      cover={{ leading: <Landmark className="size-5" />, phoneAction: createButton }} actions={phone ? undefined : createButton}>
      <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
        <FilterBar phoneTools="compact" className="rounded-none border-0 md:p-4" sort={{ columns: organizationSort(t), value: pagination.sort, onChange: pagination.setSort }} screen={t("platformTenants:title")} label={t("platformTenants:filters.label")} searchLabel={t("platformTenants:filters.search")} searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
          filters={[
            { key: "status", label: t("platformTenants:filters.status"), menuLabel: t("platformTenants:filters.statusMenu"), value: query.status ?? "", active: query.status !== undefined, onChange: (value) => filters.setFilter("status", value === "all" ? undefined : value), options: statuses.map((value) => ({ value: value ?? "all", label: t(`platformTenants:filters.statuses.${value ?? "all"}`) })) },
            { key: "source", label: t("platformTenants:filters.source"), menuLabel: t("platformTenants:filters.sourceMenu"), value: query.source ?? "", active: query.source !== undefined, onChange: (value) => filters.setFilter("source", value === "all" ? undefined : value), options: sources.map((value) => ({ value: value ?? "all", label: t(`platformTenants:filters.sources.${value ?? "all"}`) })) },
          ]} clearLabel={t("common:actions.clear")} onClear={filters.clear} />
        <DataTable columns={columns} preferList={narrow} rows={rows} rowKey={(row) => row.id}
          mobileRow={(row) => <CompactPhoneRow identity={identity(row)} summary={organizationException(row)} trailing={rowActions(row)} />}
            isLoading={organizations.isPending} isFetching={organizations.isFetching} error={organizations.error ? apiErrorMessage(organizations.error, t) : undefined}
            failure={organizations.error} onRetry={() => { void organizations.refetch(); void globalCounts.refetch(); }} emptyTitle={t(filtered ? "platformTenants:empty.filtered" : "platformTenants:empty.all")}
            emptyAction={filtered ? <Button variant="outline" onClick={filters.clear}>{t("platformTenants:empty.clear")}</Button> : undefined} sort={pagination.sort} onSortChange={pagination.setSort} />
          {paginationProps ? <Pagination {...paginationProps} /> : null}
      </Surface>
    </Page>
    {selection && canRead && !organizations.isPlaceholderData && rows.some((row) => row.id === selection.id)
      ? <QuickDetail selection={selection} onClose={close} title={t("platformTenants:quick.organization")}
        fullRecord queryKey={tenantQueryKey(selection.id)} load={(signal) => fetchTenant(selection.id, signal)}
        matches={(row) => row.id === selection.id} onMissing={() => organizations.refetch()}>
        {(row) => <DetailGrid layout="summary" items={organizationDetails(row, t)} />}
      </QuickDetail> : null}
    {createOpen && canManage ? <CreateOrganizationDialog onClose={() => setCreateOpen(false)} onCreated={invalidate} /> : null}
    {confirmation && canManage ? <OrganizationStateDialog confirmation={confirmation}
      onClose={(conflicted) => { if (conflicted) { setOwnWrites((previous) => { const next = new Map(previous); next.delete(confirmation.organization.id); return next; }); void invalidateNotifications(client); } setConfirmation((current) => current === confirmation ? null : current); }}
      onSuccess={(response, status) => { wrote(confirmation.organization.id, response.version, status); toastSuccess(t(`platformTenants:messages.${confirmation.action}`, { name: confirmation.organization.name, email: maskEmail(confirmation.organization.ownerEmail ?? "") })); void invalidate(); }} /> : null}
  </>;
}
