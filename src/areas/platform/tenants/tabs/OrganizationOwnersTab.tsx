import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { usePermissions } from "@/auth/usePermissions";
import type { PlatformTenantDetailResponse } from "@/shared/api/types";
import { usePagination } from "@/shared/hooks/usePagination";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import { CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { PagedTable } from "@/shared/ui/PagedTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { FilterBar } from "@/shared/ui/FilterBar";
import { EmailText } from "@/shared/ui/format/EmailText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { Surface } from "@/shared/ui/Surface";
import { sortRows } from "@/shared/ui/tableSort";
import { fetchTenant, tenantQueryKey } from "../api/tenants";
import { createOrganizationOwnerColumns, lastSignIn, organizationOwners, ownerBadge, ownerIdentity, type OwnerRow } from "../columns";

export function OrganizationOwnersTab({ organization, refreshing }: { organization: PlatformTenantDetailResponse; refreshing: boolean }) {
  const { t } = useTranslation(["platformTenants", "common"]);
  const pagination = usePagination({ prefix: "duenos." });
  const { sort, setSort } = pagination;
  const { canPlatform } = usePermissions();
  const read = canPlatform("platform.tenants.read");
  const client = useQueryClient();
  const { selection, open, close } = useQuickDetail(JSON.stringify([organization.id, read]), refreshing);
  const owners = organizationOwners(organization);
  const duplicate = repeatedNames(owners, (row) => row.name);
  const identity = (row: OwnerRow) => ownerIdentity(row, (owner, trigger) => open(owner.id, trigger, rows.indexOf(owner)), duplicate(row));
  // El selector conserva también correo y estado. La lista completa se ordena en el navegador.
  const columns = createOrganizationOwnerColumns(t, identity);
  const rows = sortRows(owners, columns, sort);
  const selected = rows.find((row) => row.id === selection?.id);
  return <Surface className="overflow-hidden" phoneFlush>
    {rows.length > 1 ? <FilterBar label={t("platformTenants:detail.owners")} phoneTools="inline"
      filters={[]} onClear={() => setSort("")} sort={{ columns, value: sort, onChange: setSort }} /> : null}
    <PagedTable page={pagination} columns={columns.filter((column) => column.id === "name" || column.id === "lastSignInAtUtc")}
      rows={rows} rowKey={(row) => row.id}
      mobileRow={(row) => <CompactPhoneRow identity={identity(row)} summary={row.state === "Active" ? lastSignIn(row, t) : null} />}
      sort={sort} onSortChange={setSort} emptyTitle={t("platformTenants:detail.ownersEmpty")} />
    {selection && read && selected ? <QuickDetail selection={selection} onClose={close} title={t("platformTenants:quick.owner")}
      queryKey={tenantQueryKey(organization.id)} load={async (signal) => {
        const current = await fetchTenant(organization.id, signal);
        if (current.id !== organization.id) return undefined;
        return organizationOwners(current).find((row) => row.id === selection.id);
      }} matches={(row) => row.id === selection.id && (row.id !== "pending-contact" || row.email === selected.email)}
      onMissing={() => client.invalidateQueries({ queryKey: tenantQueryKey(organization.id) })}>
      {(row) => <DetailGrid layout="summary" items={[
        { key: "organization", label: t("platformTenants:columns.organization"), value: organization.name },
        { key: "owner", label: t("platformTenants:columns.owner"), value: row.name || <EmptyValue /> },
        { key: "state", label: t("platformTenants:columns.status"), value: ownerBadge(row) },
        { key: "email", label: t("platformTenants:detail.email"), value: row.email ? <EmailText value={row.email} /> : <EmptyValue /> },
        { key: "at", label: t("platformTenants:detail.lastSignIn"), value: lastSignIn(row, t) },
      ]} />}
    </QuickDetail> : null}
  </Surface>;
}
