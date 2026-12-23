import { useQuery } from "@tanstack/react-query";
import { Download, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { useBlobDownload } from "@/shared/hooks/useBlobDownload";
import { usePrivateFile } from "@/shared/hooks/usePrivateFile";
import { now } from "@/shared/time/serverClock";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { IconButton } from "@/shared/ui/IconButton";
import { PdfViewer } from "@/shared/ui/PdfViewer";
import { documentDetailKey, fetchDocumentContent } from "../api";
import { documentDeadline } from "../lib/documentDeadline";
import type { FormDocumentRow } from "../types";

function DocumentImage({ blob, name }: { blob: Blob; name: string }) {
  const { t } = useTranslation(["forms", "common"]);
  const { elementRef } = usePrivateFile(blob);
  const [decoded, setDecoded] = useState<{ blob: Blob; state: "ready" | "failed" }>();
  const state = decoded?.blob === blob ? decoded.state : undefined;
  return <>
    {state === "failed" ? <p role="status">{t("forms:documents.previewUnavailable")}</p>
      : !state && <p role="status">{t("common:states.loading")}</p>}
    <img ref={elementRef} alt={name} hidden={state !== "ready"} className="mx-auto h-auto max-w-full"
      onLoad={() => setDecoded({ blob, state: "ready" })} onError={() => setDecoded({ blob, state: "failed" })} />
  </>;
}

export function DocumentPreview({ scope, document, reload }: { scope: string; document: FormDocumentRow; reload: () => Promise<void> }) {
  const { t } = useTranslation(["forms", "common"]);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [downloadFailed, setDownloadFailed] = useState(false);
  const download = useBlobDownload<void>(async (_, signal) => {
    const original = await fetchDocumentContent(document.id, document.fileName, signal);
    const deadline = documentDeadline(document);
    if (deadline !== null && now() >= deadline) throw new DOMException("", "AbortError");
    return original;
  });
  const query = useQuery({ queryKey: [...documentDetailKey(scope, document.id), "content"],
    queryFn: ({ signal }) => fetchDocumentContent(document.id, document.fileName, signal), gcTime: 0, retry: false,
    refetchOnWindowFocus: "always", meta: { silent: true, deferLiveRefresh: true } });
  if (query.isError || downloadFailed) return <FormError message={<>
    <span>{t("forms:documents.previewError")}</span>
    <Button type="button" variant="outline" disabled={query.isFetching} onClick={async () => {
      await query.refetch();
      setDownloadFailed(false);
    }}>{t("common:actions.retry")}</Button>
  </>} />;
  if (query.isPending) return <p role="status">{t("common:states.loading")}</p>;
  const { blob, fileName } = query.data;
  const image = document.mediaType === "image/jpeg" || document.mediaType === "image/png";
  const pdf = document.mediaType === "application/pdf";
  const canPreview = image || pdf;
  return <section aria-label={t("forms:documents.preview")} className="min-w-0 rounded-lg border border-[var(--borde)]">
    <div className="flex justify-end gap-1 border-b border-[var(--borde)] px-2 py-1">
      {canPreview && <>
        <IconButton label={t("forms:documents.zoomIn")} disabled={zoom >= 2} onClick={() => setZoom((now) => Math.min(2, now + 0.25))}><ZoomIn /></IconButton>
        <IconButton label={t("forms:documents.zoomOut")} disabled={zoom <= 0.75} onClick={() => setZoom((now) => Math.max(0.75, now - 0.25))}><ZoomOut /></IconButton>
        <IconButton label={t("forms:documents.rotate")} onClick={() => setRotation((now) => (now + 90) % 360)}><RotateCw /></IconButton>
      </>}
      <IconButton label={t("forms:documents.download")} pending={download.isPending}
        onClick={() => download.start(undefined, { onError: (error) => {
          setDownloadFailed(true);
          if (error instanceof ApiError && (error.status === 403 || error.status === 404)) void reload();
        } })}><Download /></IconButton>
    </div>
    {pdf ? <PdfViewer blob={blob} title={fileName} unavailable={t("forms:documents.previewUnavailable")} zoom={zoom} rotation={rotation} />
      : image ? <div className="overflow-auto bg-[var(--s2)] p-3 max-md:max-h-56">
        <div style={{ zoom, rotate: rotation + "deg" }}><DocumentImage blob={blob} name={fileName} /></div>
      </div> : <p className="p-3">{t("forms:documents.previewUnavailable")}</p>}
  </section>;
}
