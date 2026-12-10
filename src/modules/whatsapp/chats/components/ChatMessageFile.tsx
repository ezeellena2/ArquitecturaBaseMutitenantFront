import { FileText, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { usePrivateFile, type PrivateFileSource } from "@/shared/hooks/usePrivateFile";
import { Button } from "@/shared/ui/button";
import { FileDownloadLink } from "@/shared/ui/FileDownloadLink";
import { FileThumbnail } from "@/shared/ui/FileThumbnail";
import { FileSizeText } from "@/shared/ui/format/FileSizeText";
import { PhotoViewer } from "@/shared/ui/PhotoViewer";
import type { WhatsAppChatFileResponse } from "../../api/types";
import { chatFileSource, type ChatFileLocation } from "../lib/chatAttachments";

export function ChatMessageFile({ file, location, sentAt, outbound }: {
  readonly file: WhatsAppChatFileResponse;
  readonly location: ChatFileLocation;
  readonly sentAt: string;
  readonly outbound: boolean;
}) {
  const { t } = useTranslation("whatsapp");
  if (file.state === "Skipped") return <span>{t("chats.thread.media.Document")}</span>;
  if (file.state === "Failed" && !outbound) return <span className="text-[var(--peligro-tx)]">{t(`chats.attachments.failed.${file.kind}`)}</span>;
  if (file.state !== "Stored") return <span>{outbound ? file.name || t(`chats.attachments.kind.${file.kind}`) : t(`chats.attachments.receiving.${file.kind}`)}</span>;

  const content = chatFileSource(location, file.id, "content");
  const name = file.name || t(`chats.attachments.kind.${file.kind}`);
  if (file.kind === "Image") {
    const thumbnail = file.hasThumbnail ? chatFileSource(location, file.id, "thumbnail") : undefined;
    return <ChatPhoto name={name} id={file.id} size={file.size ?? null} takenAtUtc={sentAt} content={content} thumbnail={thumbnail} />;
  }
  if (file.kind === "Audio" || file.kind === "Video") {
    return <ChatRecording kind={file.kind} size={file.size} source={content} />;
  }
  return <div className="flex min-w-0 items-center gap-2">
    <FileText aria-hidden="true" className="size-4 shrink-0 text-[var(--t3)]" />
    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{name}
      {file.size != null ? <>{" · "}<FileSizeText value={file.size} className="text-[var(--t3)]" /></> : null}
    </span>
    <FileDownloadLink source={content} fileName={name} appearance="icon" />
  </div>;
}

function ChatPhoto({ id, name, size, takenAtUtc, content, thumbnail }: {
  readonly id: string; readonly name: string; readonly size: number | null; readonly takenAtUtc: string;
  readonly content: PrivateFileSource; readonly thumbnail?: PrivateFileSource;
}) {
  const { t } = useTranslation("whatsapp");
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  return <>
    <Button type="button" variant="icon" aria-label={t("chats.attachments.viewPhoto", { name })}
      className="h-auto max-w-full self-start p-0" onClick={(event) => setTrigger(event.currentTarget)}>
      <FileThumbnail source={thumbnail} alt="" className="h-32 w-45 max-w-full" />
    </Button>
    {trigger ? <PhotoViewer photos={[{ id, name, size, takenAtUtc, content, thumbnail }]} selectedId={id}
      onSelect={() => {}} onClose={() => setTrigger(null)} returnFocusTo={trigger} /> : null}
  </>;
}

function ChatRecording({ kind, size, source }: {
  readonly kind: "Audio" | "Video"; readonly size?: number | null; readonly source: PrivateFileSource;
}) {
  const { t } = useTranslation("whatsapp");
  const [open, setOpen] = useState(false);
  const label = t(`chats.attachments.kind.${kind}`);
  return <div className="grid gap-1">
    <span className="flex min-w-0 items-center gap-2">
      {!open ? <Button type="button" size="icon" variant="outline" className="size-11 shrink-0 md:size-8"
        aria-label={t(`chats.attachments.play.${kind}`)} onClick={() => setOpen(true)}>
        <Play aria-hidden="true" />
      </Button> : null}
      <span>{label}{size != null ? <>{" · "}<FileSizeText value={size} className="text-[var(--t3)]" /></> : null}</span>
    </span>
    {open ? <RecordingPlayer kind={kind} source={source} label={label} /> : null}
  </div>;
}

function RecordingPlayer({ kind, source, label }: {
  readonly kind: "Audio" | "Video"; readonly source: PrivateFileSource; readonly label: string;
}) {
  const { t } = useTranslation();
  const { available, elementRef, error, retry } = usePrivateFile<HTMLMediaElement>(source, { recheckOnFocus: true });
  useEffect(() => { if (available) elementRef.current?.focus(); }, [available, elementRef]);
  if (error) return <span className="grid gap-1 text-[var(--peligro-tx)]">
    <span role="alert">{apiErrorMessage(error, t)}</span>
    <Button type="button" variant="link" onClick={() => { void retry(); }}>{t("actions.retry")}</Button>
  </span>;
  if (!available) return <span role="status">{t("states.loading")}</span>;
  const bindPlayer = (element: HTMLMediaElement | null) => { elementRef.current = element; };
  return kind === "Audio"
    ? <audio ref={bindPlayer} controls autoPlay aria-label={label} className="w-64 max-w-full" />
    : <video ref={bindPlayer} controls autoPlay playsInline aria-label={label} className="w-64 max-w-full rounded-md" />;
}
