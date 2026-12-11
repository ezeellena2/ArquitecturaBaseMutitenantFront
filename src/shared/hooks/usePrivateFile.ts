import { useEffect, useRef } from "react";
import { useQuery, type QueryKey } from "@tanstack/react-query";
import { openBlobUrl } from "@/shared/lib/saveFile";

export interface PrivateFileSource {
  /** Incluye módulo, alcance e identificadores opacos. Nunca el nombre de descarga. */
  readonly queryKey: QueryKey;
  readonly load: (signal: AbortSignal) => Promise<Response>;
}

export type FilePreviewSource = PrivateFileSource | Blob;

/** Cada imagen tiene su URL temporal, aunque dos controles compartan el mismo pedido. */
export function usePrivateFile<Element extends HTMLImageElement | HTMLMediaElement = HTMLImageElement>(
  source: FilePreviewSource, { recheckOnFocus = false } = {},
) {
  const remote = "load" in source ? source : undefined;
  const query = useQuery({
    queryKey: remote?.queryKey ?? ["local-file-preview"],
    enabled: remote !== undefined,
    queryFn: async ({ signal }) => {
      if (!remote) throw new Error("A local preview does not have an HTTP source.");
      const response = await remote.load(signal);
      const blob = await response.blob();
      signal.throwIfAborted();
      return blob;
    },
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: recheckOnFocus ? "always" : false,
    refetchOnReconnect: recheckOnFocus,
    meta: { silent: true, deferLiveRefresh: true },
  });

  const blob = "load" in source ? query.isSuccess ? query.data : undefined : source;
  const elementRef = useRef<Element>(null);
  useEffect(() => {
    const element = elementRef.current;
    if (!blob || !element) return;
    const preview = openBlobUrl(blob);
    element.src = preview.url;
    return () => {
      element.removeAttribute("src");
      preview.release();
    };
  }, [blob]);

  return {
    available: blob !== undefined,
    elementRef,
    error: query.error,
    retry: query.refetch,
  };
}
