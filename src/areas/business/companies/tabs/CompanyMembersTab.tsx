import { companyRoleOptions, companyCandidateOptions } from "@/shared/api/resourceOptions";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useResourceAction } from "@/shared/hooks/useResourceAction";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import { Contact, Power, ShieldCheck, UserRound } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toastSuccess } from "@/shared/ui/sonner";
import { usePermissions } from "@/auth/usePermissions";
import { apiErrorMessage, toastActionError } from "@/shared/api/errorMessage";
import type { CompanyMemberResponse, CompanyResponse } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DataTable } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { FormError } from "@/shared/ui/FormError";
import { Pagination } from "@/shared/ui/Pagination";
import { CloseIcon, RotateIcon } from "@/shared/ui/icons";
import { invitationPerson, rememberUncertainDelivery, useResendInvitation } from "@/shared/hooks/useResendInvitation";
import { ResendInvitationDialog } from "@/shared/ui/InvitationDelivery";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import {
  changeCompanyMemberStatus, companyMembersQueryKey, fetchCompanyMembers,
  companiesQueryRoot,
  resendCompanyInvitation,
  revokeCompanyInvitation,
} from "../api/companies";
import { createCompanyMemberColumns, memberName, memberIdentity, memberSummary, memberDetails, memberSortColumns, isCompanyInvitation, memberInvitationChannel } from "../columns";
import { MemberRolesDialog } from "../components/MemberRolesDialog";
import { memberStates, type CompanyMembersList } from "./useCompanyMembers";

/// El ⋮ de una invitación de la empresa. El reenvío vive por invitación (R04), como AccountActions de Plataforma: cada una con
/// su clave y su dueño, así reenviar otra no le cambia la clave y un reintento conserva sus avisos. Reenviar manda la misma
/// invitación (decisión 97); la lista se vuelve a leer con la invitación nueva y su vencimiento. Si la anterior quedó «Sin
/// confirmar», reenviar pide revisar con la persona antes (Empresa-Base2, 0066 §4).
function InvitationRowActions({ company, member, name, onDetail, onRevoke }: { name: string;
  onDetail: (trigger: HTMLButtonElement | null) => void; company: CompanyResponse; member: CompanyMemberResponse;
  onRevoke: (trigger: HTMLButtonElement | null) => void }) {
  const { t } = useTranslation(["companies", "common"]);
  const queryClient = useQueryClient();
  const action = useResourceAction<{ invitationId: string; email: string }>({ onError: (error) => toastActionError(error, t) });
  const resend = useIdempotentMutation(action.guarded((operation, key: string) => resendCompanyInvitation(company.id, operation.invitationId, key),
    (_response, operation) => { toastSuccess(t("companies:messages.invitationResent", { email: operation.email })); void queryClient.invalidateQueries({ queryKey: companiesQueryRoot }); }),
    { meta: action.meta, sameOperation: (previous, next) => previous.invitationId === next.invitationId });
  const send = (settled?: () => void) => {
    if (member.invitationId) resend.mutate({ invitationId: member.invitationId, email: member.email ?? member.displayName }, { onSettled: settled });
  };
  const confirmResend = useResendInvitation(member.invitationDelivery, send);
  return <>
    <RowActions label={t("companies:memberActions", { name })} title={name} pending={resend.isPending} actions={[
      { label: t("companies:viewDelivery"), accessibleName: t("companies:viewDelivery"), icon: Contact, onSelect: onDetail },
      { label: t("companies:actions.resendInvitation"), accessibleName: t("companies:actions.resendInvitation"), icon: RotateIcon, onSelect: confirmResend.start },
      // «Criterio · Menús» y tablero Empresa (v109): abajo, después de la franja, en rojo y con la ✕.
      { label: t("companies:actions.revokeInvitation"), accessibleName: t("companies:actions.revokeInvitation"), icon: CloseIcon, destructive: true, onSelect: onRevoke },
    ]} />
    <ResendInvitationDialog resend={confirmResend} name={member.displayName || member.email || ""} person={invitationPerson(member.displayName)} channel={memberInvitationChannel(member)} pending={resend.isPending} />
  </>;
}

/// Un miembro elegido desde su ⋮: el diálogo le devuelve el foco a ese botón al cerrar.
interface MemberTarget {
  member: CompanyMemberResponse;
  trigger: HTMLButtonElement | null;
}

/**
 * Pestaña Miembros de la ficha (tableros Empresa y M-Empresa): búsqueda, filtros de rol y de estado con sus cantidades,
 * la tabla (las filas en el teléfono) y el ⋮ de cada miembro. Es dueña de sus diálogos: los roles de un miembro y las
 * confirmaciones para quitarlo o para revocar su invitación.
 */
export function CompanyMembersTab({ company, list }: {
  company: CompanyResponse;
  list: CompanyMembersList;
}) {
  const { t } = useTranslation(["companies", "common"]);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can, canInCompany } = usePermissions();
  const canReadMembers = canInCompany(company.id, "company.members.read");
  const canManageMembers = canInCompany(company.id, "company.members.manage");
  const editable = company.status === "Active";
  const manage = canReadMembers && editable && canManageMembers;
  const invite = canReadMembers && editable && (canManageMembers || list.canInvite);
  const [roleOptionsOpen, setRoleOptionsOpen] = useState(false);
  const roleOptions = useResourceOptions(companyRoleOptions(company.id, canReadMembers), canReadMembers && roleOptionsOpen);
  // La ficha de Usuario pide `users.read` de la organización: sin ese permiso, «Ver usuario» no se ofrece (B4).
  const canViewUsers = can("users.read");
  const { filters, pagination, query, result: members, paginationProps } = list;
  const { state, roleId, withoutRoles } = query;
  const [rolesTarget, setRolesTarget] = useState<MemberTarget | null>(null);
  const [removeTarget, setRemoveTarget] = useState<MemberTarget | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<MemberTarget | null>(null);
  const changeMemberState = useMutation({
    mutationFn: (member: CompanyMemberResponse) => changeCompanyMemberStatus(company.id, member.memberId,
      { status: member.membershipStatus === "Active" ? "Inactive" : "Active", version: member.version }),
    onSuccess: async (_result, member) => {
      setRemoveTarget(null);
      toastSuccess(t(member.membershipStatus === "Active" ? "companies:messages.memberRemoved" : "companies:messages.memberRestored", { name: memberName(member, t) }));
      await Promise.all([queryClient.invalidateQueries({ queryKey: companiesQueryRoot }), queryClient.invalidateQueries({ queryKey: companyCandidateOptions(company.id).queryKeyRoot })]);
    },
    // La confirmación espera la respuesta y se cierra con ella, sea cual sea («Criterio · Diálogos»).
    onError: (error) => { setRemoveTarget(null); toastActionError(error, t); },
  });
  // Decisión 97: la invitación de un miembro se reenvía (InvitationRowActions) o se revoca desde su empresa.
  const revokeInvitation = useMutation({
    mutationFn: (member: CompanyMemberResponse) => revokeCompanyInvitation(company.id, member.invitationId ?? ""),
    onSuccess: async (_result, member) => {
      setRevokeTarget(null);
      toastSuccess(t("companies:messages.invitationRevoked", { email: member.email ?? member.displayName }));
      await queryClient.invalidateQueries({ queryKey: companiesQueryRoot });
    },
    onError: (error) => { setRevokeTarget(null); toastActionError(error, t); },
  });

  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const { rows, canInvite } = list;
  const origin = useListOrigin(members.isSuccess && !members.isPlaceholderData && !members.isFetching);
  const { selection, open, close } = useQuickDetail(JSON.stringify([company.id, query, canReadMembers, canManageMembers, canViewUsers, invite, canInvite]), members.isFetching);
  const ambiguous = repeatedNames(rows, (member) => member.displayName);
  const label = (member: CompanyMemberResponse) => ambiguous(member) && member.email && member.displayName !== member.email
    ? `${member.displayName} · ${member.email}` : memberName(member, t);
  const identity = (member: CompanyMemberResponse) => memberIdentity(member, label(member), narrow, (trigger) => open(member.memberId, trigger, rows.indexOf(member)));
  if (!manage) {
    if (rolesTarget) setRolesTarget(null);
    if (removeTarget) setRemoveTarget(null);
  }
  // El servidor solo expone el identificador de las invitaciones resolubles desde esta empresa.
  if (revokeTarget && (!invite || !rows.some((row) => row.memberId === revokeTarget.member.memberId
    && row.invitationId === revokeTarget.member.invitationId))) setRevokeTarget(null);
  if (!canReadMembers) return <FormError message={t("companies:detail.membersForbidden")} />;
  const memberActions = (member: CompanyMemberResponse) => {
    const showDetail = (trigger: HTMLButtonElement | null) => open(member.memberId, trigger, rows.indexOf(member));
    if (isCompanyInvitation(member)) {
      if (!invite || !member.invitationId) return null;
      return <InvitationRowActions key={member.invitationId} name={label(member)} company={company} member={member} onDetail={showDetail}
        onRevoke={(trigger) => setRevokeTarget({ member, trigger })} />;
    }
    const removing = member.membershipStatus === "Active";
    if (!canViewUsers && !manage) return null;
    return <RowActions label={t("companies:memberActions", { name: label(member) })} title={label(member)} showMenuTitle={ambiguous(member)}
      pending={changeMemberState.isPending && changeMemberState.variables?.memberId === member.memberId} actions={[
      { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: Contact, onSelect: showDetail },
      { label: t("companies:actions.changeRoles"), accessibleName: t("companies:actions.changeRoles"), icon: ShieldCheck, onSelect: (trigger) => setRolesTarget({ member, trigger }),
        hidden: !manage || member.state !== "Active" || member.membershipStatus !== "Active" },
      { label: t("companies:actions.viewUser"), accessibleName: t("companies:actions.viewUser"), icon: UserRound, onSelect: () => { void navigate(`/org/usuarios/${encodeURIComponent(member.memberId)}`, { state: origin(member.memberId) }); }, hidden: !canViewUsers },
      // Tablero Empresa: «Quitar de la empresa» (también con la baja pedida) pide confirmación; «Volver a sumar» es directo.
      { label: t(removing ? "companies:actions.removeMember" : "companies:actions.restoreMember"), accessibleName: t(removing ? "companies:actions.removeMember" : "companies:actions.restoreMember"),
        icon: Power, destructive: removing, hidden: !manage,
        onSelect: (trigger) => { if (removing) setRemoveTarget({ member, trigger }); else changeMemberState.mutate(member); } },
    ]} />;
  };
  const columns = createCompanyMemberColumns(t, identity, memberActions);
  // Sin filtro el botón dice «Estado: todos» o «Rol: todos» y el menú ofrece «Todos», como el tablero, sin cantidades (143).
  const filtered = Boolean(state || roleId || withoutRoles || pagination.search);

  return <>
    <FilterBar sort={{ columns: memberSortColumns(t), value: pagination.sort, onChange: pagination.setSort }} phoneTools="compact" label={t("companies:detail.filters.label")} searchLabel={t("companies:detail.filters.search")} searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
      filters={[
        { key: "roleId", label: t("companies:detail.filters.role"), menuLabel: t("companies:detail.filters.roleMenu"), remote: roleOptions.remote, onOpenChange: setRoleOptionsOpen, selectedLabel: roleOptions.knownItems.find((role) => role.id === roleId)?.name, value: filters.values.roleId ?? "", active: filters.values.roleId !== undefined,
          onChange: (value) => filters.setFilter("roleId", value === "all" ? undefined : value),
          options: [{ value: "all", label: t("companies:detail.filters.allRoles") }, { value: "none", label: t("companies:detail.filters.withoutRoles") }, ...roleOptions.items.map((role) => ({ value: role.id, label: role.name }))] },
        { key: "state", label: t("companies:detail.filters.state"), menuLabel: t("companies:detail.filters.stateMenu"), value: state ?? "", active: state !== undefined,
          onChange: (value) => filters.setFilter("state", value === "all" ? undefined : value),
          options: [...memberStates.map((value) => ({ value: value ?? "all", label: value ? t(`companies:detail.filters.states.${value}`) : t("companies:detail.filters.allStates") })),
            ...(state === "Expired" ? [{ value: "Expired", label: t("companies:detail.filters.states.Expired") }] : [])] },
      ]}
      clearLabel={t("common:actions.clear")} onClear={filters.clear} />
    <Surface className="overflow-hidden rounded-2xl max-md:mx-3">
      <DataTable preferList={narrow} columns={columns}
        mobileRow={(member) => <CompactPhoneRow identity={identity(member)} summary={memberSummary(member, true)} trailing={memberActions(member)} />} rows={rows} rowKey={(member) => member.memberId}
        isLoading={members.isPending || list.changingScope} isFetching={members.isFetching} error={members.error ? apiErrorMessage(members.error, t) : undefined}
        failure={members.error} onRetry={() => { void members.refetch(); }}
        emptyTitle={filtered ? t("companies:detail.empty.filtered") : t("companies:detail.empty.all")}
        emptyAction={filtered ? <Button type="button" variant="outline" onClick={filters.clear}>{t("common:actions.clearFilters")}</Button> : undefined}
        sort={pagination.sort} onSortChange={pagination.setSort} />
      {paginationProps ? <Pagination {...paginationProps} /> : null}
    </Surface>

    {selection && rows.some((member) => member.memberId === selection.id) ?
      <QuickDetail selection={selection} onClose={close} title={t("companies:quickMember")} queryKey={companyMembersQueryKey(company.id, query, canInvite)}
        load={async (signal) => (await fetchCompanyMembers(company.id, query, signal)).items.find((member) => member.memberId === selection.id)}
        onRead={(member, at) => rememberUncertainDelivery<CompanyMemberResponse>(queryClient,
          companyMembersQueryKey(company.id, query, canInvite), member, at, (row) => row.memberId === member.memberId
            && Boolean(member.invitationId) && row.invitationId === member.invitationId)}
        matches={(member) => member.memberId === selection.id} onMissing={() => members.refetch()}>
        {(member) => memberDetails(member, company, t)}
      </QuickDetail> : null}
    {rolesTarget ? <MemberRolesDialog companyId={company.id} companyName={company.name} member={rolesTarget.member} name={label(rolesTarget.member)} returnFocusTo={rolesTarget.trigger}
      onClose={() => setRolesTarget(null)} /> : null}
    {removeTarget ? <ConfirmDialog open onOpenChange={(open) => { if (!open) setRemoveTarget(null); }}
      title={t("companies:confirm.removeMember", { name: label(removeTarget.member) })}
      description={t("companies:confirm.removeMemberDescription", { company: company.name })}
      confirmLabel={t("companies:confirm.removeMemberConfirm")} destructive returnFocusTo={removeTarget.trigger}
      pending={changeMemberState.isPending} pendingLabel={t("companies:confirm.removingMember")}
      onConfirm={() => changeMemberState.mutate(removeTarget.member)} /> : null}
    {/* Tablero Empresa: revocar pide confirmación con el correo de la invitación. */}
    {revokeTarget ? <ConfirmDialog open onOpenChange={(open) => { if (!open) setRevokeTarget(null); }}
      title={t("companies:confirm.revokeInvitation", { email: revokeTarget.member.email ?? revokeTarget.member.displayName })}
      description={t("companies:confirm.revokeInvitationDescription")}
      confirmLabel={t("companies:confirm.revokeInvitationConfirm")} destructive returnFocusTo={revokeTarget.trigger}
      pending={revokeInvitation.isPending} pendingLabel={t("companies:confirm.revokingInvitation")}
      onConfirm={() => revokeInvitation.mutate(revokeTarget.member)} /> : null}
  </>;
}
