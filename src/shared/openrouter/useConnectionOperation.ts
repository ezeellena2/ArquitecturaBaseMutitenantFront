/** La caché solo recibe un identificador del intento. Cuerpo y resultado viven en el editor de la sesión. */
import { useLayoutEffect, useRef } from "react";
import { ApiError } from "@/shared/api/ApiError";
import { isReauthenticationCancelled } from "@/shared/api/recentAuthentication";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useResourceAction } from "@/shared/hooks/useResourceAction";
import { connectionStatus, testResult, type OpenRouterConnectionApi, type OpenRouterStatus, type OpenRouterTestResult } from "./connection";

type Body = { test: Parameters<OpenRouterConnectionApi["test"]>[0] } | { save: Parameters<OpenRouterConnectionApi["save"]>[0] };
type Outcome = { saved: OpenRouterStatus } | { tested: OpenRouterTestResult; current: boolean };
type Attempt = { signal: AbortSignal; savedVersion?: number };

export function safeFailure(error: unknown) {
  if (!(error instanceof ApiError)) return ApiError.client(0, "OpenRouter.Unavailable");
  const code = error.code === "Request.InProgress" ? error.code : "OpenRouter.Unavailable";
  const safe = ApiError.client(error.status, code);
  if (error.retryAfterSeconds !== undefined) Object.assign(safe.problem, { retryAfter: error.retryAfterSeconds });
  return safe;
}

export function useConnectionOperation(api: OpenRouterConnectionApi, session: AbortSignal, authorized: () => boolean,
  done: (outcome: Outcome) => void, failed: (error: ApiError) => void) {
  const active = useRef<{
    attempt: Attempt; controller: AbortController; body: Body; outcome?: Outcome;
  } | null>(null);
  const current = (attempt: Attempt) => active.current?.attempt === attempt && !attempt.signal.aborted && authorized();
  const action = useResourceAction<Attempt>({ isCurrent: current });

  async function perform(attempt: Attempt, key: string) {
    const request = active.current;
    if (request?.attempt !== attempt) throw new DOMException("", "AbortError");
    try {
      if ("save" in request.body) {
        request.outcome = { saved: connectionStatus.parse(await api.save(request.body.save, attempt.signal)) };
      } else {
        const tested = testResult.parse(await api.test(request.body.test, key, attempt.signal));
        request.outcome = { tested, current: request.body.test.apiKey === undefined };
      }
    } catch (error) {
      if (!isReauthenticationCancelled(error)) throw safeFailure(error);
    }
  }

  const mutation = useIdempotentMutation(action.guarded(perform), {
    gcTime: 0, meta: { ...action.meta, handlesError: true }, signal: attempt => attempt.signal,
    sameOperation: (previous, next) => previous.savedVersion !== undefined && previous.savedVersion === next.savedVersion
      && !previous.signal.aborted,
  });

  function cancel() {
    active.current?.controller.abort();
    active.current = null;
  }
  useLayoutEffect(() => cancel, []);

  function submit(body: Body) {
    if (active.current || session.aborted || !authorized()) return;
    const controller = new AbortController();
    const attempt = { signal: AbortSignal.any([session, controller.signal]),
      savedVersion: "test" in body && body.test.apiKey === undefined ? body.test.version : undefined };
    active.current = { attempt, controller, body };
    mutation.mutate(attempt, {
      onSuccess: () => {
        const outcome = active.current?.outcome;
        if (current(attempt) && outcome) done(outcome);
      },
      onError: error => { if (current(attempt)) failed(error); },
      onSettled: () => {
        if (active.current?.attempt === attempt) active.current = null;
      },
    });
  }

  return { submit, busy: action.isPending || mutation.isPending, cancel: () => { cancel(); mutation.reset(); } };
}
