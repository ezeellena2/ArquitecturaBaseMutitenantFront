import { useEffect, useRef, useState } from "react";
import type { UploadProgress } from "@/shared/api/httpClient";
import { organizationReload } from "@/shared/api/organizationAvailability";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { sameList } from "@/shared/lib/sameList";

type UploadControls = { signal: AbortSignal; onProgress: UploadProgress };
type Attempt<TInput> = { input: TInput; signal: AbortSignal };

interface FileUploadOptions<TInput, TResult> {
  send(input: TInput, key: string, controls: UploadControls): Promise<TResult>;
  files(input: TInput): readonly File[];
  maximumBytes(input: TInput): number;
  /** Compara los demás datos enviados. Los archivos se comparan por identidad y en el orden de envío. */
  sameOperation(previous: TInput, next: TInput): boolean;
}

/** Un envío vive con el control que lo inició. Cortarlo no renueva la clave de un resultado incierto. */
export function useFileUpload<TInput, TResult>(options: FileUploadOptions<TInput, TResult>) {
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
    sameOperation: (a, b) => sameList(options.files(a.input), options.files(b.input)) && options.sameOperation(a.input, b.input),
  });

  const start = async (input: TInput): Promise<TResult | undefined> => {
    if (current.current) return;
    mutation.reset();
    setProgress(null);
    const limit = options.maximumBytes(input);
    if (options.files(input).reduce((bytes, file) => bytes + file.size, 0) > limit) {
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
    // La organización en mantenimiento ya la dice la app entera, y el envío no hizo nada: la vista queda como estaba.
    error: mutation.variables?.signal.aborted || organizationReload(mutation.error) ? null : mutation.error,
  };
}
