import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { organizationProblemResponse } from "@/test/mocks/organizationAvailability";
import { configureHttpClient, resetHttpClient } from "./httpClient";
import { currentUserQueryKey } from "./queryKeys";
import { watchLiveNotices, type LiveNoticeScope } from "./liveNotices";

const business = { access: "business", tenantId: "org-1", userId: "actor-1" } as const;
const platform = { access: "platform", tenantId: null, userId: "operator-1" } as const;
const remember = (client: QueryClient, scope: LiveNoticeScope) =>
  client.setQueryData(currentUserQueryKey, { access: scope.access, activeTenantId: scope.tenantId, id: scope.userId });

function streaming() {
  let writer!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({ start: (controller) => { writer = controller; } });
  return {
    response: new Response(stream, { headers: { "content-type": "text/event-stream; charset=utf-8" } }),
    send: (text: string) => writer.enqueue(new TextEncoder().encode(text)),
    close: () => writer.close(),
  };
}

function stubFetch(...responses: Response[]) {
  const fetch = vi.fn<(path: string, init: RequestInit) => Promise<Response>>();
  for (const response of responses) fetch.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", fetch);
  configureHttpClient({ getAccessToken: () => "memory-only" });
  return fetch;
}

afterEach(() => {
  resetHttpClient();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("avisos en vivo", () => {
  it("lee mensajes fraccionados y actualiza solo las consultas del tema admitido", async () => {
    const stream = streaming();
    const fetch = stubFetch(stream.response);
    const client = new QueryClient();
    const keys = [["whatsapp", "chats"], ["assistant", "business", "org-1", "actor-1", "detail"], ["forms", "definitions"], ["notifications"]];
    for (const key of keys) client.setQueryData(key, {});
    remember(client, business);
    const stop = watchLiveNotices(client, business);
    try {
      const [url, request] = fetch.mock.calls[0]!;
      expect(url).toBe("/api/live-notices");
      expect(request.credentials).toBe("omit");
      expect(new Headers(request.headers).get("authorization")).toBe("Bearer memory-only");
      await vi.waitFor(() => expect(keys.every((key) => client.getQueryState(key)?.isInvalidated)).toBe(true));
      for (const key of keys) client.setQueryData(key, {});
      stream.send(': comentario\r\nevent: notice\r\ndata: {"topic":"notifications",');
      stream.send('"id":"opaque"}\r\n\r\nevent: notice\ndata: {"topic":"unexpected","id":"opaque"}\n\n');
      await vi.waitFor(() => expect(client.getQueryState(keys[3]!)?.isInvalidated).toBe(true));
      expect(keys.slice(0, 3).every((key) => !client.getQueryState(key)?.isInvalidated)).toBe(true);
      stream.send('event: resync\ndata: {}\n\n');
      await vi.waitFor(() => expect(keys.every((key) => client.getQueryState(key)?.isInvalidated)).toBe(true));
    } finally {
      stop();
    }
  });

  it("recarga documentos y Campana cuando termina una lectura", async () => {
    const stream = streaming();
    stubFetch(stream.response);
    const client = new QueryClient();
    const documents = ["forms", "documents", "org-1", "detail", "document"];
    const notifications = ["notifications"];
    const definitions = ["forms", "definitions"];
    const keys = [documents, notifications, definitions];
    for (const key of keys) client.setQueryData(key, {});
    remember(client, business);
    const stop = watchLiveNotices(client, business);
    try {
      await vi.waitFor(() => expect(client.getQueryState(definitions)?.isInvalidated).toBe(true));
      for (const key of keys) client.setQueryData(key, {});
      stream.send('event: notice\ndata: {"topic":"form-documents","id":"org-1"}\n\n');
      await vi.waitFor(() => {
        expect(client.getQueryState(documents)?.isInvalidated).toBe(true);
        expect(client.getQueryState(notifications)?.isInvalidated).toBe(true);
      });
      expect(client.getQueryState(definitions)?.isInvalidated).toBe(false);
    } finally {
      stop();
    }
  });

  it("cancela el stream al limpiar la caché, espera la identidad vigente y usa solo cookie en Plataforma", async () => {
    const fetch = stubFetch(streaming().response, streaming().response);
    const client = new QueryClient();
    remember(client, business);
    const stopBusiness = watchLiveNotices(client, business);
    const initialSignal = fetch.mock.calls[0]![1].signal;
    client.clear();
    expect(initialSignal?.aborted).toBe(true);
    const stopPlatform = watchLiveNotices(client, platform);
    try {
      expect(fetch).toHaveBeenCalledTimes(1);
      remember(client, platform);
      const [url, request] = fetch.mock.calls[1]!;
      expect(url).toBe("/api/platform/live-notices");
      expect(request.credentials).toBe("include");
      expect(new Headers(request.headers).has("authorization")).toBe(false);
      stopPlatform();
      expect(request.signal?.aborted).toBe(true);
    } finally {
      stopBusiness();
      stopPlatform();
    }
  });

  it("al abrir el stream reemplaza la carga que empezó antes de la suscripción", async () => {
    stubFetch(streaming().response);
    const client = new QueryClient();
    remember(client, business);
    let reads = 0;
    let firstSignal: AbortSignal | undefined;
    const observer = new QueryObserver(client, {
      queryKey: ["notifications"],
      queryFn: ({ signal }) => {
        if (++reads > 1) return Promise.resolve("new");
        firstSignal = signal;
        return new Promise<string>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
      },
    });
    const unsubscribe = observer.subscribe(() => {});
    const stop = watchLiveNotices(client, business);
    try {
      await vi.waitFor(() => expect(observer.getCurrentResult().data).toBe("new"));
      expect(firstSignal?.aborted).toBe(true);
    } finally {
      stop();
      unsubscribe();
    }
  });

  it("en Plataforma, después de un 401 vuelve a abrir cuando se confirma otra vez la identidad", async () => {
    const stream = streaming();
    const fetch = stubFetch(new Response(null, { status: 401 }), stream.response);
    const client = new QueryClient();
    client.setQueryData(["notifications"], {});
    remember(client, platform);
    const stop = watchLiveNotices(client, platform);
    try {
      await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
      await new Promise((resolve) => setTimeout(resolve));
      remember(client, platform);
      await vi.waitFor(() => expect(client.getQueryState(["notifications"])?.isInvalidated).toBe(true));
      expect(fetch).toHaveBeenCalledTimes(2);
    } finally {
      stop();
    }
  });

  // K1: el servidor cierra el canal al empezar el mantenimiento, y el que se abre después recibe el 503.
  it.each(["Tenancy.Tenant.Maintenance", "Tenancy.Tenant.ReloadRequired"] as const)("ante %s deja de insistir: solo vuelve a probar si se confirma de nuevo la identidad", async (code) => {
    vi.useFakeTimers();
    const open = streaming();
    const fetch = stubFetch(open.response, organizationProblemResponse(code), organizationProblemResponse(code));
    const client = new QueryClient();
    remember(client, business);
    const stop = watchLiveNotices(client, business);
    try {
      await vi.advanceTimersByTimeAsync(0);
      open.close();
      await vi.advanceTimersByTimeAsync(120_000);
      expect(fetch).toHaveBeenCalledTimes(2);
      remember(client, business);
      await vi.advanceTimersByTimeAsync(120_000);
      expect(fetch).toHaveBeenCalledTimes(3);
    } finally {
      stop();
    }
  });

  it("si la base de la organización no responde sigue probando, con espera creciente", async () => {
    vi.useFakeTimers();
    const unavailable = () => organizationProblemResponse("Tenancy.Tenant.DataUnavailable");
    const fetch = stubFetch(unavailable(), unavailable(), unavailable(), streaming().response);
    const client = new QueryClient();
    client.setQueryData(["notifications"], {});
    remember(client, business);
    const stop = watchLiveNotices(client, business);
    try {
      for (const [seconds, calls] of [[0, 1], [1, 2], [2, 3], [3, 3], [1, 4]] as const) {
        await vi.advanceTimersByTimeAsync(seconds * 1_000);
        expect(fetch).toHaveBeenCalledTimes(calls);
      }
      expect(client.getQueryState(["notifications"])?.isInvalidated).toBe(true);
    } finally {
      stop();
    }
  });

  it("al cambiar de organización abre solo para la nueva identidad confirmada", async () => {
    const next = { ...business, tenantId: "org-2" };
    const fetch = stubFetch(streaming().response, streaming().response);
    const client = new QueryClient();
    remember(client, business);
    const stopPrevious = watchLiveNotices(client, business);
    const stopNext = watchLiveNotices(client, next);
    try {
      expect(fetch).toHaveBeenCalledTimes(1);
      client.clear();
      remember(client, next);
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(fetch.mock.calls[0]?.[1].signal?.aborted).toBe(true);
      expect(fetch.mock.calls[1]?.[1].signal?.aborted).toBe(false);
    } finally {
      stopPrevious();
      stopNext();
    }
  });

  it("refresca lo activo después de volver a conectar para cubrir el corte", async () => {
    vi.useFakeTimers();
    const first = streaming();
    const second = streaming();
    const fetch = stubFetch(first.response, second.response);
    const client = new QueryClient();
    remember(client, business);
    client.setQueryData(["notifications"], {});
    const stop = watchLiveNotices(client, business);
    try {
      await vi.advanceTimersByTimeAsync(0);
      expect(client.getQueryState(["notifications"])?.isInvalidated).toBe(true);
      client.setQueryData(["notifications"], {});
      first.close();
      await vi.advanceTimersByTimeAsync(1_000);
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(client.getQueryState(["notifications"])?.isInvalidated).toBe(true);
    } finally {
      stop();
    }
  });
});
