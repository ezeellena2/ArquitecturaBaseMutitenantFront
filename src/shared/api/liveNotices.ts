// Escucha los avisos de la sesión activa y vuelve a pedir los datos que cambiaron sin recargar la pantalla.
import type { Query, QueryClient, QueryKey } from "@tanstack/react-query";
import type { Access } from "@/tenancy/access";
import { waitForDelay } from "@/shared/lib/waitForDelay";
import { ApiError } from "./ApiError";
import { api } from "./httpClient";
import { organizationReload } from "./organizationAvailability";
import { currentUserQueryKey, homeQueryKey, notificationsQueryKey, platformPendingQueryKey } from "./queryKeys";
import { invalidateOfferedForms } from "./resourceOptions";
import { SseFrames } from "./sse";
import type { MeResponse } from "./types";

const topics = ["whatsapp", "assistant", "forms", "form-documents", "helpdesk", "notifications"] as const;
type LiveNoticeTopic = typeof topics[number];

export interface LiveNoticeScope {
  readonly access: Access;
  readonly tenantId: string | null;
  readonly userId: string;
}

function noticeTopic(data: string): LiveNoticeTopic | undefined {
  let payload: unknown;
  try { payload = JSON.parse(data); } catch { return undefined; }
  if (typeof payload !== "object" || payload === null || !("topic" in payload) || !("id" in payload)
    || typeof payload.id !== "string" || payload.id.length === 0) return undefined;
  return topics.find((topic) => topic === payload.topic);
}

async function refresh(client: QueryClient, queryKey: QueryKey, signal?: AbortSignal): Promise<void> {
  const included = (query: Query) => query.meta?.deferLiveRefresh !== true;
  // Una primera lectura sin datos se compartiría con invalidateQueries. Si empezó antes del aviso, se vuelve a pedir.
  await client.cancelQueries({
    queryKey,
    type: "active",
    fetchStatus: "fetching",
    predicate: (query) => included(query) && query.state.data === undefined,
  });
  if (!signal?.aborted) await client.invalidateQueries({ queryKey, predicate: included });
}

export async function invalidateLiveNotices(client: QueryClient, scope: LiveNoticeScope, topic?: LiveNoticeTopic, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return;
  const assistant = ["assistant", scope.access, scope.tenantId, scope.userId];
  const keys: Record<LiveNoticeTopic, readonly QueryKey[]> = {
    whatsapp: [["whatsapp", "chats"], ["whatsapp", "personal"], ["whatsapp", "untaken"], ["whatsapp", "platform", "untaken"]],
    helpdesk: scope.access === "business" ? [["helpdesk", "organization"]] : scope.access === "platform" ? [["helpdesk", "platform"]] : [],
    assistant: ["state", "conversations", "detail"].map((part) => [...assistant, part]),
    forms: [["forms", "definitions"], ["forms", "folders"], ["forms", "entry", "list"],
      ["forms", "approvals", "pending"], ["forms", "catalogs", "list"]],
    "form-documents": [["forms", "documents"]],
    // Una respuesta para aprobar llega como aviso personal y puede sumar su carpeta al menú de quien decide.
    notifications: [notificationsQueryKey, ["forms", "folders"]],
  };
  const requests = (topic ? [topic] : topics).flatMap((affected) => keys[affected].map((queryKey) => refresh(client, queryKey, signal)));
  if (!topic || topic === "forms") requests.push(invalidateOfferedForms(client));
  if (topic === "form-documents" || (topic === "helpdesk" && scope.access === "business")) {
    requests.push(refresh(client, notificationsQueryKey, signal));
  }
  // «Para resolver» del Inicio cambia con lo mismo. Al conectarse no: volvería a pedir el Inicio que se está abriendo.
  if (topic === "notifications") {
    const home = scope.access === "platform" ? platformPendingQueryKey(scope.userId, "modules") : homeQueryKey;
    requests.push(refresh(client, home, signal));
  }
  await Promise.all(requests);
}

async function readNotices(body: ReadableStream<Uint8Array>, signal: AbortSignal, receive: (topic?: LiveNoticeTopic) => void): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const frames = new SseFrames();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (signal.aborted) return;
      const received = new Set<LiveNoticeTopic>();
      let resync = false;
      for (const frame of frames.push(decoder.decode(value, { stream: !done }), done)) {
        if (frame.event === "resync") resync = true;
        if (frame.event !== "notice") continue;
        const topic = noticeTopic(frame.data);
        if (topic) received.add(topic);
      }
      if (resync) receive();
      else for (const topic of received) receive(topic);
      if (done) return;
    }
  } finally {
    signal.removeEventListener("abort", cancel);
    cancel();
    reader.releaseLock();
  }
}

/**
 * Un cambio de Formularios avisa a toda la organización en el mismo instante, y ordenar carpetas manda muchos seguidos. Cada
 * pestaña espera entre medio segundo y tres, al azar, y vuelve a leer una sola vez lo que llegó en ese rato.
 */
function gatherFormsNotices(refreshForms: () => void, signal: AbortSignal): () => Promise<void> {
  let waiting = false;
  return async () => {
    if (waiting) return;
    waiting = true;
    await waitForDelay(0.5 + Math.random() * 2.5, signal);
    waiting = false;
    refreshForms();
  };
}

async function streamNotices(client: QueryClient, scope: LiveNoticeScope, signal: AbortSignal): Promise<void> {
  const refreshNow = (topic?: LiveNoticeTopic) => {
    void invalidateLiveNotices(client, scope, topic, signal);
  };
  const gatherForms = gatherFormsNotices(() => refreshNow("forms"), signal);
  const receive = (topic?: LiveNoticeTopic) => {
    if (topic === "forms") void gatherForms().catch(() => {});
    else refreshNow(topic);
  };
  const init = { headers: { accept: "text/event-stream" }, signal, cache: "no-store", redirect: "error" } as const;
  let delay = 1;
  while (!signal.aborted) {
    let retryAfter = 0;
    try {
      const response = scope.access === "platform"
        ? await api.cookieResponse("/api/platform/live-notices", init)
        : await api.response("/api/live-notices", { ...init, credentials: "omit" });
      if (response.status === 204) return;
      const contentType = response.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
      if (response.body && contentType === "text/event-stream") {
        // Los encabezados llegan con la suscripción lista. Cubre lo ocurrido antes de abrirla o durante un corte.
        receive();
        await readNotices(response.body, signal, (topic) => { delay = 1; receive(topic); });
      }
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401 || error.status === 403 || organizationReload(error)) return;
        retryAfter = error.retryAfterSeconds ?? 0;
      }
    }
    if (signal.aborted) return;
    await waitForDelay(Math.max(delay, retryAfter), signal);
    delay = Math.min(delay * 2, 30);
  }
}

/** La identidad confirmada por /me habilita el stream. Limpiar la caché lo cancela en el acto. */
export function watchLiveNotices(client: QueryClient, scope: LiveNoticeScope): () => void {
  let connection: AbortController | undefined;
  const stop = () => { connection?.abort(); connection = undefined; };
  const synchronize = () => {
    const me = client.getQueryData<MeResponse>(currentUserQueryKey);
    if (!me || me.access !== scope.access || me.id !== scope.userId ||
      (scope.access === "business" && me.activeTenantId !== scope.tenantId)) {
      stop();
      return;
    }
    if (connection) return;
    const own = connection = new AbortController();
    // Un canal que terminó, como el de Plataforma cuando le cierran la sesión, se abre de nuevo con la identidad que vuelva.
    void streamNotices(client, scope, own.signal).catch(() => {}).finally(() => { if (connection === own) connection = undefined; });
  };
  const unsubscribe = client.getQueryCache().subscribe(({ query, type }) => {
    if (query.queryKey[0] === currentUserQueryKey[0] && (type === "updated" || type === "removed")) synchronize();
  });
  synchronize();
  return () => { unsubscribe(); stop(); };
}
