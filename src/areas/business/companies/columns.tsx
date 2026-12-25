import type { TFunction } from "i18next";
import { Building2 } from "lucide-react";
import { Avatar } from "@/shared/ui/Avatar";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { EnumText } from "@/shared/ui/format/EnumText";
import { EmailText, TextWithEmails } from "@/shared/ui/format/EmailText";
import type { CompanyResponse, RoleResponse } from "@/shared/api/types";
import type { Column } from "@/shared/ui/DataTable";
import type { SortableColumn } from "@/shared/ui/tableSort";
import { TaxIdText } from "@/shared/ui/format/TaxIdText";
import { TimeZoneText } from "@/shared/ui/format/TimeZoneText";
import type { ReactNode } from "react";
import { CompactIdentity, RowAvatar } from "@/shared/ui/app/ListRow";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { NumberText } from "@/shared/ui/format/NumberText";
import { defineStatusTones, type StatusTones } from "@/shared/format/statusTones";
import type { CompanyMemberState } from "@/shared/api/types";
import { DateText } from "@/shared/ui/format/DateText";
import { StatusBadge, StatusMark } from "@/shared/ui/format/StatusBadge";
import { isPast } from "@/shared/time/serverClock";
import { InvitationDeliveryBadge, type InvitationChannel } from "@/shared/ui/InvitationDelivery";

/// Tableros Empresas y Empresa: la empresa activa en verde y la inactiva en gris. También los usa la banda de la ficha.
export const companyStatusTones = defineStatusTones("CompanyStatus", { Active: "success", Inactive: "neutral" });

/// Lo que dice el estado de un miembro: el del contrato o «Invitación vencida», que no es un estado del back (decisión 98).
export type CompanyMemberDisplayState = CompanyMemberState | "Expired";

const contractMemberStateTones = defineStatusTones("CompanyMemberState", {
  Active: "success", PendingDeletion: "warning", Inactive: "neutral", Invited: "pending", Expired: "warning",
});

/// Tablero Empresa (miembros, v108): activo en verde, la baja pedida en ámbar e inactivo en gris; la invitación pendiente,
/// en celeste, y la vencida, en ámbar, como en Usuarios. La palabra sale de `enums.CompanyMemberState`.
export const companyMemberStateTones: StatusTones<CompanyMemberDisplayState> = {
  enum: contractMemberStateTones.enum, tones: { ...contractMemberStateTones.tones, Expired: "warning" },
};

export function companyIdentity(company: CompanyResponse, phone: boolean, onOpen: (trigger: HTMLButtonElement) => void, tax?: string) {
  const title = tax ? <>{company.name}<span className={phone ? "text-xs font-normal text-[var(--t2)]" : "sr-only"}>{` · ${tax}`}</span></> : company.name;
  return <CompactIdentity id={company.id} title={title}
    leading={<Avatar initials="" icon={<Building2 aria-hidden="true" className="size-4" />} />} onOpen={onOpen}
    mark={company.status === "Active" ? <StatusMark tones={companyStatusTones} value={company.status} /> : undefined}
    status={company.status === "Active" ? <EnumText enum="CompanyStatus" value={company.status} className="sr-only" /> :
      phone ? null : <StatusBadge tones={companyStatusTones} value={company.status} />} />;
}

export function companySummary(company: CompanyResponse, phone: boolean) {
  if (phone && company.status !== "Active") return <StatusBadge tones={companyStatusTones} value={company.status} />;
  return phone ? null : <TaxIdText value={company.taxId} />;
}

export function companyDetails(company: CompanyResponse, t: TFunction, organization?: string) {
  return <>
    <div className="flex flex-wrap items-center gap-2 pb-3">
      <p className="font-semibold wrap-anywhere">{company.name}</p>
      <StatusBadge tones={companyStatusTones} value={company.status} />
    </div>
    <DetailGrid layout="summary" items={[
      ...(organization ? [{ key: "organization", label: t("companies:organization"), value: organization }] : []),
      { key: "tax", label: t("companies:columns.taxId"), value: <TaxIdText value={company.taxId} withType /> },
      { key: "timeZone", label: t("companies:columns.timeZone"), value: <TimeZoneText value={company.timeZoneId} /> },
      { key: "members", label: t("companies:columns.members"), value: <NumberText value={company.memberCount} /> },
    ]} />
  </>;
}

type CompanyMember = import("@/shared/api/types").CompanyMemberResponse;

/// Una invitación pendiente de la empresa: la persona está invitada y su membresía sigue activa.
export function isCompanyInvitation(member: CompanyMember): boolean {
  return member.state === "Invited" && member.membershipStatus !== "Inactive";
}

// El estado de un miembro, igual en la compu y en el teléfono: quitado de la empresa es «Inactivo»; una invitación cuya
// fecha ya pasó, «Invitación vencida» (el back la deja en «Invitado», B8); si no, el de la persona.
function memberState(member: CompanyMember): CompanyMemberDisplayState {
  if (member.membershipStatus === "Inactive") return "Inactive";
  return isCompanyInvitation(member) && member.invitationExpiresAtUtc && isPast(member.invitationExpiresAtUtc) ? "Expired" : member.state;
}

/// Por dónde salió la invitación de un miembro: por correo o, la de un teléfono (sin correo), por WhatsApp.
export function memberInvitationChannel(member: CompanyMember): InvitationChannel {
  return member.email ? "email" : "whatsapp";
}

/// Cómo salió la invitación pendiente de un miembro (Empresa-Base2, 0066 §4), con su porqué en la (i); sin invitación, la raya.
function invitationDelivery(member: CompanyMember): ReactNode {
  return <InvitationDeliveryBadge value={isCompanyInvitation(member) ? member.invitationDelivery : null} channel={memberInvitationChannel(member)} />;
}

/// Hasta cuándo vale una invitación, en su columna «Vence» (un dato por celda) y en su dato de la tarjeta del teléfono.
function invitationExpiresAt(member: CompanyMember): string | null {
  return isCompanyInvitation(member) ? member.invitationExpiresAtUtc ?? null : null;
}

export function memberName(member: CompanyMember, t: TFunction) {
  return member.displayName || member.email || t("format:emptyLabel");
}

export function memberIdentity(member: CompanyMember, name: string, phone: boolean, onOpen: (trigger: HTMLElement) => void) {
  const state = memberState(member);
  return <CompactIdentity id={member.memberId} title={<TextWithEmails value={name} />} leading={<RowAvatar name={name} />} onOpen={onOpen}
    mark={state === "Active" ? <StatusMark tones={companyMemberStateTones} value={state} /> : undefined}
    status={state === "Active" ? <EnumText enum="CompanyMemberState" value={state} className="sr-only" /> :
      phone ? null : <StatusBadge tones={companyMemberStateTones} value={state} />} />;
}

export function memberSummary(member: CompanyMember, phone: boolean) {
  const state = memberState(member);
  const uncertain = isCompanyInvitation(member) && member.invitationDelivery === "Uncertain";
  const warning = uncertain ? <InvitationDeliveryBadge value={member.invitationDelivery} channel={memberInvitationChannel(member)} info={false} /> : null;
  if (phone && uncertain) return <><EnumText enum="CompanyMemberState" value={state} className="sr-only" />{warning}</>;
  if (phone) return state === "Active" ? null : <StatusBadge tones={companyMemberStateTones} value={state} />;
  const roles = member.roles.map((role) => role.name).join(", ");
  return warning ? <span className="inline-flex flex-wrap items-center gap-2">{roles}{warning}</span> : roles || <EmptyValue />;
}

export function memberDetails(member: CompanyMember, company: CompanyResponse, t: TFunction) {
  const expires = invitationExpiresAt(member);
  return <>
    <div className="flex flex-wrap items-center gap-2 pb-3">
      <p className="font-semibold wrap-anywhere"><TextWithEmails value={memberName(member, t)} /></p>
      <StatusBadge tones={companyMemberStateTones} value={memberState(member)} />
    </div>
    <DetailGrid layout="summary" items={[
      { key: "company", label: t("companies:columns.name"), value: company.name },
      ...(member.email && member.email !== memberName(member, t) ? [{ key: "email", label: t("companies:memberColumns.email"), value: <EmailText value={member.email} /> }] : []),
      { key: "roles", label: t("companies:memberColumns.roles"), value: member.roles.map((role) => role.name).join(", ") || <EmptyValue /> },
      ...(isCompanyInvitation(member) ? [{ key: "delivery", label: t("common:invitationDelivery.column"), value: invitationDelivery(member) }] : []),
      ...(expires ? [{ key: "expires", label: t("companies:memberColumns.expires"), value: <DateText value={expires} kind="dateTime" /> }] : []),
    ]} />
  </>;
}

export function createCompanyColumns(t: TFunction, identity: (row: CompanyResponse) => ReactNode, actions: (row: CompanyResponse) => ReactNode): Column<CompanyResponse>[] {
  return [
    { id: "name", header: t("companies:columns.name"), type: "custom", mobile: "primary", sortable: true, cell: identity },
    { id: "taxId", header: t("companies:columns.taxId"), type: "custom", sortable: true, sortAs: "code",
      className: "w-[38%]", cell: (company) => companySummary(company, false) },
    { id: "actions", header: t("companies:columns.actions"), type: "actions", cell: actions },
  ];
}

export function createCompanyMemberColumns(t: TFunction, identity: (row: CompanyMember) => ReactNode, actions: (row: CompanyMember) => ReactNode): Column<CompanyMember>[] {
  return [
    { id: "displayName", header: t("companies:memberColumns.name"), type: "custom", mobile: "primary", sortable: true, cell: identity },
    { id: "roles", header: t("companies:memberColumns.roles"), type: "custom", className: "w-[38%]", cell: (member) => memberSummary(member, false) },
    { id: "actions", header: t("companies:columns.actions"), type: "actions", cell: actions },
  ];
}

export function createCompanyRoleColumns(t: TFunction, identity: (row: RoleResponse) => ReactNode, actions: (row: RoleResponse) => ReactNode): Column<RoleResponse>[] {
  return [
    { id: "name", sortable: true, header: t("companies:roleColumns.name"), type: "custom", mobile: "primary", cell: identity },
    { id: "userCount", sortable: true, header: t("companies:roleColumns.users"), type: "integer", className: "w-33", value: (role) => role.userCount },
    { id: "actions", header: t("companies:columns.actions"), type: "actions", cell: actions },
  ];
}

export function companySortColumns(t: TFunction): SortableColumn[] {
  return [
    { id: "name", header: t("companies:columns.name"), type: "text", sortable: true },
    { id: "taxId", header: t("companies:columns.taxId"), type: "taxId", sortable: true },
    { id: "timeZoneId", header: t("companies:columns.timeZone"), type: "timeZone", sortable: true },
    { id: "memberCount", header: t("companies:columns.members"), type: "integer", sortable: true },
    { id: "status", header: t("companies:columns.status"), type: "status", sortable: true },
  ];
}

export function memberSortColumns(t: TFunction): SortableColumn[] {
  return [
    { id: "displayName", header: t("companies:memberColumns.name"), type: "text", sortable: true },
    { id: "email", header: t("companies:memberColumns.email"), type: "text", sortable: true },
    { id: "state", header: t("companies:memberColumns.state"), type: "status", sortable: true },
    { id: "invitationDelivery", header: t("common:invitationDelivery.column"), type: "custom", sortable: true, sortAs: "status" },
    { id: "invitationExpiresAtUtc", header: t("companies:memberColumns.expires"), type: "date", sortable: true },
  ];
}
