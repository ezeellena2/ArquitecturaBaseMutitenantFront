import { useCallback, useEffect, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { usePrivateFile, type FilePreviewSource, type PrivateFileSource } from "@/shared/hooks/usePrivateFile";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "./button";
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from "./dialog";
import { FileDownloadLink } from "./FileDownloadLink";
import { FileThumbnail } from "./FileThumbnail";
import { DateText } from "./format/DateText";
import { FileSizeText } from "./format/FileSizeText";
import { IconButton } from "./IconButton";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from "./icons";
import { Spinner } from "./Spinner";

type PhotoDate =
  | { readonly submittedAtUtc: string | null }
  | { readonly messageCreatedAtUtc: string | null }
  | { readonly takenAtUtc: string | null };

export type ViewerPhoto<TSource extends FilePreviewSource = PrivateFileSource> = PhotoDate & {
  readonly id: string;
  readonly name: string;
  readonly size: number | null;
  readonly content: TSource;
  readonly thumbnail?: TSource;
};

interface PhotoViewerProps {
  readonly photos: readonly ViewerPhoto<FilePreviewSource>[];
  readonly selectedId: string | null;
  readonly onSelect: (id: string) => void;
  readonly onClose: () => void;
  readonly returnFocusTo?: HTMLElement | null;
  readonly title?: string;
}

function isForbidden(error: unknown) {
  return error instanceof ApiError && error.status === 403;
}

function isOriginalUnavailable(error: unknown) {
  // La API puede ocultar una pérdida de acceso como si el archivo no existiera.
  return isForbidden(error) || isNotFoundError(error);
}

function PrivatePhoto({ photo, onError }: { photo: ViewerPhoto<FilePreviewSource>; onError: (error: unknown) => void }) {
  const { t } = useTranslation();
  const { available, elementRef, error, retry } = usePrivateFile(photo.content, { recheckOnFocus: true });
  useEffect(() => { if (error) onError(error); }, [error, onError]);
  if (isOriginalUnavailable(error)) return null;
  if (error) return (
    <div className="flex flex-col items-center gap-3 px-12 text-center text-[var(--superficie)]">
      <p role="alert">{apiErrorMessage(error, t)}</p>
      <Button type="button" variant="outline" onClick={() => void retry()}>{t("actions.retry")}</Button>
    </div>
  );
  return available
    ? <img ref={elementRef} alt={photo.name} className="max-h-full max-w-full rounded object-contain" />
    : <Spinner />;
}

/** Visor del archivo original autorizado. Las miniaturas no descargan el original. */
export function PhotoViewer({ photos, selectedId, onSelect, onClose, returnFocusTo, title }: PhotoViewerProps) {
  const { t } = useTranslation();
  const index = photos.findIndex((photo) => photo.id === selectedId);
  const photo = photos[index];
  const restoreFocus = useRestoreFocusOnClose(!!photo, returnFocusTo);
  const closeIfForbidden = useCallback((error: unknown) => {
    if (isForbidden(error)) onClose();
  }, [onClose]);
  const closeIfOriginalUnavailable = useCallback((error: unknown) => {
    if (isOriginalUnavailable(error)) onClose();
  }, [onClose]);
  if (!photo) return null;

  const date = "submittedAtUtc" in photo
    ? { label: t("files.responseDate"), value: photo.submittedAtUtc }
    : "messageCreatedAtUtc" in photo
      ? { label: t("files.messageDate"), value: photo.messageCreatedAtUtc }
      : { label: t("files.date"), value: photo.takenAtUtc };

  const step = (offset: number) => {
    const next = photos[index + offset];
    if (next) onSelect(next.id);
  };
  const navigate = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        aria-describedby={undefined} showCloseButton={false} onCloseAutoFocus={restoreFocus} onKeyDown={navigate}
        className="grid-rows-[auto_minmax(8rem,1fr)_auto_auto] max-md:inset-0 max-md:h-dvh max-md:max-h-none max-md:rounded-none max-md:bg-[var(--visor-fondo)] max-md:pt-[env(safe-area-inset-top)] max-md:text-[var(--superficie)] md:w-[calc(100%_-_2rem)] md:max-w-250 [&>[data-slot=dialog-handle]]:hidden"
      >
        <DialogHeader className="flex-row items-center justify-between gap-3 px-4 py-2 max-md:min-h-14">
          <div className="min-w-0">
            <DialogTitle className="wrap-anywhere max-md:text-[var(--superficie)]">{title ?? t("files.viewer")}</DialogTitle>
            <p aria-live="polite" className="text-sm md:text-[var(--t2)]">
              {t("files.position", { current: index + 1, total: photos.length })}
            </p>
          </div>
          <DialogClose asChild>
            <IconButton label={t("actions.close")} className="max-md:size-11 max-md:text-[var(--superficie)] max-md:hover:text-[var(--t1)]">
              <CloseIcon aria-hidden="true" />
            </IconButton>
          </DialogClose>
        </DialogHeader>
        <div className="relative flex min-h-32 items-center justify-center px-4 py-3 md:h-[min(29.375rem,58dvh)] md:bg-[var(--visor-foto)] md:px-16">
          <PrivatePhoto key={photo.id} photo={photo} onError={closeIfOriginalUnavailable} />
          {photos.length > 1 && <>
            <IconButton label={t("files.previous")} disabled={index === 0} onClick={() => step(-1)}
              className="absolute left-4 size-10 rounded-full bg-[var(--superficie)] text-[var(--t1)] max-md:hidden">
              <ChevronLeftIcon aria-hidden="true" />
            </IconButton>
            <IconButton label={t("files.next")} disabled={index === photos.length - 1} onClick={() => step(1)}
              className="absolute right-4 size-10 rounded-full bg-[var(--superficie)] text-[var(--t1)] max-md:hidden">
              <ChevronRightIcon aria-hidden="true" />
            </IconButton>
          </>}
        </div>
        {photos.length > 1 &&
          <div className="flex justify-center overflow-x-auto border-b border-[var(--borde)] px-2 py-3 max-md:border-[var(--superficie)]/15">
            <div className="flex min-w-0 gap-2">
              {photos.map((item) => <IconButton key={item.id}
                label={t("files.show", { name: item.name })} aria-pressed={item.id === photo.id}
                onClick={() => onSelect(item.id)}
                className="size-12 overflow-hidden aria-pressed:ring-2 aria-pressed:ring-[var(--marca)] max-md:aria-pressed:ring-[var(--superficie)]">
                <FileThumbnail source={item.thumbnail} alt="" onError={closeIfForbidden} />
              </IconButton>)}
            </div>
          </div>}
        <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 max-md:border-t max-md:border-[var(--superficie)]/15 max-md:pb-[max(1rem,env(safe-area-inset-bottom))] md:px-5">
          <div className="min-w-0 flex-1 wrap-anywhere">
            <p className="font-semibold">{photo.name}</p>
            <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm max-md:opacity-85 md:text-[var(--t2)]">
              <div className="inline-flex gap-1"><dt>{t("files.size")}</dt><dd><FileSizeText value={photo.size} /></dd></div>
              {"load" in photo.content && date.value && (
                <div className="inline-flex flex-wrap gap-x-1">
                  <dt>{date.label}</dt>
                  <dd><DateText value={date.value} kind="dateTime" /></dd>
                </div>
              )}
            </dl>
          </div>
          {"load" in photo.content && <FileDownloadLink key={photo.id} source={photo.content} fileName={photo.name}
            appearance="button" onError={closeIfOriginalUnavailable} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
