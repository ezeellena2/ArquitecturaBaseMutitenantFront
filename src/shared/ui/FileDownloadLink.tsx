import { useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useBlobDownload } from "@/shared/hooks/useBlobDownload";
import type { PrivateFileSource } from "@/shared/hooks/usePrivateFile";
import { contentDispositionFileName } from "@/shared/lib/saveFile";
import { cn } from "@/shared/lib/utils";
import { Button } from "./button";
import { IconButton } from "./IconButton";

interface FileDownloadLinkProps {
  readonly source: PrivateFileSource;
  readonly fileName: string;
  readonly appearance?: "link" | "button" | "icon";
  readonly children?: ReactNode;
  readonly onError?: (error: unknown) => void;
}

/** La acción pide el contenido autorizado al hacer clic. No crea enlaces al endpoint ni abre otra pestaña. */
export function FileDownloadLink({ source, fileName, appearance = "link", children, onError }: FileDownloadLinkProps) {
  const { t } = useTranslation();
  const [error, setError] = useState<unknown>();
  const download = useBlobDownload(async (request: { source: PrivateFileSource; fallbackName: string }, signal) => {
    if (!signal) throw new DOMException("", "AbortError");
    const response = await request.source.load(signal);
    return {
      blob: await response.blob(),
      fileName: contentDispositionFileName(response.headers.get("content-disposition"), request.fallbackName),
    };
  });

  const start = () => {
    setError(undefined);
    download.start({ source, fallbackName: fileName }, { onError: (cause) => {
      setError(cause);
      onError?.(cause);
    } });
  };
  const label = t("files.downloadNamed", { name: fileName });
  const icon = <Download aria-hidden="true" />;
  const customContent = children != null && appearance !== "icon";
  return (
    <span className={cn("inline-flex flex-col items-start gap-1", customContent && "max-w-full")}>
      {appearance === "icon" ?
        <IconButton label={label} pending={download.isPending} onClick={start}>{icon}</IconButton> :
        <Button type="button" variant={appearance === "link" ? "link" : "outline"} aria-label={label}
          className={customContent ? "min-w-0 max-w-full whitespace-normal text-start" : undefined}
          disabled={download.isPending} aria-busy={download.isPending} onClick={start}>
          {children ?? <>{icon}{t("files.download")}</>}
        </Button>}
      {error ? <span role="alert" className="text-sm text-[var(--peligro-tx)]">{apiErrorMessage(error, t)}</span> : null}
    </span>
  );
}
