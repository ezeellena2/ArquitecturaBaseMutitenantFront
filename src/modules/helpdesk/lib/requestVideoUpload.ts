/** S3. El permiso se conserva solo para este archivo y acceso. El progreso cuenta partes confirmadas. */
import { sessionSignal } from "@/auth/sessionScope";
import { ApiError } from "@/shared/api/ApiError";
import { isConcurrencyConflict } from "@/shared/api/errorMessage";
import { createRequestUuid } from "@/shared/api/requestUuid";
import { retryWhileInProgress } from "@/shared/api/useIdempotentMutation";
import { isPast } from "@/shared/time/serverClock";

export interface VideoGrant {
  grantId: string;
  expiresAtUtc: string;
  completed: boolean;
}

/** Puerto del borrador. El adaptador de K3 es quien conoce HTTP y sus credenciales. */
export interface VideoTransfer {
  reserve: (input: { byteLength: number; mediaType: string; previousGrantId?: string }, key: string, signal: AbortSignal) => Promise<VideoGrant>;
  put: (id: string, index: number, part: Blob, signal: AbortSignal) => Promise<void>;
  complete: (id: string, signal: AbortSignal) => Promise<VideoGrant>;
}

export type VideoUploadState =
  | { phase: "idle" | "uploading" | "interrupted" | "rejected" | "expired" | "conflict" | "canceled" | "discarded"; progress: number }
  | { phase: "complete"; progress: 1; grantId: string; expiresAtUtc: string };

export function createRequestVideoUpload(file: Blob, blockBytes: number, access: AbortSignal, transfer: VideoTransfer,
  changed: (state: VideoUploadState) => void) {
  const scope = AbortSignal.any([sessionSignal(), access]);
  let attempt: AbortController | undefined;
  let grant: VideoGrant | undefined;
  let previousGrantId: string | undefined;
  let key = createRequestUuid();
  let offset = 0;
  let review = false;
  let closed = false;

  function cancel() {
    if (closed || !attempt) return;
    const active = attempt;
    attempt = undefined;
    active.abort();
    changed({ phase: "canceled", progress: offset / file.size });
  }

  function dispose() {
    if (closed) return;
    closed = true;
    scope.removeEventListener("abort", revoke);
    attempt?.abort();
    attempt = undefined;
  }

  function revoke() {
    if (closed) return;
    dispose();
    changed({ phase: "discarded", progress: 0 });
  }

  function conflict() {
    review = true;
    changed({ phase: "conflict", progress: offset / file.size });
  }

  function finish(receipt: VideoGrant) {
    if (!receipt.completed || receipt.grantId !== grant?.grantId) return conflict();
    dispose();
    changed({ phase: "complete", progress: 1, grantId: receipt.grantId, expiresAtUtc: receipt.expiresAtUtc });
  }

  async function run() {
    if (closed || attempt) return;
    if (scope.aborted || !file.size || !Number.isSafeInteger(blockBytes) || blockBytes <= 0) return revoke();
    const active = new AbortController();
    const { signal } = active;
    attempt = active;
    let finishing = false;
    try {
      if (grant && isPast(grant.expiresAtUtc)) {
        previousGrantId = grant.grantId;
        key = createRequestUuid();
        grant = undefined;
        offset = 0;
        review = false;
      }
      changed({ phase: "uploading", progress: offset / file.size });
      if (!grant || review) {
        const data = { byteLength: file.size, mediaType: file.type, previousGrantId };
        const receipt = await retryWhileInProgress(() => transfer.reserve(data, key, signal), signal);
        signal.throwIfAborted();
        if (!receipt.grantId || (grant && grant.grantId !== receipt.grantId)) return conflict();
        if (!receipt.completed && previousGrantId === receipt.grantId) return conflict();
        grant = receipt;
        if (grant.completed) return finish(grant);
        // Si cambió una parte, reemplazarlas todas bajo el mismo permiso revalidado.
        review = false;
        offset = 0;
      }
      while (offset < file.size) {
        signal.throwIfAborted();
        if (isPast(grant.expiresAtUtc)) return changed({ phase: "expired", progress: offset / file.size });
        const end = Math.min(offset + blockBytes, file.size);
        await transfer.put(grant.grantId, offset / blockBytes, file.slice(offset, end), signal);
        signal.throwIfAborted();
        offset = end;
        changed({ phase: "uploading", progress: offset / file.size });
      }
      signal.throwIfAborted();
      if (isPast(grant.expiresAtUtc)) return changed({ phase: "expired", progress: 1 });
      finishing = true;
      const receipt = await transfer.complete(grant.grantId, signal);
      signal.throwIfAborted();
      finish(receipt);
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return revoke();
      if (grant && isPast(grant.expiresAtUtc)) return changed({ phase: "expired", progress: offset / file.size });
      if (error instanceof ApiError && error.status === 404) return revoke();
      if (isConcurrencyConflict(error)) return conflict();
      // Con todas las partes recibidas, el servidor no pudo leerlo, dura demasiado o no es lo que dice ser.
      if (finishing && error instanceof ApiError && error.code === "Helpdesk.Request.FilesUnavailable")
        return changed({ phase: "rejected", progress: 1 });
      changed({ phase: "interrupted", progress: offset / file.size });
    } finally {
      if (active === attempt) attempt = undefined;
    }
  }

  scope.addEventListener("abort", revoke, { once: true });
  return { run, cancel, dispose };
}
