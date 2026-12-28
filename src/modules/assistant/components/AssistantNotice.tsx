import { useTranslation } from "react-i18next";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Button } from "@/shared/ui/button";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";

/** Explica el uso de la IA antes de la primera consulta y permite cerrar el aviso sin aceptar. */
export function AssistantNotice({ pending, error, onAccept, onPrivacy, onClose }: {
  pending: boolean;
  error: string | null;
  onAccept: () => void;
  onPrivacy: () => void;
  onClose?: () => void;
}) {
  const { t } = useTranslation("assistant");
  const restore = useRestoreFocusOnClose();
  return <Dialog open onOpenChange={(open) => { if (!open) onClose?.(); }}>
    <DialogContent size="sm" showCloseButton={!!onClose} onEscapeKeyDown={(e) => { if (!onClose) e.preventDefault(); }} onCloseAutoFocus={restore}>
      <DialogHeader><DialogTitle>{t("notice.title")}</DialogTitle></DialogHeader>
      <DialogBody><DialogDescription>{t("notice.body")}</DialogDescription>{error ? <p role="alert">{error}</p> : null}</DialogBody>
      <DialogFooter className="max-md:flex-col-reverse max-md:[&_button]:flex-none"><Button variant="outline" onClick={onPrivacy}>{t("notice.privacy")}</Button><Button pending={pending} pendingLabel={t("common:states.saving")} onClick={onAccept}>{t("notice.accept")}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
