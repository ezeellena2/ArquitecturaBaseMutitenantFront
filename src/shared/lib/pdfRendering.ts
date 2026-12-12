import { AnnotationMode, getDocument, GlobalWorkerOptions, type PDFPageProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url&no-inline";

const canvasSide = 1600;
const maxImagePixels = 32 * 1024 * 1024; // El tope que aplica FileContentInspector a las fotos del registro.

// Se sirve junto al bundle. El visor dibuja páginas y prescinde de las capas interactivas del documento.
GlobalWorkerOptions.workerSrc = workerUrl;

export function loadPdf(data: ArrayBuffer) {
  return getDocument({
    data,
    useWasm: false,
    useWorkerFetch: false,
    enableXfa: false,
    maxImageSize: maxImagePixels,
    canvasMaxAreaInBytes: 16 * 1024 * 1024,
  });
}

export function drawPdfPage(page: PDFPageProxy, canvas: HTMLCanvasElement) {
  const { height, width } = page.getViewport({ scale: 1 });
  const scale = Math.min(2, canvasSide / Math.max(height, width));
  const viewport = page.getViewport({ scale });
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  return page.render({ canvas, viewport, annotationMode: AnnotationMode.DISABLE });
}
