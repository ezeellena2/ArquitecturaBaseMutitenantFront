import { useMutation, useQueryClient } from "@tanstack/react-query";
import { History } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { apiErrorMessage, isPermissionLossError, isStateConflict } from "@/shared/api/errorMessage";
import { useRetryAfterCountdown } from "@/shared/api/useRetryAfterCountdown";
import { useDialogFailure } from "@/shared/hooks/useDialogFailure";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { DateText } from "@/shared/ui/format/DateText";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Textarea } from "@/shared/ui/textarea";
import { adoptRotatedCredential, credentialsKey, revokeIntegrationCredential, rotateIntegrationCredential, type IntegrationCredentialCreated, type IntegrationScope } from "../api/credentials";
import { credentialReasonLength, defaultExpiration } from "../lib/credentialForm";
import { useIssueIntegrationCredential } from "../lib/useIssueIntegrationCredential";
import type { CredentialAction } from "../lib/useCredentialRowActions";
import { IntegrationExpiryPicker } from "./IntegrationExpiryPicker";

const conflicts = ["Integrations.Credential.AlreadyRevoked", "Integrations.ModuleDisabled"] as const;

export function IntegrationCredentialActions({ action, scope, onClose, onSecret, onRevoked }: {
  action: CredentialAction;
  scope?: IntegrationScope;
  onClose: (conflicted: boolean) => void;
  onSecret: (credential: IntegrationCredentialCreated) => void;
  onRevoked: () => void;
}) {
  const { t } = useTranslation(["integrations", "common"]);
  const { row, kind, trigger } = action;
  const client = useQueryClient();
  const rotating = kind === "rotate";
  const [duration, setDuration] = useState<typeof defaultExpiration | 30 | 180 | 365>(defaultExpiration);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string>();
  const dialog = useDialogFailure(onClose, credentialsKey(scope), conflicts, { notFound: true });
  const limit = useRetryAfterCountdown();
  const mounted = useMountedRef();
  const restoreFocus = useRestoreFocusOnClose(true, trigger);
  const cancel = useRef<HTMLButtonElement>(null);
  const rotate = useIssueIntegrationCredential(({ reason, expiresInDays }: { reason: string; expiresInDays: number }, key) =>
    rotateIntegrationCredential(row.id, { expiresInDays, version: row.version }, key, scope, reason));
  const revoke = useMutation({ mutationFn: (reason: string) => revokeIntegrationCredential(row.id, { version: row.version }, scope, reason), meta: { handlesError: true } });
  const pending = rotate.isPending || revoke.isPending;
  const conflict = isStateConflict(dialog.failure, conflicts);

  async function confirm() {
    if (pending || conflict || limit.isRunning) return;
    const cleanReason = reason.trim();
    if (scope && !cleanReason) { setReasonError(t("form.reasonRequired")); return; }
    try {
      if (rotating) {
        const issued = await rotate.issue({ expiresInDays: duration, reason: cleanReason });
        if (issued) { adoptRotatedCredential(client, issued, scope); dialog.closeSucceeded(); onSecret(issued); }
      } else {
        await revoke.mutateAsync(cleanReason);
        if (mounted.current) { dialog.closeSucceeded(); onRevoked(); }
      }
    } catch (error) {
      if (!mounted.current) return;
      limit.startFromError(error);
      if (isPermissionLossError(error)) void client.invalidateQueries({ queryKey: currentUserQueryKey });
      const reasonFailure = error instanceof ApiError ? error.errors?.reason?.[0] : undefined;
      if (scope && reasonFailure) setReasonError(reasonFailure);
      else dialog.fail(error);
    }
  }

  const message = conflict && dialog.failure instanceof ApiError && dialog.failure.code !== "Integrations.ModuleDisabled"
    ? t(dialog.failure.code === "Integrations.Credential.AlreadyRevoked" ? "revoke.alreadyRevoked" : `${kind}.conflict`, { name: row.name })
    : dialog.failure === undefined ? null : apiErrorMessage(dialog.failure, t);
  return <Dialog open onOpenChange={(open) => { if (!open && !pending) dialog.close(); }}>
    <DialogContent size="sm" showCloseButton={false} onCloseAutoFocus={restoreFocus}
      onOpenAutoFocus={(event) => { event.preventDefault(); cancel.current?.focus(); }}>
      <DialogHeader><DialogTitle>{t(`${kind}.title`, { name: row.name })}</DialogTitle></DialogHeader>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void confirm(); }} className="flex min-h-0 flex-col">
        <DialogBody>
          {rotating ? <>
            <DetailGrid layout="summary" className="border-t-0" items={[
              { key: "name", label: t("form.integration"), value: row.name },
              { key: "expires", label: t(row.status === "expired" ? "rotate.expired" : "columns.expires"), value: <DateText value={row.expiresAtUtc} /> },
            ]} />
            <IntegrationExpiryPicker value={duration} onChange={setDuration} disabled={pending || conflict} />
          </> : null}
          <DialogDescription asChild><div><Banner tone="warning">{t(`${kind}.notice`)}</Banner></div></DialogDescription>
          {rotating ? null : <p className="flex items-start gap-2.5 rounded-[0.625rem] border border-[var(--borde)] p-3 text-[0.8125rem] text-[var(--t2)]">
            <History aria-hidden="true" className="size-4.5 shrink-0 text-[var(--marca-tx)]" />{t("revoke.comments")}
          </p>}
          {scope ? <FormField label={t("form.reason")} required error={reasonError}>
            <Textarea value={reason} disabled={pending || conflict} maxLength={credentialReasonLength} onChange={(event) => { setReason(event.currentTarget.value); setReasonError(undefined); }} />
          </FormField> : null}
          <FormError message={message} />
        </DialogBody>
        <DialogFooter>
          <Button ref={cancel} type="button" variant="outline" disabled={pending} onClick={dialog.close}>{t("common:actions.cancel")}</Button>
          <Button type="submit" variant={rotating ? "default" : "destructive"} disabled={limit.isRunning} disabledReason={conflict ? message ?? undefined : undefined} pending={pending}>{limit.label ?? t(`${kind}.confirm`)}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
