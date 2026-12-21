import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { platformAuditQueryRoot } from "@/shared/api/resourceOptions";
import type { PlatformAccountDetailResponse, PlatformAccountResponse, VersionResponse } from "@/shared/api/types";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { toastSuccess } from "@/shared/ui/sonner";
import { accountsQueryRoot, fetchAccount } from "../api/accounts";
import { accountLabel, accountRowLabel } from "../columns";
import { OperatorPermissionsDialog } from "./OperatorPermissionsDialog";
import { ResetAuthenticatorDialog } from "./ResetAuthenticatorDialog";
import { RemoveOperatorDialog } from "./RemoveOperatorDialog";

export type OperatorAction = "permissions" | "removeOperator" | "resetAuthenticator";

interface ActionProps {
  action: OperatorAction;
  trigger: HTMLElement | null;
  onClose: (conflicted: boolean) => void;
}

/** Una sola gestión de permisos y autenticador desde la ficha y la lista. */
export function OperatorActionDialog({ account: opening, action, trigger, onClose, onWrite, onRemoved }: ActionProps & {
  account: PlatformAccountDetailResponse;
  onWrite?: (response: VersionResponse, permissions: string[]) => void;
  onRemoved?: () => void;
}) {
  const { t } = useTranslation("platformAccounts");
  const active = useMountedRef();
  const client = useQueryClient();
  // La relectura no cambia la versión ni los permisos sobre los que se abrió la confirmación.
  const [account] = useState(opening);
  const name = accountLabel(account, t);
  const success = (message: string) => {
    toastSuccess(message);
    void client.invalidateQueries({ queryKey: accountsQueryRoot });
  };
  const dialog = { account, returnFocusTo: trigger, onClose };
  if (action === "permissions") return <OperatorPermissionsDialog {...dialog} onSaved={(response, permissions) => {
    if (!active.current) return;
    onWrite?.(response, permissions);
    success(t("operator.saved", { name }));
  }} />;
  if (action === "removeOperator") return <RemoveOperatorDialog {...dialog} onRemoved={() => {
    if (!active.current) return;
    success(t("operator.removed", { name }));
    onRemoved?.();
  }} />;
  return <ResetAuthenticatorDialog {...dialog} onReset={(response) => {
    if (!active.current) return;
    onWrite?.(response, account.operatorPermissions ?? []);
    success(t("operator.resetDone", { name }));
    void client.invalidateQueries({ queryKey: platformAuditQueryRoot });
  }} />;
}

/** La lista carece de versión. El diálogo se inicia recién con la asignación de esta apertura. */
export function OperatorFromList({ row, repeated, ...props }: ActionProps & { row: PlatformAccountResponse; repeated: boolean }) {
  const { t } = useTranslation(["platformAccounts", "common"]);
  const client = useQueryClient();
  const restore = useRestoreFocusOnClose(true, props.trigger);
  const request = useQuery({
    queryKey: [...accountsQueryRoot, "operatorAction", row.id, props.action],
    queryFn: ({ signal }) => fetchAccount(row.id, signal),
    gcTime: 0, refetchOnMount: "always", refetchOnWindowFocus: false, retry: false,
    meta: { silent: true, blocksView: true, refreshesScreenOnForbidden: true },
  });
  const item = request.isFetchedAfterMount && request.isSuccess ? request.data : undefined;
  if (item && item.id === row.id && item.kind === "Operator" && row.state === item.state && item.operatorVersion != null) {
    return <OperatorActionDialog key={row.id + props.action} {...props} account={repeated ? { ...item, displayName: accountRowLabel(item, t, true) } : item} />;
  }
  const close = () => {
    if (!request.isPending) void client.invalidateQueries({ queryKey: [...accountsQueryRoot, "paged"] });
    props.onClose(false);
  };
  return <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent size="sm" aria-describedby={undefined} onCloseAutoFocus={restore}>
      <DialogHeader><DialogTitle>{accountRowLabel(row, t, repeated)}</DialogTitle></DialogHeader>
      <DialogBody>{request.isPending ? <p role="status">{t("common:states.loading")}</p>
        : <FormError message={request.error ? apiErrorMessage(request.error, t) : t("platformAccounts:operatorChanged")} />}</DialogBody>
      <DialogFooter><Button type="button" variant="outline" onClick={close}>{t("common:actions.cancel")}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
