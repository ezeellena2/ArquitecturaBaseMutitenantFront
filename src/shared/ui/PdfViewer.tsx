import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { useFormat } from "@/shared/format/useFormat";
import { IconButton } from "./IconButton";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

interface Props {
  readonly blob: Blob;
  readonly title: string;
  readonly unavailable: string;
  readonly zoom?: number;
  readonly rotation?: number;
}

type OpenDocument = { blob: Blob; document: PDFDocumentProxy | null };

/** Muestra bytes ya autorizados por quien lo llama y conserva una sola página dibujada. */
export function PdfViewer({ blob, title, unavailable, zoom = 1, rotation = 0 }: Props) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState<OpenDocument | null>(null);

  useEffect(() => {
    let active = true;
    let task: PDFDocumentLoadingTask | undefined;
    async function load() {
      const [{ loadPdf }, data] = await Promise.all([import("@/shared/lib/pdfRendering"), blob.arrayBuffer()]);
      if (!active) return;
      task = loadPdf(data);
      const document = await task.promise;
      if (active) setOpened({ blob, document });
    }
    void load().catch(() => { if (active) setOpened({ blob, document: null }); });
    return () => {
      active = false;
      void task?.destroy().catch(() => undefined);
    };
  }, [blob]);

  const current = opened?.blob === blob ? opened : null;
  return <section aria-label={title} className="flex h-[min(70vh,54rem)] min-h-80 w-full flex-col rounded-md border border-[var(--borde)] bg-[var(--s2)]">
    {!current ? <p role="status" className="p-3">{t("states.loading")}</p>
      : current.document ? <PdfPages document={current.document} unavailable={unavailable} zoom={zoom} rotation={rotation} />
        : <p role="status" className="p-3">{unavailable}</p>}
  </section>;
}

function PdfPages({ document, unavailable, zoom, rotation }: { readonly document: PDFDocumentProxy; readonly unavailable: string; readonly zoom: number; readonly rotation: number }) {
  const { t } = useTranslation();
  const { formatInteger } = useFormat();
  const [page, setPage] = useState(1);
  const total = document.numPages;
  const label = t("pagination.page", { page: formatInteger(page), totalPages: formatInteger(total) });
  return <>
    {total > 1 && <nav aria-label={t("pagination.label")} className="flex items-center justify-center gap-3 border-b border-[var(--borde)]">
      <IconButton label={t("pagination.previous")} disabled={page === 1} className="max-md:size-11" onClick={() => setPage(page - 1)}>
        <ChevronLeftIcon />
      </IconButton>
      <span aria-live="polite">{label}</span>
      <IconButton label={t("pagination.next")} disabled={page === total} className="max-md:size-11" onClick={() => setPage(page + 1)}>
        <ChevronRightIcon />
      </IconButton>
    </nav>}
    <PdfCanvas key={page} document={document} page={page} label={label} unavailable={unavailable} zoom={zoom} rotation={rotation} />
  </>;
}

function PdfCanvas({ document, page, label, unavailable, zoom, rotation }: {
  readonly document: PDFDocumentProxy;
  readonly page: number;
  readonly label: string;
  readonly unavailable: string;
  readonly zoom: number;
  readonly rotation: number;
}) {
  const { t } = useTranslation();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [result, setResult] = useState<{ text: string } | "failed" | null>(null);
  const ready = result !== null && result !== "failed";

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let active = true;
    let render: RenderTask | undefined;
    async function draw(target: HTMLCanvasElement) {
      const [{ drawPdfPage }, pageData] = await Promise.all([import("@/shared/lib/pdfRendering"), document.getPage(page)]);
      if (!active) return;
      render = drawPdfPage(pageData, target);
      try {
        await render.promise;
        if (!active) return;
        const text = await pageData.getTextContent().catch(() => null);
        if (active) setResult({ text: text?.items.map((item) => "str" in item ? item.str : "").join(" ").trim() ?? "" });
      } finally {
        pageData.cleanup();
      }
    }
    void draw(element).catch(() => { if (active) setResult("failed"); });
    return () => {
      active = false;
      render?.cancel();
    };
  }, [document, page]);

  return <div className="min-h-0 flex-1 overflow-auto p-3">
    {!ready && <p role="status">{result === "failed" ? unavailable : t("states.loading")}</p>}
    <canvas style={{ zoom, rotate: rotation + "deg" }} ref={canvas} role="img" aria-label={label} hidden={!ready} className="mx-auto h-auto max-w-full bg-[var(--superficie)]" />
    {ready && result.text && <p className="sr-only">{result.text}</p>}
  </div>;
}
