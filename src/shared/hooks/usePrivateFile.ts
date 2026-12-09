import { useEffect, useRef } from "react";
import { useQuery, type QueryKey } from "@tanstack/react-query";
import { openBlobUrl } from "@/shared/lib/saveFile";

export interface PrivateFileSource {
  /** Incluye módulo, alcance e identificadores opacos. Nunca el nombre de descarga. */
  readonly queryKey: QueryKey;
  readonly load: (signal: AbortSignal) => Promise<Response>;
}

/** Cada imagen tiene su URL temporal, aunque dos controles compartan el mismo pedido. */
export function usePrivateFile(source: PrivateFileSource, { recheckOnFocus = false } = {}) {
  const query = useQuery({
    queryKey: source.queryKey,
    queryFn: async ({ signal }) => {
      const response = await source.load(signal);
      const blob = await response.blob();
      signal.throwIfAborted();
      return blob;
    },
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: recheckOnFocus,
    refetchOnReconnect: recheckOnFocus,
    meta: { silent: true, deferLiveRefresh: true },
  });

  const blob = query.isSuccess ? query.data : undefined;
  const imageRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const image = imageRef.current;
    if (!blob || !image) return;
    const preview = openBlobUrl(blob);
    image.src = preview.url;
    return () => {
      image.removeAttribute("src");
      preview.release();
    };
  }, [blob]);

  return {
    available: blob !== undefined,
    imageRef,
    error: query.error,
    retry: query.refetch,
  };
}
