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
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("avisos en vivo", () => {
  it.each([business, platform])("la señal helpdesk actualiza las consultas de $access y la campana solo en Organización", async scope => {
    const stream = streaming();
    stubFetch(stream.response);
    const client = new QueryClient();
    const own = ["helpdesk", "organization", "list"];
    const inbox = ["helpdesk", "platform", "list"];
    const notices = ["notifications"];
    const keys = [own, inbox, notices];
    remember(client, scope);
    for (const key of keys) client.setQueryData(key, {});
    const stop = watchLiveNotices(client, scope);
    try {
      await vi.waitFor(() => expect(client.getQueryState(notices)?.isInvalidated).toBe(true));
      for (const key of keys) client.setQueryData(key, {});
      stream.send('event: notice\ndata: {"topic":"helpdesk","id":"opaque"}\n\n');
      const org = scope.access === "business";
      await vi.waitFor(() => expect(client.getQueryState(org ? own : inbox)?.isInvalidated).toBe(true));
      expect(client.getQueryState(org ? inbox : own)?.isInvalidated).toBe(false);
      expect(client.getQueryState(notices)?.isInvalidated).toBe(org);
    } finally { stop(); client.clear(); }
  });

  it("lee mensajes fraccionados y actualiza solo las consultas del tema admitido", async () => {
    const stream = streaming();
    const fetch = stubFetch(stream.response);
    const client = new QueryClient();
    const keys = [["whatsapp", "chats"], ["assistant", "business", "org-1", "actor-1", "detail"], ["forms", "definitions"], ["forms", "folders"], ["notifications"]];
    const home = ["organization-home"];
    for (const key of [...keys, home]) client.setQueryData(key, {});
    remember(client, business);
    const stop = watchLiveNotices(client, business);
    try {
      const [url, request] = fetch.mock.calls[0]!;
      expect(url).toBe("/api/live-notices");
      expect(request.credentials).toBe("omit");
      expect(new Headers(request.headers).get("authorization")).toBe("Bearer memory-only");
      await vi.waitFor(() => expect(keys.every((key) => client.getQueryState(key)?.isInvalidated)).toBe(true));
      // El Inicio se está abriendo cuando el canal se conecta: no se pide dos veces.
      expect(client.getQueryState(home)?.isInvalidated).toBe(false);
      for (const key of keys) client.setQueryData(key, {});
      stream.send(': comentario\r\nevent: notice\r\ndata: {"topic":"notifications",');
      stream.send('"id":"opaque"}\r\n\r\nevent: notice\ndata: {"topic":"unexpected","id":"opaque"}\n\n');
      // Un aviso personal puede ser algo para aprobar: relee también «Para resolver» y el menú de carpetas, que a quien aprueba se lo muestra.
      await vi.waitFor(() => expect([...keys.slice(3), home].every((key) => client.getQueryState(key)?.isInvalidated)).toBe(true));
      expect(keys.slice(0, 3).every((key) => !client.getQueryState(key)?.isInvalidated)).toBe(true);
      for (const key of keys) client.setQueryData(key, {});
      stream.send('event: resync\ndata: {}\n\n');
      await vi.waitFor(() => expect(keys.every((key) => client.getQueryState(key)?.isInvalidated)).toBe(true));
    } finally {
      stop();
    }
  });

  it.each([{ random: 0, wait: 500 }, { random: 1, wait: 3_000 }])(
    "junta los avisos seguidos de Formularios en una sola relectura a los $wait ms y no demora los otros temas", async ({ random, wait }) => {
      vi.useFakeTimers();
      vi.spyOn(Math, "random").mockReturnValue(random);
      const stream = streaming();
      stubFetch(stream.response);
      const client = new QueryClient();
      remember(client, business);
      const chats = ["whatsapp", "chats"];
      client.setQueryData(chats, {});
      const readFolders = vi.fn(() => Promise.resolve({}));
      const unsubscribe = new QueryObserver(client, { queryKey: ["forms", "folders", "menu"], queryFn: readFolders }).subscribe(() => {});
      const notice = (topic: string) => stream.send(`event: notice\ndata: {"topic":"${topic}","id":"org-1"}\n\n`);
      const stop = watchLiveNotices(client, business);
      try {
        await vi.advanceTimersByTimeAsync(0);
        readFolders.mockClear();
        const lists = [["entry", "list"], ["approvals", "pending"], ["catalogs", "list"]]
          .map((key) => ["forms", ...key, { page: 2 }]);
        const detail = ["forms", "entry", "detail", "draft"];
        for (const key of [...lists, detail]) client.setQueryData(key, {});
        client.setQueryData(chats, {});
        for (let index = 0; index < 10; index++) {
          notice("forms");
          await vi.advanceTimersByTimeAsync(1);
        }
        notice("whatsapp");
        await vi.advanceTimersByTimeAsync(0);
        expect(client.getQueryState(chats)?.isInvalidated).toBe(true);
        await vi.advanceTimersByTimeAsync(wait - 11);
        expect(readFolders).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);
        expect(readFolders).toHaveBeenCalledOnce();
        for (const key of lists) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
        expect(client.getQueryState(detail)?.isInvalidated).toBe(false);
        await vi.advanceTimersByTimeAsync(10_000);
        expect(readFolders).toHaveBeenCalledOnce();

        // El que llega después de la ventana abre otra.
        notice("forms");
        await vi.advanceTimersByTimeAsync(wait);
        expect(readFolders).toHaveBeenCalledTimes(2);
      } finally {
        stop();
        unsubscribe();
      }
    });

  it("al cortar el canal no relee los formularios que esperaban su ventana", async () => {
    vi.useFakeTimers();
    const stream = streaming();
    stubFetch(stream.response);
    const client = new QueryClient();
    const folders = ["forms", "folders"];
    remember(client, business);
    const stop = watchLiveNotices(client, business);
    await vi.advanceTimersByTimeAsync(0);
    client.setQueryData(folders, {});
    stream.send('event: notice\ndata: {"topic":"forms","id":"org-1"}\n\n');
    await vi.advanceTimersByTimeAsync(100);
    stop();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(client.getQueryState(folders)?.isInvalidated).toBe(false);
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
