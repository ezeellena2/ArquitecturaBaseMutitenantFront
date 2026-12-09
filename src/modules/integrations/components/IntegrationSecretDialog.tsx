import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { copyToClipboard } from "@/shared/lib/clipboard";
import { mainSiteUrl } from "@/tenancy/publicSite";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { DateText } from "@/shared/ui/format/DateText";
import { CopyIcon } from "@/shared/ui/icons";
import { toastError } from "@/shared/ui/sonner";
import type { IntegrationCredentialCreated } from "../api/credentials";

export function IntegrationSecretDialog({ credential, rotated = false, onClose, returnFocusTo }: {
  credential: IntegrationCredentialCreated;
  rotated?: boolean;
  onClose: () => void;
  returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation(["integrations", "common"]);
  const mounted = useMountedRef();
  const [copied, setCopied] = useState(false);
  const copyButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  async function copySecret() {
    const ok = await copyToClipboard(credential.secret);
    if (!mounted.current) return;
    if (ok) setCopied(true);
    else toastError(t("common:states.error"));
  }
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent showCloseButton={false} onCloseAutoFocus={restoreFocus}
      onOpenAutoFocus={(event) => { event.preventDefault(); copyButton.current?.focus(); }}>
      <DialogHeader><DialogTitle>{t(rotated ? "secret.rotatedTitle" : "secret.createdTitle", { name: credential.name })}</DialogTitle></DialogHeader>
      <DialogBody>
        <DialogDescription>{t(rotated ? "secret.rotatedNotice" : "secret.createdNotice")}</DialogDescription>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--borde)] p-3">
          <code className="min-w-0 [overflow-wrap:anywhere]">{credential.secret}</code>
          <Button ref={copyButton} variant="outline" type="button" onClick={() => { void copySecret(); }}><CopyIcon />{t("secret.copy")}</Button>
        </div>
        {copied ? <p role="status">{t("secret.copied")}</p> : null}
        <dl className="grid min-w-0 gap-2">
          <dt className="font-semibold">{t("secret.url")}</dt><dd><code className="[overflow-wrap:anywhere]">{mainSiteUrl("/mcp")}</code></dd>
          <dt className="font-semibold">{t("secret.header")}</dt><dd><code className="[overflow-wrap:anywhere]">{`Authorization: Bearer ${credential.secret}`}</code></dd>
          <dt className="font-semibold">{t("columns.expires")}</dt><dd><DateText value={credential.expiresAtUtc} /></dd>
        </dl>
      </DialogBody>
      <DialogFooter><Button type="button" onClick={onClose}>{t("common:actions.done")}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
