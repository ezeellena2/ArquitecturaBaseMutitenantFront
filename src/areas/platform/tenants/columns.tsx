import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { Clock3, Landmark, ShieldCheck } from "lucide-react";
import { Avatar } from "@/shared/ui/Avatar";
import { NumberText } from "@/shared/ui/format/NumberText";
import type { SortableColumn } from "@/shared/ui/tableSort";
import type { PlatformTenantDetailResponse, PlatformTenantHistoryResponse, PlatformTenantOwnerResponse, PlatformTenantResponse } from "@/shared/api/types";
import { tenantStatusTones, type StatusTones } from "@/shared/format/statusTones";
export { tenantStatusTones } from "@/shared/format/statusTones";
import type { Column } from "@/shared/ui/DataTable";
import { CompactIdentity } from "@/shared/ui/app/ListRow";
import { DateText } from "@/shared/ui/format/DateText";
import { EmailText } from "@/shared/ui/format/EmailText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { EnumText } from "@/shared/ui/format/EnumText";
import { StatusBadge, StatusMark } from "@/shared/ui/format/StatusBadge";

export const organizationPath = (id: string) => `/plataforma/organizaciones/${encodeURIComponent(id)}`;

type OwnerState = "Active" | "Suspended" | "PendingDeletion" | "Deleted" | "Inactive" | "Removed" | "Invited";
const ownerStatusTones: StatusTones<OwnerState> = { enum: "PlatformOwnerState", tones: { Active: "success", Suspended: "warning", PendingDeletion: "warning", Deleted: "neutral", Inactive: "neutral", Removed: "neutral", Invited: "pending" } };
export interface OwnerRow { id: string; name?: string | null; email?: string | null; lastSignInAtUtc?: string | null; state: OwnerState }
function ownerState(owner: PlatformTenantOwnerResponse): OwnerState {
  if (owner.identityStatus !== "Active") return owner.identityStatus;
  return owner.membershipStatus;
}
// El contacto pendiente no es una identidad ni una membresía: sólo la fila que dibuja v111 cuando todavía no hay Dueño.
export function organizationOwners(organization: PlatformTenantDetailResponse): OwnerRow[] {
  return organization.owners.length > 0
    ? organization.owners.map((owner) => ({ id: owner.id, name: owner.displayName, email: owner.email, lastSignInAtUtc: owner.lastSignInAtUtc, state: ownerState(owner) }))
    : organization.ownerEmail ? [{ id: "pending-contact", name: null, email: organization.ownerEmail, lastSignInAtUtc: null, state: "Invited" }] : [];
}
type Open<T> = (row: T, trigger: HTMLElement) => void;
const iconClass = "rounded-full bg-[var(--marca-t)] text-[var(--marca-tx)]";

export const lastSignIn = (row: OwnerRow, t: TFunction) => row.lastSignInAtUtc
  ? <DateText value={row.lastSignInAtUtc} kind="dateTime" /> : t("platformTenants:detail.never");

export const ownerBadge = (row: OwnerRow) => <StatusBadge tones={ownerStatusTones} value={row.state} />;

export function ownerIdentity(row: OwnerRow, open: Open<OwnerRow>, duplicate: boolean) {
  const email = row.email ? <EmailText value={row.email} /> : null;
  return <CompactIdentity id={row.id}
    leading={<Avatar initials="" className={iconClass} icon={<ShieldCheck className="size-4" />} />}
    title={row.name ? <>{row.name}{duplicate && email ? <>{" · "}{email}</> : null}</> : email ?? <EmptyValue />}
    mark={row.state === "Active" ? <StatusMark tones={ownerStatusTones} value={row.state} /> : undefined}
    status={row.state === "Active" ? <span className="sr-only"><EnumText enum="PlatformOwnerState" value={row.state} /></span> : ownerBadge(row)}
    onOpen={(trigger) => open(row, trigger)} />;
}

export function createOrganizationOwnerColumns(t: TFunction, identity: (row: OwnerRow) => ReactNode): Column<OwnerRow>[] {
  return [
    { id: "name", sortable: true, header: t("platformTenants:columns.owner"), type: "custom", mobile: "primary", sortValue: (row) => row.name, cell: identity },
    { id: "lastSignInAtUtc", sortable: true, sortAs: "date", sortValue: (row) => row.lastSignInAtUtc, header: t("platformTenants:detail.lastSignIn"), type: "custom", cell: (row) => lastSignIn(row, t) },
    { id: "email", sortable: true, header: t("platformTenants:detail.email"), type: "text", value: (row) => row.email },
    { id: "state", sortable: true, header: t("platformTenants:columns.status"), type: "status", tones: ownerStatusTones, value: (row) => row.state },
  ];
}

export function historyIdentity(row: PlatformTenantHistoryResponse, open: Open<PlatformTenantHistoryResponse>) {
  return <CompactIdentity id={row.id} leading={<Avatar initials="" className={iconClass} icon={<Clock3 className="size-4" />} />}
    title={row.action} onOpen={(trigger) => open(row, trigger)} />;
}

export function createOrganizationHistoryColumns(t: TFunction, open: Open<PlatformTenantHistoryResponse>): Column<PlatformTenantHistoryResponse>[] {
  return [
    { id: "action", header: t("platformTenants:detail.historyColumns.what"), type: "custom", mobile: "primary", cell: (row) => historyIdentity(row, open) },
    { id: "occurredAtUtc", header: t("platformTenants:detail.historyColumns.when"), type: "dateTime", value: (row) => row.occurredAtUtc },
  ];
}

function ownerOf(row: PlatformTenantResponse): ReactNode {
  return row.ownerName || (row.ownerEmail ? <EmailText value={row.ownerEmail} /> : <EmptyValue />);
}

export function organizationIdentity(row: PlatformTenantResponse, open: Open<PlatformTenantResponse>, name: string) {
  return <CompactIdentity id={row.id} leading={<Avatar initials="" className={iconClass} icon={<Landmark className="size-4" />} />}
    title={name} mark={row.status === "Active" ? <StatusMark tones={tenantStatusTones} value={row.status} /> : undefined}
    status={row.status === "Active" ? <span className="sr-only"><EnumText enum="TenantStatus" value={row.status} /></span> : null}
    onOpen={(trigger) => open(row, trigger)} />;
}

export const organizationException = (row: PlatformTenantResponse) =>
  row.status !== "Active" ? <StatusBadge tones={tenantStatusTones} value={row.status} /> : null;

export function createOrganizationColumns(t: TFunction, identity: (row: PlatformTenantResponse) => ReactNode): Column<PlatformTenantResponse>[] {
  return [
    { id: "name", header: t("platformTenants:columns.organization"), type: "custom", mobile: "primary", sortable: true, cell: identity },
    { id: "ownerName", sortable: true, header: t("platformTenants:columns.owner"), type: "custom", cell: ownerOf },
    { id: "status", sortable: true, header: t("platformTenants:columns.status"), type: "custom", sortAs: "status", cell: organizationException },
  ];
}

export function organizationSort(t: TFunction): SortableColumn[] {
  return [
    { id: "name", header: t("platformTenants:columns.organization"), type: "text", sortable: true },
    { id: "createdAtUtc", header: t("platformTenants:columns.created"), type: "date", sortable: true },
    { id: "ownerName", header: t("platformTenants:columns.owner"), type: "text", sortable: true },
    { id: "companyCount", header: t("platformTenants:columns.companies"), type: "integer", sortable: true },
    { id: "memberCount", header: t("platformTenants:columns.members"), type: "integer", sortable: true },
    { id: "status", header: t("platformTenants:columns.status"), type: "status", sortable: true },
  ];
}

export function organizationDetails(row: PlatformTenantDetailResponse, t: TFunction) {
  return [
    { key: "name", label: t("platformTenants:columns.organization"), value: row.name },
    { key: "status", label: t("platformTenants:columns.status"), value: <StatusBadge tones={tenantStatusTones} value={row.status} /> },
    { key: "owner", label: t("platformTenants:columns.owner"), value: ownerOf(row) },
    { key: "created", label: t("platformTenants:columns.created"), value: <DateText value={row.createdAtUtc} kind="date" /> },
    { key: "companies", label: t("platformTenants:columns.companies"), value: <NumberText value={row.companyCount} /> },
    { key: "members", label: t("platformTenants:columns.members"), value: <NumberText value={row.memberCount} /> },
    { key: "source", label: t("platformTenants:columns.source"), value: <EnumText enum="TenantRegistrationSource" value={row.source} /> },
    ...(row.slug ? [{ key: "slug", label: t("platformTenants:quick.slug"), value: row.slug }] : []),
  ];
}
