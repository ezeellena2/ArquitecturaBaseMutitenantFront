import { File, Image, Mic, Video } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useRetryAfterCountdown } from "@/shared/api/useRetryAfterCountdown";
import { useFormat } from "@/shared/format/useFormat";
import { useFileUpload } from "@/shared/hooks/useFileUpload";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { openBlobUrl } from "@/shared/lib/saveFile";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FileSizeText } from "@/shared/ui/format/FileSizeText";
import { Textarea } from "@/shared/ui/textarea";
import { sendChatAttachment, type ChatsScope, type SendChatAttachmentInput } from "../api/chats";
import { chatAttachmentKind, maximumChatAttachmentBytes } from "../lib/chatAttachments";

const captionMaximumLength = 1024;
const kindIcons = { Image, Audio: Mic, Video, Document: File };

export function SendAttachmentDialog({ scope, conversationId, name, phone, file, returnFocusTo, disabledReason, onClose, onSent, onError }: {
  readonly scope: ChatsScope;
  readonly conversationId: string;
  readonly name: string;
  readonly phone: boolean;
  readonly file: File;
  readonly returnFocusTo: HTMLElement | null;
  readonly disabledReason?: string;
  readonly onClose: () => void;
  readonly onSent: () => void;
  readonly onError: (error: unknown) => void;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const mounted = useMountedRef();
  const retry = useRetryAfterCountdown();
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const [text, setText] = useState("");
  const previewRef = useRef<HTMLImageElement>(null);
  const kind = chatAttachmentKind(file);
  const limit = maximumChatAttachmentBytes[kind];
  const exceedsLimit = file.size > limit;
  const previewable = file.type === "image/jpeg" || file.type === "image/png";
  useEffect(() => {
    const image = previewRef.current;
    if (!previewable || !image) return;
    const preview = openBlobUrl(file);
    image.src = preview.url;
    return () => {
      image.removeAttribute("src");
      preview.release();
    };
  }, [file, previewable]);

  const upload = useFileUpload<SendChatAttachmentInput, Awaited<ReturnType<typeof sendChatAttachment>>>({
    maximumBytes: () => limit,
    send: (input, key, { signal, onProgress }) => sendChatAttachment(scope, conversationId, input, key, signal, onProgress)
      .catch((error: unknown) => {
        if (!signal.aborted) {
          retry.startFromError(error);
          onError(error);
        }
        throw error;
      }),
    sameOperation: (previous, next) => previous.text === next.text,
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (disabledReason || exceedsLimit || upload.isUploading || retry.isRunning) return;
    const result = await upload.start({ file, text: text.trim() || undefined });
    if (result && mounted.current) {
      onSent();
      onClose();
    }
  }

  const FileIcon = kindIcons[kind];
  const error = exceedsLimit ? t(`chats.attachments.tooLarge.${kind}`, {
    limit: format.formatFileSize(limit), size: format.formatFileSize(file.size),
  }) : upload.error ? apiErrorMessage(upload.error, t) : null;

  return <Dialog open onOpenChange={(open) => { if (!open && !upload.isUploading) onClose(); }}>
    <DialogContent aria-describedby={undefined} size="sm" onCloseAutoFocus={restoreFocus} showCloseButton={!upload.isUploading}>
      <DialogHeader><DialogTitle>{t(phone ? "chats.attachments.titlePhone" : "chats.attachments.title", { name })}</DialogTitle></DialogHeader>
      <form onSubmit={submit}>
        <DialogBody className="grid gap-3">
          {previewable ? <img ref={previewRef} alt="" className="max-h-40 max-w-full rounded-md object-contain" /> : null}
          <div className="flex min-w-0 items-center gap-2">
            <FileIcon aria-hidden="true" className="size-5 shrink-0 text-[var(--t3)]" />
            <span className="grid min-w-0 gap-0.5">
              <span className="[overflow-wrap:anywhere]">{file.name}</span>
              <FileSizeText value={file.size} className="text-start text-[var(--t3)]" />
            </span>
          </div>
          <FormError message={error && retry.label ? `${error} ${retry.label}` : error} />
          <label className="grid gap-1.5 font-medium">
            {t("chats.attachments.text")}
            <Textarea value={text} maxLength={captionMaximumLength} disabled={upload.isUploading}
              placeholder={t("chats.attachments.optional")} onChange={(event) => setText(event.target.value)} />
          </label>
          {upload.isUploading ? <progress className="w-full" max={1} value={upload.progress ?? undefined} aria-label={t("chats.attachments.uploadProgress")} /> : null}
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={upload.isUploading} onClick={onClose}>{t("common:actions.cancel")}</Button>
          <Button type="submit" disabled={exceedsLimit || retry.isRunning} disabledReason={disabledReason} pending={upload.isUploading}
            pendingLabel={t("chats.composer.sending")}>{t("chats.composer.send")}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
