/** Solo el panel activo conserva temporalmente el cuerpo y el comprobante. La caché ve un identificador opaco. */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef } from "react";
import { sessionSignal } from "@/auth/sessionScope";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { isReauthenticationCancelled } from "@/shared/api/recentAuthentication";
import type { MeResponse } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useResourceAction } from "@/shared/hooks/useResourceAction";
import {
  saveJiraConnection, serviceAccountEmailCode, testJiraConnection, type JiraSave, type JiraStatus, type JiraTest, type JiraTestResult,
} from "../api/jiraConnection";

type Body = { test: JiraTest } | { save: JiraSave };
type Handle = { signal: AbortSignal; currentVersion?: number };

export function useJiraConnectionOperation(operator: string, tested: (result: JiraTestResult) => void,
  saved: (result: JiraStatus) => void, failed: (error: ApiError) => void) {
  const client = useQueryClient();
  const pending = useRef<{
    handle: Handle; body: Body; controller: AbortController; deliver?: () => void;
  } | null>(null);

  useLayoutEffect(() => () => {
    pending.current?.controller.abort();
    pending.current = null;
  }, []);

  function current(handle: Handle) {
    const me = client.getQueryData<MeResponse>(currentUserQueryKey);
    return !handle.signal.aborted && me?.access === "platform"
      && me.id === operator && me.effectivePermissions.platform.includes("platform.settings.manage");
  }

  const action = useResourceAction<Handle>({ isCurrent: current });
  async function perform(handle: Handle, key: string) {
    if (pending.current?.handle !== handle) throw new DOMException("", "AbortError");
    const request = pending.current;
    const { body } = request;
    try {
      if ("test" in body) {
        const response = await testJiraConnection(body.test, key, handle.signal);
        request.deliver = () => tested(response);
      } else {
        const response = await saveJiraConnection(body.save, handle.signal);
        request.deliver = () => saved(response);
      }
    } catch (error) {
      // El proveedor podría repetir los datos de la petición en el texto de un error.
      if (isReauthenticationCancelled(error)) return;
      if (error instanceof ApiError && error.status === 429) {
        if (current(handle)) failed(error);
        return;
      }
      if (!(error instanceof ApiError)) throw ApiError.client(0, "Jira.Unavailable");
      if (error.code === "Request.InProgress" && "test" in body) {
        const safe = ApiError.client(error.status, error.code);
        if (error.retryAfterSeconds !== undefined) Object.assign(safe.problem, { retryAfter: error.retryAfterSeconds });
        throw safe;
      }
      // Es una regla propia. Viaja solo el código, sin el texto de la respuesta.
      throw ApiError.client(error.status, error.code === serviceAccountEmailCode ? serviceAccountEmailCode : "Jira.Unavailable");
    }
  }
  const send = useIdempotentMutation((handle: Handle, key) => action.guarded(perform)(handle, key), {
    gcTime: 0, meta: { ...action.meta, handlesError: true },
    sameOperation: (previous, next) => previous === next || (previous.currentVersion !== undefined
      && previous.currentVersion === next.currentVersion && !previous.signal.aborted),
    signal: handle => handle.signal,
  });

  // Una versión nueva monta otro editor. Esperamos que el anterior ya no figure pendiente
  // antes de cambiar de versión, sin entregar el comprobante a la caché de mutaciones.
  useEffect(() => {
    const request = pending.current;
    if (!send.isSuccess || action.isPending || !request || send.variables !== request.handle) return;
    const deliver = request.deliver;
    if (!deliver) return;
    delete request.deliver;
    const result = current(request.handle) ? deliver() : undefined;
    void Promise.resolve(result).finally(() => {
      if (pending.current !== request) return;
      pending.current = null;
      send.reset();
    });
  });

  function start(body: Body) {
    if (pending.current) return;
    const controller = new AbortController();
    const handle: Handle = { signal: AbortSignal.any([controller.signal, sessionSignal()]) };
    // Sólo probar la vigente puede repetirse tras un 5xx sin comparar ni retener una clave privada.
    if ("test" in body && body.test.apiKey === undefined && body.test.version != null) handle.currentVersion = body.test.version;
    pending.current = { handle, body, controller };
    if (!current(handle)) { pending.current = null; return; }
    send.mutate(handle, {
      onError: error => { if (current(handle)) failed(error); },
      onSettled: () => {
        if (pending.current?.handle !== handle || pending.current.deliver) return;
        pending.current = null;
        send.reset();
      },
    });
  }

  function cancel() {
    if (!pending.current) return;
    pending.current.controller.abort();
    pending.current = null;
    send.reset();
  }

  return { start, cancel, busy: send.isPending || send.isSuccess || action.isPending };
}
