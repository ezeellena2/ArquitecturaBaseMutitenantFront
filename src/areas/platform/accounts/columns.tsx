import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import type { SortableColumn } from "@/shared/ui/tableSort";
import { NumberText } from "@/shared/ui/format/NumberText";
import type { PlatformAccountResponse, PlatformAccountDetailResponse } from "@/shared/api/types";
import { defineStatusTones } from "@/shared/format/statusTones";
import { Avatar } from "@/shared/ui/Avatar";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { EmailText, TextWithEmails } from "@/shared/ui/format/EmailText";
import type { Column } from "@/shared/ui/DataTable";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { StatusBadge, StatusMark } from "@/shared/ui/format/StatusBadge";
import { InvitationDeliveryBadge } from "@/shared/ui/InvitationDelivery";

export const accountStateTones = defineStatusTones("PlatformAccountState", { Active: "success", Suspended: "warning", NeedsRecovery: "danger", PendingDeletion: "warning", Deleted: "neutral", Invited: "pending", InvitationExpired: "warning" });
export const accountPath = (id: string) => `/plataforma/cuentas/${encodeURIComponent(id)}`;
export const accountName = (account: Pick<PlatformAccountResponse, "displayName" | "maskedPrimaryPhone" | "primaryEmail">) => account.displayName || account.maskedPrimaryPhone || account.primaryEmail || "";
export const accountLabel = (account: Pick<PlatformAccountResponse, "displayName" | "maskedPrimaryPhone" | "primaryEmail">, t: TFunction) => accountName(account) || t("format:emptyLabel");
export const isOperatorInvitation = (account: Pick<PlatformAccountResponse, "state">) => account.state === "Invited" || account.state === "InvitationExpired";
function profiles(account: PlatformAccountResponse, t: TFunction): ReactNode {
  if (account.state === "Deleted") return <EmptyValue />;
  if (account.kind === "Operator") return t("platformAccounts:profiles.operator");
  if (!account.hasPersonalSpace) return account.organizationCount > 0 ? t("platformAccounts:profiles.organizations", { count: account.organizationCount }) : <EmptyValue />;
  return account.organizationCount > 0 ? t("platformAccounts:profiles.personalOrganizations", { count: account.organizationCount }) : t("platformAccounts:profiles.personal");
}
type Account = PlatformAccountResponse;

export function primaryContact(account: Account | PlatformAccountDetailResponse) {
  return account.maskedPrimaryPhone || account.primaryEmail || "";
}

export function accountRowLabel(account: Account | PlatformAccountDetailResponse, t: TFunction, repeated: boolean) {
  const contact = primaryContact(account);
  return repeated && account.displayName && contact ? account.displayName + " · " + contact : accountLabel(account, t);
}

interface Presentation {
  current?: string;
  operators: boolean;
  repeated: (account: Account) => boolean;
  open: (account: Account, trigger: HTMLElement | null) => void;
}

function identity(account: Account, view: Presentation, t: TFunction) {
  const name = accountName(account);
  const active = account.state === "Active";
  return <CompactIdentity id={account.id}
    leading={<Avatar size="row" muted={!account.displayName} initials={account.displayName || isOperatorInvitation(account) ? name.trim().charAt(0).toUpperCase() : "—"} />}
    title={name ? <TextWithEmails value={accountRowLabel(account, t, view.repeated(account))} /> : <EmptyValue />}
    mark={active ? <StatusMark tones={accountStateTones} value={account.state} /> : undefined}
    status={active ? <span className="sr-only">{t("platformAccounts:filters.active")}</span>
      : isOperatorInvitation(account) && account.invitationDelivery ? <span className="sr-only"><StatusBadge tones={accountStateTones} value={account.state} /></span> : undefined}
    onOpen={(trigger) => view.open(account, trigger)} />;
}

function summary(account: Account, view: Presentation, t: TFunction, phone: boolean) {
  if (isOperatorInvitation(account) && account.invitationDelivery)
    return <InvitationDeliveryBadge value={account.invitationDelivery} channel="email" info={false} />;
  if (account.state !== "Active") return <StatusBadge tones={accountStateTones} value={account.state} />;
  if (account.id === view.current) return t("platformAccounts:self");
  if (view.operators) return phone ? null : <DateText value={account.lastSignInAtUtc} kind="dateTime" />;
  return phone && account.kind === "Person" ? t("platformAccounts:person") : profiles(account, t);
}

export function accountPhoneRow(account: Account, t: TFunction, trailing: ReactNode, view: Presentation) {
  return <CompactPhoneRow identity={identity(account, view, t)} summary={summary(account, view, t, true)} trailing={trailing} />;
}

export function createAccountColumns(t: TFunction, view: Presentation): Column<Account>[] {
  return [
    { id: "name", header: t("platformAccounts:columns.account"), type: "custom", mobile: "primary", sortable: true,
      cell: (account) => identity(account, view, t) },
    { id: "summary", header: t(view?.operators ? "platformAccounts:columns.activity" : "platformAccounts:columns.summary"),
      type: "custom", className: "w-[36%] text-right", cell: (account) =>
        <div className="text-right text-[var(--t2)] wrap-anywhere">{summary(account, view, t, false)}</div> },
  ];
}

export function accountSortColumns(t: TFunction): SortableColumn[] {
  return [
    { id: "name", header: t("platformAccounts:columns.account"), type: "text", sortable: true },
    { id: "contact", header: t("platformAccounts:columns.contact"), type: "text", sortable: true },
    { id: "lastSignInAtUtc", header: t("platformAccounts:columns.lastSignIn"), type: "date", sortable: true },
    { id: "state", header: t("platformAccounts:columns.state"), type: "status", sortable: true },
    { id: "invitationDelivery", header: t("common:invitationDelivery.column"), type: "status", sortable: true },
  ];
}

export function accountSummary(account: PlatformAccountDetailResponse, t: TFunction) {
  const contact = primaryContact(account);
  const memberships = account.organizations.filter((membership) => membership.status === "Active" && membership.tenantStatus !== "Closed");
  const invitation = isOperatorInvitation(account);
  return <>
    <div className="pb-3">
      <p className="font-semibold wrap-anywhere"><TextWithEmails value={accountLabel(account, t)} /></p>
      <StatusBadge tones={accountStateTones} value={account.state} />
    </div>
    <DetailGrid layout="summary" items={[
      ...(contact && account.displayName ? [{ key: "contact", label: t("platformAccounts:columns.contact"), value: <EmailText value={contact} /> }] : []),
      { key: "profiles", label: t("platformAccounts:columns.profiles"), value: profiles({ ...account, organizationCount: memberships.length }, t) },
      ...(invitation ? [
        { key: "delivery", label: t("common:invitationDelivery.column"), value: <InvitationDeliveryBadge value={account.invitationDelivery} channel="email" /> },
        { key: "expires", label: t("platformAccounts:columns.expires"), value: <DateText value={account.invitationExpiresAtUtc} kind="dateTime" /> },
      ] : []),
      { key: "signIn", label: t("platformAccounts:columns.lastSignIn"), value: account.lastSignInAtUtc ? <DateText value={account.lastSignInAtUtc} kind="dateTime" /> : t("platformAccounts:columns.never") },
      ...(account.deletion?.scheduledForUtc ? [{ key: "deletion", label: t("platformAccounts:detail.deletesOn"), value: <DateText value={account.deletion.scheduledForUtc} kind="date" /> }] : []),
      ...(account.kind === "Operator" && !invitation ? [{ key: "permissions", label: t("platformAccounts:detail.permissions"), value: <NumberText value={account.operatorPermissions?.length} /> }] : []),
    ]} />
  </>;
}
