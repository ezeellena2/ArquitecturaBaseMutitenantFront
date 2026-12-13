import { useTranslation } from "react-i18next";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormPreviewSheet } from "../components/FormPreviewPhone";
import { ProposalPreviewBody } from "./ProposalPreviewBody";
import { draftFromProposalPreview, type ProposalPreview } from "./proposalPreview";

export function ProposalPreviewDialog({ preview, form, onApply, onClose }: {
  preview: ProposalPreview;
  form: boolean;
  onApply?: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const restoreFocus = useRestoreFocusOnClose();
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent aria-describedby={undefined} showCloseButton={false} onCloseAutoFocus={restoreFocus}>
      <DialogHeader><DialogTitle>{t("forms:authoring.previewTitle", { name: preview.name })}</DialogTitle></DialogHeader>
      <DialogBody>{form ? <FormPreviewSheet draft={draftFromProposalPreview(preview)} />
        : <ProposalPreviewBody preview={preview} />}</DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>{t("common:actions.close")}</Button>
        {onApply ? <Button type="button" onClick={onApply}>{t("forms:authoring.createDraft")}</Button> : null}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
