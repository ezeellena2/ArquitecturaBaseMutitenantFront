import { validationConstraints } from "@/shared/api/generated/validation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Banner } from "@/shared/ui/Banner";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import type { AssistantConversationSummaryResponse } from "@/modules/assistant/api/types";
import { assistantConversationTitle } from "../lib/conversationTitle";

export interface ConversationDialogState {
  kind: "rename" | "delete"; conversation: AssistantConversationSummaryResponse; trigger: HTMLButtonElement | null;
  /** Al borrar: el servidor dijo, al abrir, que la conversación tiene una respuesta en curso. */
  activeTurn?: boolean;
}
interface ConversationDialogProps {
  value: ConversationDialogState; pending: boolean; error: string | null; onClose: () => void; onConfirm: (title: string) => void;
  /** Solo Empresa graba consultas: ahí el borrado nombra también los audios. */
  audio?: boolean;
}

export function ConversationDialog(props: ConversationDialogProps) {
  return props.value.kind === "rename" ? <RenameDialog {...props} /> : <DeleteDialog {...props} />;
}

function RenameDialog({ value, pending, error, onClose, onConfirm }: ConversationDialogProps) {
  const { t } = useTranslation("assistant");
  const restore = useRestoreFocusOnClose(true, value.trigger);
  const form = useForm({ resolver: zodResolver(z.object({ title: z.string().trim().min(1, t("history.nameRequired")).max(validationConstraints.UpdateAssistantConversationHttpRequest.title.maxLength, t("settings.validation.textLength")) })), defaultValues: { title: value.conversation.title ?? "" } });
  return <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}><DialogContent size="sm" aria-describedby={undefined} onCloseAutoFocus={restore}>
    <DialogHeader><DialogTitle>{t("history.renameTitle")}</DialogTitle></DialogHeader>
    <form onSubmit={form.handleSubmit(({ title }) => onConfirm(title))}>
      <DialogBody><FormField label={t("history.name")} required error={form.formState.errors.title?.message}><Input {...form.register("title")} maxLength={validationConstraints.UpdateAssistantConversationHttpRequest.title.maxLength} /></FormField>
        {error ? <p role="alert" className="text-[var(--peligro)]">{error}</p> : null}
      </DialogBody>
      <DialogFooter className="max-md:flex-col-reverse max-md:[&_button]:flex-none"><Button type="button" variant="outline" disabled={pending} onClick={onClose}>{t("cancel")}</Button>
        <Button type="submit" disabled={!form.formState.isDirty} pending={pending} pendingLabel={t("common:states.saving")}>{t("history.saveChanges")}</Button></DialogFooter>
    </form>
  </DialogContent></Dialog>;
}

/** F041: la conversación por su nombre, lo que se pierde y, si hay una respuesta en curso, que se cancela. */
function DeleteDialog({ value, pending, error, audio = false, onClose, onConfirm }: ConversationDialogProps) {
  const { t } = useTranslation("assistant");
  const { phone } = useAppChrome();
  return <ConfirmDialog open destructive title={t("history.deleteTitle")} onOpenChange={(open) => { if (!open) onClose(); }} returnFocusTo={value.trigger}
    banner={<DetailGrid phone={phone} items={[{ key: "title", label: t("history.deleteSubject"), value: assistantConversationTitle(value.conversation, t) }]} />}
    notice={<>
      <Banner tone="warning"><DialogDescription asChild><span>
        {t(audio ? "history.deleteBodyAudio" : "history.deleteBody")}{value.activeTurn ? <>{" "}{t("history.deleteActiveTurn")}</> : null}
      </span></DialogDescription></Banner>
      {error ? <FormError message={error} /> : null}
    </>}
    confirmLabel={t("history.delete")} pending={pending} pendingLabel={t("history.deleting")} onConfirm={() => onConfirm("")} />;
}
