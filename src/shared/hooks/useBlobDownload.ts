import { useEffect, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { saveBlobAs } from "@/shared/lib/saveFile";

export interface DownloadedBlob {
  readonly blob: Blob;
  readonly fileName: string;
}

export interface BlobDownloadCallbacks {
  /** El archivo ya se guardó con el nombre que mandó el servidor. */
  readonly onSaved?: (fileName: string) => void;
  /** La descarga falló con la pantalla todavía abierta: la pantalla dice su error (`handlesError`). */
  readonly onError?: (error: unknown) => void;
}

/**
 * Una descarga que el servidor arma en el momento (el Excel de las respuestas, el de un reporte del asistente): el doble
 * clic pide una sola vez, porque el segundo llega antes de que el botón se apague; al desmontar se corta el pedido y lo
 * que llegue tarde no se guarda ni se avisa; y el archivo se guarda con el nombre del servidor. La pantalla dice sus
 * propios errores (`meta.handlesError`): un 503 con su texto no es «Algo salió mal».
 */
export function useBlobDownload<TVariables>(fetchBlob: (variables: TVariables, signal: AbortSignal | undefined) => Promise<DownloadedBlob>) {
  const lifetime = useRef<AbortController | null>(null);
  const running = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);

  const mutation = useMutation({
    mutationFn: (variables: TVariables) => fetchBlob(variables, lifetime.current?.signal),
    meta: { handlesError: true },
  });

  const start = (variables: TVariables, callbacks: BlobDownloadCallbacks = {}) => {
    const signal = lifetime.current?.signal;
    if (running.current || !signal || signal.aborted) return;
    running.current = true;
    mutation.mutate(variables, {
      onSuccess: ({ blob, fileName }) => {
        if (signal.aborted) return;
        saveBlobAs(blob, fileName, { signal });
        callbacks.onSaved?.(fileName);
      },
      onError: (error) => {
        if (!signal.aborted) callbacks.onError?.(error);
      },
      onSettled: () => {
        running.current = false;
      },
    });
  };

  return { start, isPending: mutation.isPending, variables: mutation.variables };
}
