import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { OperatorFromList, type OperatorAction } from "../components/OperatorActionDialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Contact, Mail, Pencil, Plus, Power, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { toastSuccess } from "@/shared/ui/sonner";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { usePermissions } from "@/auth/usePermissions";
import { apiErrorMessage, isStateConflict, toastActionError } from "@/shared/api/errorMessage";
import type { PlatformAccountDetailResponse, PlatformAccountKind, PlatformAccountResponse, PlatformAccountState } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useResourceAction } from "@/shared/hooks/useResourceAction";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { CloseIcon, LockIcon, LogOutIcon, RotateIcon } from "@/shared/ui/icons";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { invitationPerson, rememberUncertainDelivery, useResendInvitation } from "@/shared/hooks/useResendInvitation";
import { ResendInvitationDialog } from "@/shared/ui/InvitationDelivery";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import { accountCountsQueryKey, accountQueryKey, accountsQueryKey, accountsQueryRoot, fetchAccount, fetchAccountCounts, fetchAccounts, type AccountsQuery } from "../api/accounts";
import { resendOperatorInvitation } from "../api/operators";
import { accountLabel, accountPath, accountPhoneRow, accountRowLabel, accountSortColumns, accountSummary, createAccountColumns, isOperatorInvitation } from "../columns";
import { AccountDeletionDialog, AccountReasonDialog, RevokeInvitationDialog, type AccountConfirmation as Confirmation } from "../components/AccountDialogs";
import { InviteOperatorDialog } from "../components/InviteOperatorDialog";
import { accountStateConflictCodes } from "../errors";

const filterKeys = ["kind", "state"] as const;
const kinds: readonly (PlatformAccountKind | undefined)[] = [undefined, "Person", "Operator"];
const states: readonly (PlatformAccountState | undefined)[] = [undefined, "Active", "Invited", "InvitationExpired", "Suspended", "NeedsRecovery", "PendingDeletion", "Deleted"];

/** El hook vive por cuenta: Retry A funciona aunque otro envío haya retirado su observer. Si la invitación quedó «Sin
 * confirmar», reenviarla pide revisar con la persona antes (Cuentas-Base2, 0066 §4). */
function AccountActions({ account, self, canManage, canInvite, route, onConfirm, repeated, open, placeholder }: {
  repeated: boolean; placeholder: boolean; open: (account: PlatformAccountResponse, trigger: HTMLElement | null) => void;
  account: PlatformAccountResponse; self: boolean; canManage: boolean; canInvite: boolean; route: string; onConfirm: (confirmation: Confirmation) => void }) {
  const { t } = useTranslation("platformAccounts"); const client = useQueryClient(); const invitation = isOperatorInvitation(account);
  const operator = !self && canInvite && account.kind === "Operator" && !invitation && !["PendingDeletion", "Deleted"].includes(account.state);
  const [operation, setOperation] = useState<{ route: string; action: OperatorAction; trigger: HTMLElement | null } | null>(null);
  if (operation && (operation.route !== route || !operator || placeholder)) setOperation(null);
  const allowed = !self && canInvite && invitation && !placeholder;
  const label = accountRowLabel(account, t, repeated);
  const action = useResourceAction<{ id: string; name: string }>({
    isCurrent: () => allowed,
    onError: (error) => {
      toastActionError(error, t);
      if (isStateConflict(error, accountStateConflictCodes)) void client.invalidateQueries({ queryKey: accountsQueryRoot });
    },
  });
  const resend = useIdempotentMutation(action.guarded((operation, key: string) => resendOperatorInvitation(operation.id, key),
    (_response, operation) => { toastSuccess(t("messages.resent", { name: operation.name })); void client.invalidateQueries({ queryKey: accountsQueryRoot }); }),
    { meta: action.meta, sameOperation: (previous, next) => previous.id === next.id });
  const busy = action.isPending;
  const confirmResend = useResendInvitation(account.invitationDelivery,
    (settled) => resend.mutate({ id: account.id, name: label }, { onSettled: settled }));
  if (self || placeholder || account.state === "PendingDeletion" || account.state === "Deleted") return null;
  const confirm = (action: Confirmation["action"], trigger: HTMLElement | null) => onConfirm({ account: repeated ? { ...account, displayName: label } : account, action, trigger, route });
  return <><RowActions label={t("rowActions", { name: label })} title={label} pending={resend.isPending} actions={[
    { label: t("viewDelivery"), accessibleName: t("viewDelivery"), icon: Mail, hidden: !allowed || busy, onSelect: (trigger) => open(account, trigger) },
    { label: t("operator.change"), accessibleName: t("operator.change"), icon: Pencil, hidden: !operator, onSelect: (trigger) => setOperation({ route, action: "permissions", trigger }) },
    { label: t("operator.reset"), accessibleName: t("operator.reset"), icon: LockIcon, hidden: !operator, onSelect: (trigger) => setOperation({ route, action: "resetAuthenticator", trigger }) },
    { label: t("actions.resend"), accessibleName: t("actions.resend"), icon: RotateIcon, hidden: !canInvite || !invitation || busy, onSelect: confirmResend.start },
    { label: t("actions.revoke-sessions"), accessibleName: t("actions.revoke-sessions"), icon: LogOutIcon, hidden: !canManage || invitation, onSelect: (trigger) => confirm("revoke-sessions", trigger) },
    { label: t("actions.reactivate"), accessibleName: t("actions.reactivate"), icon: Power, hidden: !canManage || account.state !== "Suspended", onSelect: (trigger) => confirm("reactivate", trigger) },
    { label: t("actions.revoke"), accessibleName: t("actions.revoke"), icon: CloseIcon, destructive: true, hidden: !canInvite || !invitation || busy, onSelect: (trigger) => confirm("revoke", trigger) },
    { label: t("actions.suspend"), accessibleName: t("actions.suspend"), icon: Power, destructive: true, hidden: !canManage || !["Active", "NeedsRecovery"].includes(account.state), onSelect: (trigger) => confirm("suspend", trigger) },
    { label: t("operator.remove"), accessibleName: t("operator.remove"), icon: CloseIcon, hidden: !operator, destructive: true, onSelect: (trigger) => setOperation({ route, action: "removeOperator", trigger }) },
    { label: t("actions.deletion"), accessibleName: t("actions.deletion"), icon: Trash2, destructive: true, hidden: !canManage || invitation, onSelect: (trigger) => confirm("deletion", trigger) },
  ]} />
  {operator && operation ? <OperatorFromList {...operation} row={account} repeated={repeated} onClose={() => setOperation(null)} /> : null}
  <ResendInvitationDialog resend={confirmResend} name={label} person={invitationPerson(account.displayName)} channel="email" pending={resend.isPending} /></>;
}

export function AccountsPage() {
  const { t } = useTranslation(["platformAccounts", "common"]); const format = useFormat(); const client = useQueryClient(); const location = useLocation();
  const { data: currentUser } = useCurrentUser(); const { canPlatform } = usePermissions();
  const canManage = canPlatform("platform.accounts.manage"); const canInvite = canPlatform("platform.operators.manage");
  const { filters, pagination, query, result: accounts, paginationProps } = usePagedQuery({ filterKeys, defaultSort: "name",
    toQuery: (page, values): AccountsQuery => ({ ...page, kind: kinds.find((value) => value === values.kind), state: states.find((value) => value === values.state) }),
    queryKey: accountsQueryKey, queryFn: fetchAccounts, meta: { silent: true, blocksView: true } });
  // El resumen cuenta todo lo de la lista: los conteos se piden una vez, sin la búsqueda ni los filtros, porque los filtros
  // no llevan cantidades (143).
  const globalCounts = useQuery({ queryKey: accountCountsQueryKey({}), queryFn: () => fetchAccountCounts({}), meta: { silent: true } });
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const route = location.pathname + location.search;
  const context = JSON.stringify([currentUser?.id, canManage, canInvite]);
  const session = JSON.stringify([context, query.kind, query.state, pagination.search]);
  const rows = accounts.data?.items ?? [];
  const ready = accounts.isSuccess && !accounts.isPlaceholderData && Boolean(currentUser);
  const origin = useListOrigin(ready && !accounts.isFetching);
  const quick = useQuickDetail(context + route, accounts.isFetching);
  const selected = ready && rows.find((row) => row.id === quick.selection?.id);
  if (quick.selection && !selected) quick.close();
  const repeated = repeatedNames(rows, (row) => row.displayName);
  const view = { current: currentUser?.id, operators: query.kind === "Operator", repeated,
    open: (row: PlatformAccountResponse, trigger: HTMLElement | null) => {
      if (ready) quick.open(row.id, trigger, rows.indexOf(row));
    } };
  const [inviteRoute, setInviteRoute] = useState<string | null>(null); const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [dialogRoute, setDialogRoute] = useState(context + route);
  if (dialogRoute !== context + route) { setDialogRoute(context + route); setInviteRoute(null); setConfirmation(null); }
  if (inviteRoute && !canInvite) setInviteRoute(null);
  const invalidate = async () => client.invalidateQueries({ queryKey: accountsQueryRoot });
  const rowActions = (account: PlatformAccountResponse) => <AccountActions key={`${session}:${account.id}:${account.kind}:${account.state}`}
    repeated={repeated(account)} open={view.open} placeholder={!ready} account={account} route={route} self={currentUser?.id === account.id} canManage={canManage} canInvite={canInvite} onConfirm={setConfirmation} />;
  const columns: Column<PlatformAccountResponse>[] = [...createAccountColumns(t, view), { id: "actions", header: t("platformAccounts:columns.actions"), type: "actions", cell: rowActions }];
  const suspended = globalCounts.data?.states.find((item) => item.state === "Suspended")?.count ?? 0;
  const summary = globalCounts.data ? t("platformAccounts:summary", { total: format.formatInteger(globalCounts.data.total), suspended: format.formatInteger(suspended), count: suspended }) : globalCounts.isError ? null : undefined;
  const filtered = Boolean(pagination.search || query.kind || query.state);
  const currentTarget = accounts.data?.items.find((account) => account.id === confirmation?.account.id);
  const stateAllowsAction = currentTarget && !isOperatorInvitation(currentTarget) && !["PendingDeletion", "Deleted"].includes(currentTarget.state)
    && (confirmation?.action !== "suspend" || ["Active", "NeedsRecovery"].includes(currentTarget.state))
    && (confirmation?.action !== "reactivate" || currentTarget.state === "Suspended");
  const permitted = confirmation?.action === "revoke" ? canInvite && currentTarget && isOperatorInvitation(currentTarget) : canManage && stateAllowsAction;
  const activeConfirmation = ready && confirmation?.route === route && permitted && currentTarget?.id !== currentUser?.id ? confirmation : null;
  if (confirmation && !activeConfirmation) setConfirmation(null);
  const close = () => setConfirmation((current) => current === activeConfirmation ? null : current);
  const success = (detail: PlatformAccountDetailResponse | undefined) => {
    if (!activeConfirmation) return;
    const name = accountLabel(activeConfirmation.account, t); const action = activeConfirmation.action;
    if (action === "deletion") {
      if (detail) client.setQueryData(accountQueryKey(detail.id), detail);
      toastSuccess(t(detail?.deletion?.scheduledForUtc ? "platformAccounts:messages.deletion" : "platformAccounts:messages.deletedWithoutDate", { name, date: detail?.deletion?.scheduledForUtc ? format.formatDate(detail.deletion.scheduledForUtc) : "" }));
    } else toastSuccess(t(action === "revoke" ? "platformAccounts:messages.revoked" : `platformAccounts:messages.${action}`, { name }));
    void invalidate();
  };
  const invite = canInvite ? <Button type="button" variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] px-3 text-[var(--marca-tx)] max-md:px-2 max-md:text-xs" onClick={() => setInviteRoute(route)}>
    {!phone ? <Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} /> : null}{t("platformAccounts:invite.title")}
  </Button> : undefined;
  return <>
    <Page title={t("platformAccounts:title")} summary={summary} phoneSubtitle={t("platformAccounts:platform")} phoneBody="gray"
      cover={{ leading: <Contact className="size-5" />, phoneAction: invite }} actions={phone ? undefined : invite}>
      <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
        <FilterBar phoneTools="compact" className="rounded-none border-0 md:p-4" sort={{ columns: accountSortColumns(t), value: pagination.sort, onChange: pagination.setSort }} screen={t("platformAccounts:title")} label={t("platformAccounts:filters.label")} searchLabel={t("platformAccounts:filters.search")} searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch} clearLabel={t("common:actions.clear")} onClear={filters.clear}
          filters={[
            { key: "kind", label: t("platformAccounts:filters.kind"), menuLabel: t("platformAccounts:filters.kindMenu"), value: query.kind ?? "", active: query.kind !== undefined, onChange: (value) => filters.setFilter("kind", value === "all" ? undefined : value), options: kinds.map((value) => ({ value: value ?? "all", label: t(`platformAccounts:filters.kinds.${value ?? "all"}`) })) },
            { key: "state", label: t("platformAccounts:filters.state"), menuLabel: t("platformAccounts:filters.stateMenu"), value: query.state ?? "", active: query.state !== undefined, onChange: (value) => filters.setFilter("state", value === "all" ? undefined : value), options: states.map((value) => ({ value: value ?? "all", label: t(`platformAccounts:filters.states.${value ?? "all"}`) })) },
          ]} />
        <div className="md:px-4 md:pb-3 [&_tbody_tr]:h-14 [&_td]:shadow-none! [&_th]:shadow-none! [&_th]:bg-[var(--s2)]!">
          <DataTable preferList={narrow} columns={columns} rows={accounts.data?.items ?? []} rowKey={(account) => account.id} mobileRow={(account) => accountPhoneRow(account, t, rowActions(account), view)}
          isLoading={accounts.isPending} isFetching={accounts.isFetching} error={accounts.error ? apiErrorMessage(accounts.error, t) : undefined} failure={accounts.error} onRetry={() => { void accounts.refetch(); void globalCounts.refetch(); }}
          emptyTitle={t("platformAccounts:empty.filtered")} emptyAction={filtered ? <Button variant="outline" onClick={filters.clear}>{t("platformAccounts:empty.clear")}</Button> : undefined} sort={pagination.sort} onSortChange={pagination.setSort} />
          {paginationProps ? <Pagination {...paginationProps} /> : null}
        </div>
      </Surface>
    </Page>
    {quick.selection && selected ? <QuickDetail<PlatformAccountDetailResponse> selection={quick.selection} onClose={quick.close}
      title={t(selected.kind === "Operator" ? "platformAccounts:quickOperator" : "platformAccounts:quick")}
      fullRecord queryKey={accountQueryKey(selected.id)} load={(signal) => fetchAccount(selected.id, signal)}
      matches={(item) => item.id === selected.id} onMissing={invalidate}
      onRead={(item, at) => rememberUncertainDelivery<PlatformAccountResponse>(client, accountsQueryKey(query), item, at,
        (row) => row.id === item.id && isOperatorInvitation(row))}
      footer={(item) => <Button asChild variant="outline"><Link to={accountPath(item.id)} state={origin(item.id)}>{t("platformAccounts:openAccount")}</Link></Button>}>
      {(item) => accountSummary(item, t)}
    </QuickDetail> : null}
    {inviteRoute === route && canInvite ? <InviteOperatorDialog key={route} onClose={() => setInviteRoute(null)} onInvited={invalidate} /> : null}
    {activeConfirmation ? activeConfirmation.action === "revoke" ? <RevokeInvitationDialog key={activeConfirmation.account.id + activeConfirmation.action + route} confirmation={activeConfirmation} onClose={close} onSuccess={() => success(undefined)} />
      : activeConfirmation.action === "deletion" ? <AccountDeletionDialog key={activeConfirmation.account.id + activeConfirmation.action + route} confirmation={activeConfirmation} onClose={close} onSuccess={success} />
        : <AccountReasonDialog key={activeConfirmation.account.id + activeConfirmation.action + route} confirmation={activeConfirmation} onClose={close} onSuccess={success} /> : null}
  </>;
}
