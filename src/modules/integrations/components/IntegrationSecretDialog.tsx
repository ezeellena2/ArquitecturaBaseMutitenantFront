import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import type { IntegrationCredentialCreated } from "../api/credentials";
import { IntegrationSecret } from "./IntegrationSecret";

/** Entrega el secreto al crearlo o rotarlo y devuelve el foco al cerrar la única vista que lo muestra. */
export function IntegrationSecretDialog({ credential, rotated = false, onClose, returnFocusTo, platform }: {
  platform?: boolean;
  credential: IntegrationCredentialCreated;
  rotated?: boolean;
  onClose: () => void;
  returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation(["integrations", "common"]);
  const { phone } = useAppChrome();
  const copyButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const title = rotated ? "secret.rotatedTitle" : phone ? "secret.createdTitlePhone" : "secret.createdTitle";
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent showCloseButton={false} className="md:max-w-[min(50rem,calc(100%-2rem))]" onCloseAutoFocus={restoreFocus}
      onOpenAutoFocus={(event) => { event.preventDefault(); copyButton.current?.focus(); }}>
      <DialogHeader><DialogTitle>{t(title, { name: credential.name })}</DialogTitle></DialogHeader>
      <DialogBody>
        <DialogDescription className="sr-only">{t(rotated ? "secret.rotatedNotice" : "secret.createdNotice")}</DialogDescription>
        <IntegrationSecret credential={credential} rotated={rotated} copyRef={copyButton} platform={platform} />
      </DialogBody>
      <DialogFooter><Button type="button" onClick={onClose}>{t("common:actions.done")}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
