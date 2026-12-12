import { useTranslation } from "react-i18next";
import { saveBlobAs } from "@/shared/lib/saveFile";
import { Button } from "@/shared/ui/button";
import { PdfViewer } from "@/shared/ui/PdfViewer";

export function PdfPage({ blob, name }: { readonly blob: Blob; readonly name: string }) {
  const { t } = useTranslation("forms");

  const download = () => saveBlobAs(blob, `${name}.pdf`);
  return <div className="flex min-w-0 flex-col gap-2">
    <PdfViewer blob={blob} title={t("pdf.previewTitle")} unavailable={t("pdf.previewUnavailable")} />
    <Button type="button" variant="outline" className="self-start" onClick={download}>{t("pdf.download")}</Button>
  </div>;
}
