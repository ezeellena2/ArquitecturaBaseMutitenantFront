import { sessionSignal } from "@/auth/sessionScope";
import { waitForDelay } from "@/shared/lib/waitForDelay";
import { useMutation, type MutationMeta } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { ApiError } from "./ApiError";
import { createRequestUuid } from "./requestUuid";

const maxInProgressRetries = 30;

const isInProgress = (error: unknown): error is ApiError => error instanceof ApiError && error.code === "Request.InProgress";

/**
 * Repite el envío con la misma clave mientras el servidor responda `Request.InProgress` (otro envío con esa clave
 * todavía no terminó), con su Retry-After y hasta treinta veces. Lo usan esta mutación y la clave de una propuesta del
 * asistente, que dos pestañas comparten.
 */
export async function retryWhileInProgress<T>(send: () => Promise<T>, lifetime: AbortSignal): Promise<T> {
  const signal = AbortSignal.any([lifetime, sessionSignal()]);
  let retries = 0;
  for (;;) {
    signal.throwIfAborted();
    try {
      const result = await send();
      signal.throwIfAborted();
      return result;
    } catch (error) {
      if (!isInProgress(error) || retries >= maxInProgressRetries) throw error;
      retries++;
      await waitForDelay(Math.max(1, error.retryAfterSeconds ?? 1), signal);
    }
  }
}

// El callback usa la clave con httpClient, por ejemplo:
// (body, key) => api.post(path, body, { headers: { "Idempotency-Key": key } }).
// La clave pertenece al formulario montado: red y 5xx la conservan; 4xx definitivos la renuevan.
// `sameOperation` permite distinguir envíos con datos corregidos o un recorrido nuevo mediante variables completas.
// `meta` va al manejo global de errores; por ejemplo, `{ handlesError: true }` si la pantalla muestra también red,
// 5xx y 429 en su lugar.
// `gcTime: 0` saca la mutación de la caché apenas nadie la mira: lo mandado no queda guardado al cerrar el diálogo.
export function useIdempotentMutation<TData, TVariables>(
  fn: (variables: TVariables, idempotencyKey: string) => Promise<TData>,
  options?: {
    meta?: MutationMeta;
    sameOperation?: (previous: TVariables, next: TVariables) => boolean;
    gcTime?: number;
    signal?: (variables: TVariables) => AbortSignal;
  },
) {
  const keyRef = useRef<string | null>(null);
  const operationRef = useRef<{ variables: TVariables } | null>(null);
  const lifetimeRef = useRef<AbortController | null>(null);
  keyRef.current ??= createRequestUuid();

  useEffect(() => {
    const lifetime = new AbortController();
    lifetimeRef.current = lifetime;
    return () => lifetime.abort();
  }, []);

  return useMutation<TData, ApiError, TVariables>({
    retry: false,
    meta: options?.meta,
    ...(options?.gcTime === undefined ? {} : { gcTime: options.gcTime }),
    mutationFn: async (variables) => {
      if (options?.sameOperation) {
        if (operationRef.current && !options.sameOperation(operationRef.current.variables, variables)) {
          keyRef.current = createRequestUuid();
        }
        operationRef.current = { variables };
      }
      // Capturamos la clave por envío: otro pedido que termine mientras esperamos no la cambia.
      const key = keyRef.current!;
      const lifetime = lifetimeRef.current?.signal;
      if (!lifetime) throw new DOMException("", "AbortError");
      const signal = options?.signal ? AbortSignal.any([lifetime, options.signal(variables)]) : lifetime;
      try {
        const result = await retryWhileInProgress(() => fn(variables, key), signal);
        if (keyRef.current === key) {
          keyRef.current = createRequestUuid();
          operationRef.current = null;
        }
        return result;
      } catch (error) {
        // Un Request.InProgress que agotó los reintentos no es un 4xx definitivo: la clave sigue.
        if (error instanceof ApiError && error.status >= 400 && error.status < 500 && !isInProgress(error)
          && keyRef.current === key && !signal.aborted) {
          keyRef.current = createRequestUuid();
          operationRef.current = null;
        }
        throw error;
      }
    },
  });
}

/** Compara cuerpos de datos planos de la API. Respeta el orden de las listas, no el de las propiedades. */
export function sameRequestBody(previous: unknown, next: unknown): boolean {
  if (previous === next) return true;
  if (Array.isArray(previous)) return Array.isArray(next) && previous.length === next.length
    && previous.every((value, index) => sameRequestBody(value, next[index]));
  if (!previous || typeof previous !== "object" || !next || typeof next !== "object" || Array.isArray(next)) return false;
  const entries = Object.entries(previous);
  const other = next as Record<string, unknown>;
  return entries.length === Object.keys(other).length && entries.every(([key, value]) =>
    Object.hasOwn(other, key) && sameRequestBody(value, other[key]));
}
