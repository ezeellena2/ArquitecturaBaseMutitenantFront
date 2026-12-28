import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toastSuccess } from "@/shared/ui/sonner";
import { usePermissions } from "@/auth/usePermissions";
import { apiErrorMessage, isStateConflict, toastActionError } from "@/shared/api/errorMessage";
import type { OrganizationDomainResponse, OrganizationDomainPageResponse, PlatformTenantDetailResponse } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useResourceAction } from "@/shared/hooks/useResourceAction";
import { tenantDomainStatusTones } from "@/shared/format/statusTones";
import { ReasonDialog } from "@/shared/platform/ReasonDialog";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { CircleCheckIcon, TrashIcon } from "@/shared/ui/icons";
import { RowActions } from "@/shared/ui/RowActions";
import { Pagination, type PaginationProps } from "@/shared/ui/Pagination";
import { Surface } from "@/shared/ui/Surface";
import { ListRow } from "@/shared/ui/app/ListRow";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { removeTenantDomain, tenantDomainsQueryKey, tenantsQueryRoot, verifyTenantDomain } from "../api/tenants";

export type OwnDomainWrite = Pick<OrganizationDomainResponse, "version" | "status">;
interface Confirmation { domain: OrganizationDomainResponse; trigger: HTMLElement | null }
interface VerifyOperation { id: string; domain: string; version: number; reason: string }
const conflicts = ["Settings.TenantDomain.AlreadyVerified", "Settings.TenantDomain.NotFound"] as const;

/**
 * «Dominio verificado» de una organización: verificar o quitar cada dominio, con motivo. Lo escrito en esta pantalla manda sobre
 * una relectura que llega tarde (`writes`), así la próxima acción usa la versión que vale.
 */
export function OrganizationDomainTab({ organization, query, paginationProps, sort, onSortChange, writes, onWrite, onConflict }: {
  organization: PlatformTenantDetailResponse; query: UseQueryResult<OrganizationDomainPageResponse>; paginationProps?: PaginationProps; writes: ReadonlyMap<string, OwnDomainWrite>;
  sort?: string; onSortChange?: (sort: string) => void;
  onWrite: (domain: string, write: OwnDomainWrite) => void; onConflict: (domain: string) => void;
}) {
  const { t } = useTranslation(["platformTenants", "common"]); const { canPlatform } = usePermissions(); const client = useQueryClient();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const editable = canPlatform("platform.tenants.manage") && organization.status !== "Closed";
  const rows = (query.data?.items ?? []).map((row) => ({ ...row, ...writes.get(row.domain) })).filter((row) => row.status !== "Removed");
  const rowActions = (domain: OrganizationDomainResponse) => <DomainActions key={domain.domain} organizationId={organization.id} domain={domain} editable={editable}
    onWrite={onWrite} onConflict={onConflict} onRemove={setConfirmation} />;
  const columns: Column<OrganizationDomainResponse>[] = [
    // El servidor pagina y ordena por el dominio, el único orden de su listado (264).
    { id: "domain", sortable: true, header: t("platformTenants:domains.domain"), type: "text", mobile: "primary", value: (row) => row.domain },
    { id: "status", header: t("platformTenants:columns.status"), type: "status", mobile: "status", tones: tenantDomainStatusTones, value: (row) => row.status },
    { id: "txtRecordValue", header: t("platformTenants:domains.txt"), type: "text", value: (row) => row.status === "Pending" ? row.txtRecordValue : null },
    { id: "actions", header: t("platformTenants:columns.actions"), type: "actions", cell: rowActions },
  ];
  return <>
    <Surface className="overflow-hidden" phoneFlush>
      {narrow && onSortChange && rows.length > 0 ? <FilterBar label={t("platformTenants:domains.title")} filters={[]} phoneTools="none" onClear={() => onSortChange("domain")}
        className="rounded-none border-0 md:p-4" sort={{ columns, value: sort, onChange: onSortChange }} /> : null}
      <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(row) => row.id} isLoading={query.isPending} isFetching={query.isFetching} sort={sort} onSortChange={onSortChange}
      mobileRow={(row) => <ListRow key={row.id} title={row.domain} meta={<StatusBadge tones={tenantDomainStatusTones} value={row.status} />} lines={row.status === "Pending" ? [<span key="txt" className="wrap-anywhere">{t("platformTenants:domains.txt")} <code>{row.txtRecordValue || <EmptyValue />}</code></span>] : []} trailing={rowActions(row)} />}
      error={query.error ? apiErrorMessage(query.error, t) : undefined} failure={query.error} onRetry={() => { void query.refetch(); }} emptyTitle={t("platformTenants:domains.empty")} />{paginationProps ? <Pagination {...paginationProps} /> : null}</Surface>
    {confirmation ? <DomainReasonDialog organization={organization} confirmation={confirmation} onClose={(stale) => {
      if (stale) onConflict(confirmation.domain.domain); setConfirmation((current) => current === confirmation ? null : current);
    }} onSuccess={() => {
      onWrite(confirmation.domain.domain, { version: confirmation.domain.version, status: "Removed" });
      client.setQueriesData<OrganizationDomainPageResponse>({ queryKey: tenantDomainsQueryKey(organization.id) }, (data) => data ? { ...data, items: data.items.filter((row) => row.domain !== confirmation.domain.domain) } : data);
      toastSuccess(t("platformTenants:domains.removed", { domain: confirmation.domain.domain })); void client.invalidateQueries({ queryKey: tenantsQueryRoot });
    }} /> : null}
  </>;
}

// Cada dominio conserva su clave y observer al releer las filas o verificar otro dominio.
function DomainActions({ organizationId, domain, editable, onWrite, onConflict, onRemove }: {
  organizationId: string; domain: OrganizationDomainResponse; editable: boolean;
  onWrite: (domain: string, write: OwnDomainWrite) => void; onConflict: (domain: string) => void; onRemove: (confirmation: Confirmation) => void;
}) {
  const { t } = useTranslation("platformTenants"); const client = useQueryClient();
  const action = useResourceAction<VerifyOperation>({
    onError: (error) => {
    toastActionError(error, t); if (isStateConflict(error, conflicts)) { onConflict(domain.domain); void client.invalidateQueries({ queryKey: tenantsQueryRoot }); }
    },
  });
  const verify = useIdempotentMutation(action.guarded((operation, key: string) => verifyTenantDomain(operation.id, operation.domain, { version: operation.version, reason: operation.reason }, key),
    (response, operation) => {
      // MutationCache puede ejecutar un retry después de que otro envío retiró su observer.
      onWrite(operation.domain, { version: response.version, status: "Verified" });
      client.setQueriesData<OrganizationDomainPageResponse>({ queryKey: tenantDomainsQueryKey(operation.id) }, (data) => data ? { ...data, items: data.items.map((item) => item.domain === operation.domain ? { ...item, version: response.version, status: "Verified", txtRecordName: null, txtRecordValue: null } : item) } : data);
      toastSuccess(t("domains.verified", { domain: operation.domain })); void client.invalidateQueries({ queryKey: tenantsQueryRoot });
    }), {
    meta: action.meta,
    sameOperation: (previous, next) => previous.id === next.id && previous.domain === next.domain && previous.version === next.version && previous.reason === next.reason,
  });
  const verifyDomain = () => verify.mutate({ id: organizationId, domain: domain.domain, version: domain.version, reason: t("domains.verifyReason") });
  const verifying = action.isPending;
  return <RowActions label={t("rowActions", { name: domain.domain })} title={domain.domain} actions={[
    { label: t("domains.verify"), accessibleName: t("domains.verify"), icon: CircleCheckIcon, hidden: !editable || domain.status !== "Pending" || verifying, onSelect: verifyDomain },
    { label: t("domains.remove"), accessibleName: t("domains.remove"), icon: TrashIcon, destructive: true, hidden: !editable || verifying, onSelect: (trigger) => onRemove({ domain, trigger }) },
  ]} />;
}

function DomainReasonDialog({ organization, confirmation, onClose, onSuccess }: {
  organization: PlatformTenantDetailResponse; confirmation: Confirmation; onClose: (conflicted: boolean) => void; onSuccess: () => void;
}) {
  const { t } = useTranslation("platformTenants");
  const active = useMountedRef();
  return <ReasonDialog title={t("domains.confirm.title", { domain: confirmation.domain.domain })} description={t("domains.confirm.description", { name: organization.name })}
    confirmLabel={t("domains.remove")} pendingLabel={t("domains.confirm.pending")} destructive returnFocusTo={confirmation.trigger} queryRoot={tenantsQueryRoot}
    stateConflictCodes={conflicts} onClose={onClose} mutationFn={async (values) => {
      if (!active.current) throw new DOMException("", "AbortError");
      try { const response = await removeTenantDomain(organization.id, confirmation.domain.domain, { version: confirmation.domain.version, reason: values.reason }); if (!active.current) throw new DOMException("", "AbortError"); return response; }
      catch (error) { if (!active.current) throw new DOMException("", "AbortError"); throw error; }
    }} onSuccess={onSuccess} />;
}
