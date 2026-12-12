import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { openBlobUrl, saveBlobAs } from "@/shared/lib/saveFile";
import { Button } from "@/shared/ui/button";

/** El navegador presta una URL solo mientras está abierta la lectura; el PDF nunca viaja en la dirección de la app. */
export function PdfPage({ blob, name }: { readonly blob: Blob; readonly name: string }) {
  const { t } = useTranslation("forms");
  const view = useRef<HTMLObjectElement>(null);
  useEffect(() => {
    const element = view.current;
    if (!element) return;
    const preview = openBlobUrl(blob);
    element.data = preview.url;
    return () => {
      element.removeAttribute("data");
      preview.release();
    };
  }, [blob]);

  const download = () => saveBlobAs(blob, `${name}.pdf`);
  return <div className="flex min-w-0 flex-col gap-2">
    <object ref={view} type="application/pdf" aria-label={t("pdf.previewTitle")} title={t("pdf.previewTitle")}
      className="h-[min(70vh,54rem)] min-h-80 w-full rounded-md border border-[var(--borde)] bg-[var(--s2)]">
      <p className="p-3">{t("pdf.previewUnavailable")}</p>
    </object>
    <Button type="button" variant="outline" className="self-start" onClick={download}>{t("pdf.download")}</Button>
  </div>;
}
