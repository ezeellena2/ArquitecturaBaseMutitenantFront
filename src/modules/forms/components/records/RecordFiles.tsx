import { useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useBlobDownload } from "@/shared/hooks/useBlobDownload";
import type { PrivateFileSource } from "@/shared/hooks/usePrivateFile";
import { contentDispositionFileName } from "@/shared/lib/saveFile";
import { Button } from "@/shared/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { FileDownloadLink } from "@/shared/ui/FileDownloadLink";
import { FileThumbnail } from "@/shared/ui/FileThumbnail";
import { FileSizeText } from "@/shared/ui/format/FileSizeText";
import { ChevronDownIcon } from "@/shared/ui/icons";
import { PhotoViewer } from "@/shared/ui/PhotoViewer";
import { toastError } from "@/shared/ui/sonner";
import { fetchFormRecordFile, formRecordsByFormQueryRoot, type FormRecordScope } from "../../api/records";
import type { FormRecordFile } from "../../api/types";
import { FormRecordScopeContext } from "../../hooks/formRecordScope";
import { recordFileCount } from "../../lib/values";

export interface RecordFileLocation {
  readonly scopeKey: string;
  readonly formId: string;
  readonly recordId: string;
  readonly submittedAtUtc: string;
}

function recordFileSource(location: RecordFileLocation, fileId: string, variant: "content" | "thumbnail", scope: FormRecordScope): PrivateFileSource {
  const { scopeKey, formId, recordId } = location;
  return {
    queryKey: [...formRecordsByFormQueryRoot(formId, scope), "file", scopeKey, recordId, fileId, variant],
    load: (signal) => fetchFormRecordFile(formId, recordId, fileId, variant, signal, scope),
  };
}

export function RecordPhotos({ location, files, compact = false }: {
  readonly location: RecordFileLocation;
  readonly files: readonly FormRecordFile[];
  readonly compact?: boolean;
}) {
  const { t } = useTranslation("forms");
  const scope = useContext(FormRecordScopeContext);
  const format = useFormat();
  const [opened, setOpened] = useState<{ id: string; trigger: HTMLElement } | null>(null);
  const photos = files.filter((file) => file.kind === "Image").map((file) => ({
    id: file.id,
    name: file.name,
    size: file.size,
    submittedAtUtc: location.submittedAtUtc,
    content: recordFileSource(location, file.id, "content", scope),
    thumbnail: file.hasThumbnail ? recordFileSource(location, file.id, "thumbnail", scope) : undefined,
  }));

  return (
    <>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {(compact ? photos.slice(0, 1) : photos).map((photo) => (
          <button key={photo.id} type="button"
            aria-label={compact ? t("forms:records.files.viewPhotos") : t("forms:records.files.viewPhoto", { name: photo.name })}
            onClick={(event) => setOpened({ id: photo.id, trigger: event.currentTarget })}
            className="inline-flex rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]">
            <FileThumbnail source={photo.thumbnail} alt="" className={compact ? "size-7" : "size-14"} />
          </button>
        ))}
        {compact ? <span>{recordFileCount("Photo", files.length, format, t)}</span> : null}
      </div>
      <PhotoViewer photos={photos} selectedId={opened?.id ?? null} returnFocusTo={opened?.trigger}
        onClose={() => setOpened(null)} onSelect={(id) => setOpened((previous) => previous ? { ...previous, id } : null)} />
    </>
  );
}

export function RecordDocuments({ location, files }: {
  readonly location: RecordFileLocation;
  readonly files: readonly FormRecordFile[];
}) {
  const scope = useContext(FormRecordScopeContext);
  return (
    <ul className="flex min-w-0 flex-col gap-1 [&_button]:min-w-0 [&_button]:p-0 [&_button]:whitespace-normal [&_button]:[overflow-wrap:anywhere] [&_button]:text-start">
      {files.map((file) => (
        <li key={file.id} className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <FileDownloadLink source={recordFileSource(location, file.id, "content", scope)} fileName={file.name}>{file.name}</FileDownloadLink>
          <FileSizeText value={file.size} className="shrink-0 whitespace-nowrap text-[var(--t2)]" />
        </li>
      ))}
    </ul>
  );
}

export function RecordDownloadMenu({ location, files }: {
  readonly location: RecordFileLocation;
  readonly files: readonly FormRecordFile[];
}) {
  const scope = useContext(FormRecordScopeContext);
  const { t } = useTranslation(["forms", "common", "errors"]);
  const download = useBlobDownload(async (file: FormRecordFile, signal) => {
    const response = await fetchFormRecordFile(location.formId, location.recordId, file.id, "content", signal, scope);
    return {
      blob: await response.blob(),
      fileName: contentDispositionFileName(response.headers.get("content-disposition"), file.name),
    };
  });
  if (files.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" disabled={download.isPending}>
          {t("forms:recordDetail.download")} <ChevronDownIcon className="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label={t("forms:recordDetail.download")}
        className="max-w-[calc(100vw-2rem)]">
        {files.map((file) => (
          <DropdownMenuItem key={file.id} className="justify-between"
            onSelect={() => download.start(file, { onError: (error) => toastError(apiErrorMessage(error, t)) })}>
            <span className="min-w-0 [overflow-wrap:anywhere]">{file.name}</span>
            <FileSizeText value={file.size} className="shrink-0 whitespace-nowrap text-[var(--t2)]" />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
