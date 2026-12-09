import { useState } from "react";
import { useTranslation } from "react-i18next";
import { fetchFormRecordFile } from "@/shared/api/recordFiles";
import { useFormat } from "@/shared/format/useFormat";
import type { PrivateFileSource } from "@/shared/hooks/usePrivateFile";
import { Button } from "@/shared/ui/button";
import { FileDownloadLink } from "@/shared/ui/FileDownloadLink";
import { FileThumbnail } from "@/shared/ui/FileThumbnail";
import { FileSizeText } from "@/shared/ui/format/FileSizeText";
import { PhotoViewer, type ViewerPhoto } from "@/shared/ui/PhotoViewer";
import type { WhatsAppChatMessageFormResponse } from "../../api/types";
import { countOf } from "../../lib/values";

export type FormResponseFile = NonNullable<WhatsAppChatMessageFormResponse["files"]>[number];

const visiblePhotosLimit = 4;
const photoButtonClass = "size-11 overflow-hidden border border-[var(--borde2)] p-0";

export function FormResponseFiles({ files, formId, recordId, createdAtUtc, title }: {
  files: readonly FormResponseFile[];
  formId: string;
  recordId: string;
  createdAtUtc: string;
  title: string;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const [opened, setOpened] = useState<{ id: string; trigger: HTMLElement }>();
  const sourceOf = (fileId: string, variant: "thumbnail" | "content"): PrivateFileSource => ({
    queryKey: ["private-files", "form-record", formId, recordId, fileId, variant],
    load: (signal) => fetchFormRecordFile(formId, recordId, fileId, variant, signal),
  });
  const photos: ViewerPhoto[] = files.filter((file) => file.kind === "Image").map((file) => ({
    id: file.id,
    name: file.name,
    size: file.size,
    takenAtUtc: createdAtUtc,
    content: sourceOf(file.id, "content"),
    thumbnail: file.hasThumbnail ? sourceOf(file.id, "thumbnail") : undefined,
  }));
  const firstPhoto = photos.at(0);
  const hiddenCount = photos.length - visiblePhotosLimit;

  return (
    <div className="flex flex-col gap-1.5">
      {firstPhoto ? (
        <div className="flex flex-wrap gap-1">
          {photos.slice(0, visiblePhotosLimit).map((photo, index) => (
            <Button key={photo.id} type="button" variant="outline" className={photoButtonClass}
              aria-label={t("chats.formCard.viewPhoto", {
                index: format.formatInteger(index + 1), total: format.formatInteger(photos.length),
              })}
              onClick={(event) => setOpened({ id: photo.id, trigger: event.currentTarget })}>
              <FileThumbnail source={photo.thumbnail} alt="" className="size-full rounded-none" />
            </Button>
          ))}
          {hiddenCount > 0 ? (
            <Button type="button" variant="outline" className={photoButtonClass}
              aria-label={t("chats.formCard.viewPhotos", countOf(format, photos.length))}
              onClick={(event) => setOpened({ id: firstPhoto.id, trigger: event.currentTarget })}>
              {t("chats.formCard.morePhotos", { n: format.formatInteger(hiddenCount) })}
            </Button>
          ) : null}
        </div>
      ) : null}
      {files.filter((file) => file.kind === "Document").map((file) => {
        const extension = /\.([a-z0-9]{1,6})$/i.exec(file.name)?.[1]?.toUpperCase();
        return (
          <FileDownloadLink key={file.id} source={sourceOf(file.id, "content")} fileName={file.name} appearance="link">
            <span className="flex min-w-0 max-w-full flex-wrap items-center gap-x-1.5 whitespace-normal">
              {extension ? <span className="shrink-0 rounded border border-[var(--borde2)] bg-[var(--s2)] px-1 text-[0.625rem] text-[var(--t2)]">{extension}</span> : null}
              <span className="min-w-0 max-w-full [overflow-wrap:anywhere]">{file.name}</span>
              <FileSizeText value={file.size} className="shrink-0 text-[0.75rem] text-[var(--t2)]" />
            </span>
          </FileDownloadLink>
        );
      })}
      <PhotoViewer photos={photos} selectedId={opened?.id ?? null} returnFocusTo={opened?.trigger} title={title}
        onSelect={(id) => setOpened((current) => current && { ...current, id })} onClose={() => setOpened(undefined)} />
    </div>
  );
}
