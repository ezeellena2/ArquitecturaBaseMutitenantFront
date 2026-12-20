import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { companyOptions } from "@/shared/api/resourceOptions";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { InfoTip } from "@/shared/ui/InfoTip";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/shared/ui/dialog";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Building2, Contact, Shield, Pencil, Plus, Smartphone, Power, Trash2, Users } from "lucide-react";
import { CloseIcon, RotateIcon } from "@/shared/ui/icons";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { usePermissions } from "@/auth/usePermissions";
import { apiErrorMessage, isNotFoundError, isPermissionLossError, isRateLimitError, toastActionError } from "@/shared/api/errorMessage";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import type { OrganizationUserResponse, OrganizationUserState } from "@/shared/api/types";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions, type RowAction } from "@/shared/ui/RowActions";
import { useResourceAction } from "@/shared/hooks/useResourceAction";
import { Surface } from "@/shared/ui/Surface";
import { FormError } from "@/shared/ui/FormError";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import { changeUserStatus, fetchUser, fetchUserCounts, fetchUsers, removeUser, resendUserInvitation, revokeUserInvitation, userCountsQueryKey, usersQueryKey, usersQueryRoot, type UsersQuery } from "../api/users";
import { createUserColumns, repeatedNames, personAvatar, userStateTones, removalDescription, userDetails, userSortColumns, userContactText, userInvitationChannel, userPhoneRow } from "../columns";
import { InviteUserDialog } from "../components/InviteUserDialog";
import { activeOrganization } from "@/tenancy/access";
import { useModulePageActions } from "@/shared/modules/useModules";
import { useFormat } from "@/shared/format/useFormat";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { invitationPerson, useResendInvitation } from "@/shared/hooks/useResendInvitation";
import { ResendInvitationDialog } from "@/shared/ui/InvitationDelivery";

const userFilterKeys = ["state", "companyId"] as const;
// Orden del filtro «Estado» del tablero Usuarios.
const userStates: readonly (OrganizationUserState | undefined)[] = [undefined, "Active", "Invited", "Expired", "Inactive", "PendingDeletion"];
// «Sin empresa» viaja en la URL como companyId=none y a la API como withoutCompany.
const withoutCompanyValue = "none";

/// El ⋮ de un usuario. El reenvío vive por invitación (R04), como AccountActions de Plataforma: cada una con su clave y su
/// dueño, así reenviar otra no le cambia la clave y un reintento conserva sus avisos. Si la anterior quedó «Sin confirmar»,
/// reenviar pide revisar con la persona antes (Usuarios-Base2, 0066 §4).
function UserRowActions({ member, label, title, actions, pending, ambiguous, placeholder }: { ambiguous: boolean; placeholder: boolean; member: OrganizationUserResponse; label: string; title: string;
  actions: (resend: (trigger: HTMLElement | null) => void) => readonly RowAction[]; pending: boolean }) {
  const { t } = useTranslation(["users", "common"]);
  const client = useQueryClient();
  const action = useResourceAction<{ invitationId: string; email: string }>({ onError: (error) => toastActionError(error, t) });
  const resend = useIdempotentMutation(action.guarded((operation, key: string) => resendUserInvitation(operation.invitationId, key),
    (_response, operation) => { toastSuccess(t("users:messages.resent", { email: operation.email })); void client.invalidateQueries({ queryKey: usersQueryRoot }); }),
    { meta: action.meta, sameOperation: (previous, next) => previous.invitationId === next.invitationId });
  const format = useFormat();
  const send = (settled?: () => void) => {
    if (member.invitationId) resend.mutate({ invitationId: member.invitationId, email: userContactText(member, format) }, { onSettled: settled });
  };
  const confirmResend = useResendInvitation(member.invitationDelivery, send);
  // La tabla conserva las filas durante la recarga. Ocultar las acciones sin desmontar
  // el dueño de la operación: ordenar no cambia la clave ni libera un envío pendiente.
  if (placeholder) return null;
  // Reenviar y Reactivar van directo a la red: mientras esperan, el ⋮ muestra que trabaja (115).
  return <>
    <RowActions label={label} title={title} showMenuTitle={ambiguous} actions={actions(confirmResend.start)} pending={pending || resend.isPending} />
    <ResendInvitationDialog resend={confirmResend} name={title} person={invitationPerson(member.displayName)} channel={userInvitationChannel(member)} pending={resend.isPending} />
  </>;
}

function focusUser(memberId: string, index = 0) {
  const rows = Array.from(document.querySelectorAll<HTMLButtonElement>("button[data-detail-id]"));
  const next = rows.find((button) => button.dataset.detailId === memberId) ?? rows[Math.min(index, rows.length - 1)];
  (next ?? document.querySelector<HTMLInputElement>('input[type="search"]'))?.focus();
}

export function UsersPage() {
  const { data } = useCurrentUser();
  const { can } = usePermissions();
  return can("users.read") ? <UserList key={`${data?.id}:${data?.activeTenantId}`} /> : null;
}

function UserList() {
  const { t } = useTranslation(["users", "common"]);
  const { data: currentUser } = useCurrentUser();
  const { can } = usePermissions();
  const canInvite = can("users.invite");
  const canManage = can("users.manage");
  const canFilterByCompany = can("companies.read");
  const organizationName = activeOrganization(currentUser)?.name ?? "";
  const client = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const origin = { search: location.search, organization: currentUser?.activeTenantId, account: currentUser?.id };
  const returned = location.state as { focusMember?: string; organization?: string; account?: string } | null;
  const focusMember = returned?.organization === origin.organization && returned?.account === origin.account ? returned?.focusMember : undefined;
  const restored = useRef<string | null>(null);
  const pageActions = useModulePageActions("users");
  const format = useFormat();
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const { filters, pagination, query, result: users, paginationProps } = usePagedQuery({
    filterKeys: userFilterKeys,
    defaultSort: "displayName",
    toQuery: (page, values): UsersQuery => {
      const companyFilter = canFilterByCompany ? values.companyId : undefined;
      return {
        ...page,
        state: userStates.find((state) => state === values.state),
        companyId: companyFilter && companyFilter !== withoutCompanyValue ? companyFilter : undefined,
        withoutCompany: companyFilter === withoutCompanyValue ? true : undefined,
      };
    },
    queryKey: usersQueryKey, queryFn: fetchUsers, meta: { silent: true, blocksView: true },
  });
  useEffect(() => {
    if (!focusMember || !users.data || users.isPlaceholderData || restored.current === location.key) return;
    restored.current = location.key;
    focusUser(focusMember);
  }, [users.data, users.isPlaceholderData, focusMember, location.key]);
  const { state, companyId, withoutCompany } = query;
  const companyFilter = withoutCompany ? withoutCompanyValue : companyId;
  // El resumen cuenta todo lo de la lista: los conteos se piden una vez, sin la búsqueda ni los filtros, porque los filtros
  // no llevan cantidades (143).
  const counts = useQuery({ queryKey: userCountsQueryKey({}), queryFn: () => fetchUserCounts({}), meta: { silent: true } });
  const [companiesOpen, setCompaniesOpen] = useState(false);
  const companies = useResourceOptions(companyOptions, canFilterByCompany && companiesOpen);
  // Las opciones del filtro «Empresa»: «Todas», cada empresa activa y «Sin empresa», sin cantidades (143).
  const companyCountTargets = ["all", ...(companies.data?.items ?? []).filter((company) => company.status === "Active").map((company) => company.id), withoutCompanyValue];
  const [inviteOpen, setInviteOpen] = useState(false);
  const [reading, setReading] = useState<{ id: string; index: number; trigger: HTMLElement | null } | null>(null);
  const selected = reading && !users.error && !users.isPlaceholderData
    ? users.data?.items.find((item) => item.memberId === reading.id) : undefined;
  if (reading && !selected) setReading(null);
  const showDetail = (member: OrganizationUserResponse, trigger: HTMLElement | null) => setReading({
    id: member.memberId, index: users.data?.items.indexOf(member) ?? 0, trigger,
  });
  const [confirmTrigger, setConfirmTrigger] = useState<HTMLElement | null>(null);
  const [target, setTarget] = useState<OrganizationUserResponse | null>(null);
  const [confirmAction, setConfirmAction] = useState<"revoke" | "disable" | "remove" | null>(null);

  const invalidate = async () => client.invalidateQueries({ queryKey: usersQueryRoot });
  // La confirmación espera la respuesta y se cierra con ella, sea cual sea («Criterio · Diálogos»).
  const closeConfirmation = () => { setTarget(null); setConfirmAction(null); };
  const revoke = useMutation({
    mutationFn: (user: OrganizationUserResponse) => revokeUserInvitation(user.invitationId!),
    onSuccess: async (_result, user) => { toastSuccess(t("users:messages.revoked", { email: userContactText(user, format) })); setTarget(null); setConfirmAction(null); await invalidate(); },
    onError: (error) => { closeConfirmation(); toastActionError(error, t); },
  });
  const changeStatus = useMutation({
    mutationFn: (user: OrganizationUserResponse & { isActive: boolean }) => changeUserStatus(user.memberId, { isActive: user.isActive, version: user.version }),
    onSuccess: async (_result, user) => { toastSuccess(t(user.isActive ? "users:messages.enabled" : "users:messages.disabled", { name: user.displayName || userContactText(user, format) })); setTarget(null); setConfirmAction(null); await invalidate(); },
    onError: (error) => { closeConfirmation(); toastActionError(error, t); },
  });
  const remove = useMutation({
    mutationFn: (user: OrganizationUserResponse) => removeUser(user.memberId, user.version),
    onSuccess: async (_result, user) => { toastSuccess(t("users:messages.removed", { name: user.displayName || userContactText(user, format), organization: organizationName })); setTarget(null); setConfirmAction(null); await invalidate(); },
    onError: (error) => { closeConfirmation(); toastActionError(error, t); },
  });

  const targetNow = users.data?.items.find((item) => item.memberId === target?.memberId);
  const allowed = targetNow && targetNow.version === target?.version && !users.isPlaceholderData && !users.error && (confirmAction === "revoke"
    ? canInvite && Boolean(targetNow.invitationId) && targetNow.invitationId === target?.invitationId && (targetNow.state === "Invited" || targetNow.state === "Expired")
    : canManage && (confirmAction === "disable" ? targetNow.state === "Active" : ["PendingDeletion", "Active", "Inactive"].includes(targetNow.state)));
  if (confirmAction && !allowed) {
    setConfirmAction(null);
    setTarget(null);
  }

  const ambiguous = repeatedNames(users.data?.items ?? []);
  const personName = (member: OrganizationUserResponse) => {
    const contact = userContactText(member, format);
    return ambiguous(member) && contact ? member.displayName + " · " + contact : member.displayName || contact;
  };
  const rowActions = (member: OrganizationUserResponse) => {
    const invitation = member.state === "Invited" || member.state === "Expired";
    const canAct = canInvite && invitation && Boolean(member.invitationId);
    const editable = canManage && member.state !== "PendingDeletion";
    if ((!canManage && !canAct) || users.error) return null;
    const confirm = (action: NonNullable<typeof confirmAction>) => (trigger: HTMLButtonElement | null) => {
      setConfirmTrigger(trigger);
      setTarget(member);
      setConfirmAction(action);
    };
    const edit = (section: "access" | "roles" | "companies") => {
      void navigate(`/org/usuarios/${encodeURIComponent(member.memberId)}`, { state: { ...origin, section } });
    };
    return <UserRowActions key={`${member.memberId}:${member.invitationId}:${canAct}:${member.state}`} member={member} pending={changeStatus.isPending && changeStatus.variables?.memberId === member.memberId}
      ambiguous={ambiguous(member)} placeholder={users.isPlaceholderData}
      label={t("users:rowActions", { name: personName(member) })} title={personName(member)}
      actions={(resend) => [
        { label: t("users:actions.detail"), accessibleName: t("users:actions.detail"), icon: Contact, onSelect: (trigger) => showDetail(member, trigger) },
        { label: t("users:actions.editAccess"), accessibleName: t("users:actions.editAccess"), icon: Pencil, onSelect: () => edit("access"), hidden: !editable || invitation },
        { label: t("users:actions.manageRoles"), accessibleName: t("users:actions.manageRoles"), icon: Shield, onSelect: () => edit("roles"), hidden: !editable },
        { label: t("users:actions.manageCompanies"), accessibleName: t("users:actions.manageCompanies"), icon: Building2, onSelect: () => edit("companies"), hidden: !editable },
        { label: t("users:actions.resend"), accessibleName: t("users:actions.resend"), icon: RotateIcon, onSelect: resend, hidden: !canAct },
        { label: t("users:actions.enable"), accessibleName: t("users:actions.enable"), icon: Power, onSelect: () => changeStatus.mutate({ ...member, isActive: true }), hidden: !canManage || member.state !== "Inactive" },
        { label: t("users:actions.disable"), accessibleName: t("users:actions.disable"), icon: Power, destructive: true, onSelect: confirm("disable"), hidden: !canManage || member.state !== "Active" },
        // «Criterio · Menús» y tablero Usuarios (v109): abajo, después de la franja, en rojo y con la ✕.
        { label: t("users:actions.revoke"), accessibleName: t("users:actions.revoke"), icon: CloseIcon, destructive: true, onSelect: confirm("revoke"), hidden: !canAct },
        { label: t("users:actions.remove"), accessibleName: t("users:actions.remove"), icon: Trash2, destructive: true, onSelect: confirm("remove"), hidden: !canManage || invitation },
      ]}
    />;
  };
  const tableColumns: Column<OrganizationUserResponse>[] = [
    ...createUserColumns(t, showDetail, ambiguous),
    { id: "actions", header: t("users:columns.actions"), type: "actions", cell: rowActions },
  ];
  // «N invitaciones» del tablero: las pendientes y las vencidas.
  const listSummary = counts.data ? <span className="max-md:text-xs">{t("users:summary", { total: format.formatInteger(counts.data.all), active: format.formatInteger(counts.data.active), invited: format.formatInteger(counts.data.invited + counts.data.expired) })}</span> : undefined;
  // Sin filtro el botón dice «Estado: todos» o «Empresa: todas» y el menú ofrece «Todos» o «Todas», como el tablero.
  const currentState = state ?? "";

  const invite = canInvite ? <Button type="button" variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] px-3 text-[var(--marca-tx)] max-md:px-2 max-md:text-xs" onClick={() => setInviteOpen(true)}>
    {!phone ? <Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} /> : null}{t("users:invite.open")}
  </Button> : null;
  const pageButtons = invite || pageActions.length ? <div className="flex shrink-0 items-center gap-1">
    {invite}
    {pageActions.length ? <span className="[&_button]:text-[var(--superficie)]">
      <RowActions label={t("common:page.moreActions")} title={t("users:title")} actions={pageActions.map((action) => ({
        label: t(action.labelKey), accessibleName: t(action.labelKey), icon: Smartphone, onSelect: () => { void navigate(action.to); },
      }))} />
    </span> : null}
  </div> : null;

  return <>
    <Page title={t("users:title")} summary={listSummary} phoneSubtitle={t("common:navigation.administration")} phoneBody="gray"
      cover={{ leading: <Users className="size-5" />, phoneAction: pageButtons }} actions={phone ? undefined : pageButtons}>
      <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
        <FilterBar phoneTools="compact" className="rounded-none border-0 md:p-4" sort={{ columns: userSortColumns(t), value: pagination.sort, onChange: pagination.setSort }} screen={t("users:title")}
          label={t("users:filters.label")}
          searchLabel={t("users:filters.search")}
          searchValue={pagination.search ?? ""}
          onSearchChange={pagination.setSearch}
          filters={[
            { key: "state", label: t("users:filters.state"), menuLabel: t("users:filters.stateMenu"), value: currentState, active: state !== undefined, onChange: (value) => filters.setFilter("state", value === "all" ? undefined : value), options: userStates.map((value) => ({ value: value ?? "all", label: t(`users:filters.states.${value ?? "all"}`) })) },
            ...(canFilterByCompany ? [{ key: "companyId", label: t("users:filters.company"), menuLabel: t("users:filters.companyMenu"), remote: companies.remote, onOpenChange: setCompaniesOpen, selectedLabel: companies.knownItems.find((item) => item.id === companyFilter)?.name ?? (companyId ? t("users:filters.selectedCompany") : undefined), value: companyFilter ?? "", active: companyFilter !== undefined, onChange: (value: string) => filters.setFilter("companyId", value === "all" ? undefined : value), options: [
              ...companyCountTargets.map((target) => ({ value: target, label: target === "all" ? t("users:filters.allCompanies") : target === withoutCompanyValue ? t("users:filters.withoutCompany") : companies.data?.items.find((item) => item.id === target)?.name ?? target })),
            ] }] : []),
          ]}
          clearLabel={t("common:actions.clear")}
          onClear={filters.clear}
        />
        <div className="md:px-4 md:pb-3 [&_tbody_tr]:h-14 [&_td]:shadow-none! [&_th]:shadow-none! [&_th]:bg-[var(--s2)]!">
          <DataTable preferList={narrow}
            columns={tableColumns}
            mobileRow={(member) => userPhoneRow(member, t, rowActions(member), showDetail, ambiguous)}
            rows={users.data?.items ?? []}
            rowKey={(member) => member.memberId}
            isLoading={users.isPending}
            isFetching={users.isFetching}
            error={users.error ? isRateLimitError(users.error) ? t("users:loadFailed") : apiErrorMessage(users.error, t) : undefined}
            errorDescription={isRateLimitError(users.error) ? apiErrorMessage(users.error, t) : undefined}
            failure={users.error}
            onRetry={() => { void users.refetch(); void counts.refetch(); }}
            emptyTitle={state || companyFilter || pagination.search ? t("users:empty.filtered") : t("users:empty.all")}
            emptyAction={state || companyFilter || pagination.search ? <Button type="button" variant="outline" onClick={filters.clear}>{t("users:empty.clear")}</Button> : undefined}
            sort={pagination.sort}
            onSortChange={pagination.setSort}
          />
          {paginationProps ? <Pagination {...paginationProps} /> : null}
        </div>
      </Surface>
    </Page>

    {reading && selected ? <UserQuickDetail memberId={selected.memberId} index={reading.index} trigger={reading.trigger} onClose={() => setReading(null)} /> : null}
    {inviteOpen && canInvite ? <InviteUserDialog onClose={() => setInviteOpen(false)} onInvited={invalidate} /> : null}

    <ConfirmDialog returnFocusTo={confirmTrigger} open={confirmAction !== null && Boolean(allowed)} onOpenChange={(open) => { if (!open) { setConfirmAction(null); setTarget(null); } }} destructive={confirmAction === "remove" || confirmAction === "revoke"}
      title={target ? t(`users:confirm.${confirmAction}`, { name: personName(target), email: userContactText(target, format), organization: organizationName }) : ""}
      description={confirmAction === "remove" && target ? removalDescription(target, organizationName, t) : confirmAction ? t(`users:confirm.${confirmAction}Description`, { organization: organizationName }) : undefined}
      confirmLabel={confirmAction ? t(`users:confirm.${confirmAction}Confirm`) : ""}
      pending={confirmAction === "revoke" ? revoke.isPending : confirmAction === "disable" ? changeStatus.isPending : confirmAction === "remove" ? remove.isPending : false}
      pendingLabel={confirmAction === "revoke" ? t("users:confirm.revoking") : confirmAction === "disable" ? t("users:confirm.disabling") : t("users:confirm.removing")}
      onConfirm={() => {
        if (!target || !confirmAction || !allowed) return;
        if (confirmAction === "revoke" && target.invitationId) revoke.mutate(target);
        if (confirmAction === "disable") changeStatus.mutate({ ...target, isActive: false });
        if (confirmAction === "remove") remove.mutate(target);
      }}
    />
  </>;
}

function UserQuickDetail({ memberId, index, trigger, onClose }: {
  memberId: string;
  index: number;
  trigger: HTMLElement | null;
  onClose: () => void;
}) {
  const { t } = useTranslation(["users", "common"]);
  const format = useFormat();
  const restore = useRestoreFocusOnClose(true, trigger);
  const { data: account } = useCurrentUser();
  // La lista identifica la fila, pero no autoriza una nueva consulta. Solo la respuesta
  // obtenida en esta apertura y para este acceso puede mostrar el contacto.
  const client = useQueryClient();
  const detail = useQuery({
    queryKey: [...usersQueryRoot, "quick", account?.id, account?.activeTenantId, memberId],
    queryFn: ({ signal }) => fetchUser(memberId, signal),
    gcTime: 0, refetchOnMount: "always", meta: { silent: true, blocksView: true, refreshesScreenOnForbidden: true },
  });
  useEffect(() => {
    if (isPermissionLossError(detail.error)) onClose();
    else if (isNotFoundError(detail.error)) {
      onClose();
      toastError(t("users:empty.missing"));
      void client.invalidateQueries({ queryKey: usersQueryRoot, predicate: (query) => query.queryKey[1] !== "quick" });
    }
  }, [client, detail.error, onClose, t]);
  const selected = detail.isFetchedAfterMount && !detail.isFetching && !detail.error && detail.data?.memberId === memberId ? detail.data : undefined;
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent size="sm" aria-describedby={undefined} onCloseAutoFocus={(event) => {
      if (trigger?.isConnected) restore(event);
      else {
        event.preventDefault();
        focusUser(memberId, index);
      }
    }}>
      <DialogHeader><DialogTitle>{t("users:quickDetail")}</DialogTitle></DialogHeader>
      <DialogBody>
        {!selected ? detail.isPending || detail.isFetching
          ? <p role="status">{t("users:detail.loading")}</p>
          : <FormError message={detail.error ? apiErrorMessage(detail.error, t) : t("users:empty.missing")} />
          : <>
        <div className="flex items-center gap-3 pb-3">
          {personAvatar(selected)}
          <div className="min-w-0">
            <p className="font-semibold wrap-anywhere">{selected.displayName || userContactText(selected, format)}</p>
            <StatusBadge tones={userStateTones} value={selected.state} />
            {selected.state === "PendingDeletion" && selected.deletionScheduledForUtc ? <InfoTip standalone className="ml-1"
              title={format.formatEnum("OrganizationUserState", selected.state)}
              text={t("users:detail.deletionWhy", { date: format.formatDate(selected.deletionScheduledForUtc) })} /> : null}
          </div>
        </div>
        <DetailGrid layout="summary" items={userDetails(selected, t)} />
        </>}
      </DialogBody>
      <DialogFooter><DialogClose asChild><Button type="button" className="min-h-11 max-md:w-full">{t("common:actions.close")}</Button></DialogClose></DialogFooter>
    </DialogContent>
  </Dialog>;
}
