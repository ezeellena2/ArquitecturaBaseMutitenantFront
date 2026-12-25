import { initials } from "@/shared/lib/initials";
import { Avatar } from "@/shared/ui/Avatar";
import type { TFunction } from "i18next";
import type { SortableColumn } from "@/shared/ui/tableSort";
import type { Column } from "@/shared/ui/DataTable";
import type { OrganizationUserResponse } from "@/shared/api/types";
import { Banner } from "@/shared/ui/Banner";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DialogDescription } from "@/shared/ui/dialog";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { DateText } from "@/shared/ui/format/DateText";
import type { ReactNode } from "react";
import { repeatedNames as repeatedVisibleNames } from "@/shared/lib/repeatedNames";
import { CompactIdentity, CompactPhoneRow, RowAvatar } from "@/shared/ui/app/ListRow";
import { defineStatusTones } from "@/shared/format/statusTones";
import { StatusBadge, StatusMark } from "@/shared/ui/format/StatusBadge";
import { EmailText, TextWithEmails } from "@/shared/ui/format/EmailText";
import { PhoneText } from "@/shared/ui/format/PhoneText";
import type { FormatState } from "@/shared/format/useFormat";
import { InvitationDeliveryBadge, type InvitationChannel } from "@/shared/ui/InvitationDelivery";

/// CC25 (E11): una invitación por teléfono no tiene correo; la persona se nombra por el número invitado, en E.164.
export function userContact(user: OrganizationUserResponse): ReactNode {
  return user.email ? <EmailText value={user.email} /> : user.phone ? <PhoneText value={user.phone} /> : null;
}

/// Lo mismo como texto, para los avisos y las confirmaciones («Se revocó la invitación de …»).
export function userContactText(user: OrganizationUserResponse, format: FormatState): string {
  return user.email ?? (user.phone && !format.isLoading ? format.formatPhone(user.phone) : "");
}

/// Por dónde salió la invitación de una persona: por correo o, la de un teléfono (CC25), por WhatsApp.
export function userInvitationChannel(user: OrganizationUserResponse): InvitationChannel {
  return !user.email && user.phone ? "whatsapp" : "email";
}

const isUserInvitation = (user: OrganizationUserResponse) => user.state === "Invited" || user.state === "Expired";

/// Tablero Usuarios (ESTADOS_USUARIO): activo en verde, la invitación pendiente en celeste, la vencida y la baja pedida
/// en ámbar, deshabilitado en gris. También los usa la ficha de Usuario.
export const userStateTones = defineStatusTones("OrganizationUserState", {
  Active: "success", PendingDeletion: "warning", Inactive: "neutral", Invited: "pending", Expired: "warning",
});

/// La primera empresa de la persona con «y N más» (tablero Usuarios), igual en la compu y en el teléfono.
function companiesText(user: OrganizationUserResponse, t: TFunction): string | null {
  const [first, ...others] = user.companies;
  if (!first) return null;
  return others.length > 0 ? t("users:columns.companyAndMore", { company: first.companyName, count: others.length }) : first.companyName;
}

export function personAvatar(user: OrganizationUserResponse) {
  if (!user.displayName) return <RowAvatar name="" invitation phone={!user.email && Boolean(user.phone)} />;
  return <Avatar initials={initials(user.displayName)} className="rounded-full bg-[var(--marca-t)] text-[var(--marca-tx)]" />;
}

type OpenDetail = (user: OrganizationUserResponse, trigger: HTMLElement) => void;

// LC06. Solo se agrega un contacto autorizado cuando dos nombres visibles coinciden.
export function repeatedNames(rows: readonly OrganizationUserResponse[]) {
  return repeatedVisibleNames(rows, (row) => row.displayName);
}

type NeedsContact = ReturnType<typeof repeatedNames>;

function identity(user: OrganizationUserResponse, t: TFunction, open: OpenDetail, needsContact: NeedsContact) {
  const active = user.state === "Active";
  return <CompactIdentity id={user.memberId} leading={personAvatar(user)}
    title={needsContact(user) && (user.email || user.phone)
      ? <>{user.displayName} <span className="font-normal text-[var(--t2)]">{"· "}{userContact(user)}</span></>
      : user.displayName || userContact(user) || <EmptyValue />}
    mark={active ? <StatusMark tones={userStateTones} value={user.state} /> : undefined}
    status={active ? <span className="sr-only">{t("users:states.Active")}</span> : null}
    onOpen={(trigger) => open(user, trigger)} />;
}

function summary(user: OrganizationUserResponse, t: TFunction, phone: boolean) {
  if (user.state === "Active") return phone ? null : companiesText(user, t) ?? t("users:filters.withoutCompany");
  if (user.state === "Invited" || user.state === "Expired") return <span className="font-medium text-[var(--t2)]">
    {t(user.state === "Invited" ? "users:columns.invited" : "users:columns.expired")}
  </span>;
  return <StatusBadge tones={userStateTones} value={user.state} />;
}

export function userPhoneRow(user: OrganizationUserResponse, t: TFunction, trailing: ReactNode, open: OpenDetail, needsContact: NeedsContact): ReactNode {
  return <CompactPhoneRow identity={identity(user, t, open, needsContact)} summary={summary(user, t, true)} trailing={trailing} />;
}

export function createUserColumns(t: TFunction, open: OpenDetail, needsContact: NeedsContact): Column<OrganizationUserResponse>[] {
  return [
    { id: "displayName", header: t("users:columns.person"), type: "custom", sortable: true, mobile: "primary",
      cell: (user) => identity(user, t, open, needsContact) },
    { id: "companies", header: t("users:columns.summary"), type: "custom", className: "w-[36%] text-right",
      cell: (user) => <div className="text-right text-[var(--t2)] wrap-anywhere">{summary(user, t, false)}</div> },
  ];
}

// El selector conserva los criterios del servidor aunque el dato se consulte en la ficha.
export function userSortColumns(t: TFunction): SortableColumn[] {
  return [
    { id: "displayName", header: t("users:columns.person"), type: "text", sortable: true },
    { id: "email", header: t("users:columns.email"), type: "text", sortable: true },
    { id: "state", header: t("users:columns.state"), type: "status", sortable: true },
    { id: "invitationDelivery", header: t("common:invitationDelivery.column"), type: "custom", sortable: true, sortAs: "status" },
    { id: "invitationExpiresAtUtc", header: t("users:columns.expires"), type: "date", sortable: true },
  ];
}

export function userDetails(user: OrganizationUserResponse, t: TFunction) {
  const roles = user.roles.filter((role) => role.scope === "Organization").map((role) => role.name);
  return [
    ...(user.email ? [{ key: "email", label: t("users:columns.email"), value: <EmailText value={user.email} /> }] : []),
    ...(user.phone ? [{ key: "phone", label: t("common:invitationDelivery.box.phone"), value: <PhoneText value={user.phone} /> }] : []),
    { key: "roles", label: t("users:card.role"), value: roles.join(", ") || t("users:detail.noRoles") },
    { key: "companies", label: t("users:detail.companyAccess"), value: user.companies.length ? <ul>{user.companies.map((company) =>
      <li key={company.companyId}>{company.companyName}{company.roles?.length ? " · " + company.roles.map((role) => role.name).join(", ") : null}</li>)}</ul> : t("users:filters.withoutCompany") },
    ...(isUserInvitation(user) ? [
      { key: "delivery", label: t("common:invitationDelivery.column"), value: <InvitationDeliveryBadge value={user.invitationDelivery} channel={userInvitationChannel(user)} /> },
      { key: "expires", label: t("users:columns.expires"), value: <DateText value={user.invitationExpiresAtUtc} kind="dateTime" /> },
    ] : [{ key: "since", label: t("users:columns.since"), value: <DateText value={user.createdAtUtc} /> }]),
  ];
}

/** Lo que lleva «¿Quitar a …?», desde la lista, la ficha o una propuesta: de quién se trata y, en un aviso, qué pierde. */
export function removalConfirmation(member: OrganizationUserResponse, { name, organizationName, phone, t }: {
  readonly name: string; readonly organizationName: string; readonly phone: boolean; readonly t: TFunction;
}) {
  return {
    banner: <DetailGrid phone={phone} items={[
      { key: "organization", label: t("common:assistantProposal.organization"), value: organizationName },
      { key: "person", label: t("users:columns.person"), value: <TextWithEmails value={name} /> },
    ]} />,
    notice: <Banner tone="warning"><DialogDescription asChild><span>
      <TextWithEmails value={removalDescription(member, organizationName, t)} />
    </span></DialogDescription></Banner>,
  };
}

function removalDescription(member: OrganizationUserResponse, organizationName: string, t: TFunction) {
  const managedDomain = member.hasManagedEmail && member.email ? member.email.slice(member.email.indexOf("@") + 1) : null;
  return member.state === "PendingDeletion"
    ? t("users:detail.confirm.removePendingDeletionDescription", { organization: organizationName })
    : managedDomain
      ? t("users:detail.confirm.removeManagedDescription", { organization: organizationName, domain: managedDomain })
      : t("users:detail.confirm.removeDescription", { organization: organizationName });
}
