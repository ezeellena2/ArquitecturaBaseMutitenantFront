import { useEffect, useRef, useState } from "react";
import type { UploadProgress } from "@/shared/api/httpClient";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";

type UploadControls = { signal: AbortSignal; onProgress: UploadProgress };
type FileInput = { file: File };
type Attempt<TInput> = { input: TInput; signal: AbortSignal };

interface FileUploadOptions<TInput extends FileInput, TResult> {
  send(input: TInput, key: string, controls: UploadControls): Promise<TResult>;
  maximumBytes(input: TInput): number;
  /** Compara los demás datos enviados, como el texto y el destino. El archivo se compara por identidad. */
  sameOperation(previous: TInput, next: TInput): boolean;
}

/** Un envío vive con el control que lo inició. Cortarlo no renueva la clave de un resultado incierto. */
export function useFileUpload<TInput extends FileInput, TResult>(options: FileUploadOptions<TInput, TResult>) {
  const current = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [exceededLimit, setExceededLimit] = useState<number | null>(null);

  useEffect(() => () => { current.current?.abort(); }, []);

  const mutation = useIdempotentMutation((attempt: Attempt<TInput>, key) =>
    options.send(attempt.input, key, {
      signal: attempt.signal,
      onProgress: (next) => {
        if (current.current?.signal === attempt.signal && !attempt.signal.aborted) setProgress(next);
      },
    }), {
    gcTime: 0,
    meta: { handlesError: true },
    signal: ({ signal }) => signal,
    sameOperation: (a, b) => a.input.file === b.input.file && options.sameOperation(a.input, b.input),
  });

  const start = async (input: TInput): Promise<TResult | undefined> => {
    if (current.current) return;
    mutation.reset();
    setProgress(null);
    const limit = options.maximumBytes(input);
    if (input.file.size > limit) {
      setExceededLimit(limit);
      return;
    }
    setExceededLimit(null);
    const controller = new AbortController();
    current.current = controller;
    try {
      return await mutation.mutateAsync({ input, signal: controller.signal });
    } catch {
      // La vista recibe el error de la mutación y decide dónde mostrarlo.
      return undefined;
    } finally {
      current.current = null;
    }
  };

  return {
    start,
    cancel: () => current.current?.abort(),
    progress: mutation.isPending ? progress : null,
    isUploading: mutation.isPending,
    exceededLimit,
    error: mutation.variables?.signal.aborted ? null : mutation.error,
  };
}
