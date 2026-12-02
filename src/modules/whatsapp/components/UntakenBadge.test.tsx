import { act, render, screen } from "@testing-library/react";
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { resetHttpClient } from "@/shared/api/httpClient";
import { createQueryClient } from "@/shared/api/queryClient";
import type { MeResponse } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { platformUntakenQueryKey, untakenQueryKey, untakenRefetchInterval } from "../api/untaken";
import { whatsappMember, whatsappOwner } from "../test/support";
import { PlatformUntakenBadge, UntakenBadge } from "./UntakenBadge";

/** El globo en `path`, con la sesión `me` si la hay; el router deja navegar sin desmontarlo, como el menú de la app. */
function mountBadge(path: string, variant: "organization" | "platform", options: { client?: QueryClient; me?: MeResponse } = {}) {
  const queryClient = options.client ?? new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (options.me) queryClient.setQueryData(currentUserQueryKey, options.me);
  const Badge = variant === "platform" ? PlatformUntakenBadge : UntakenBadge;
  const router = createMemoryRouter([{ path: "*", element: <Badge>{(count) => <span role="status">{count}</span>}</Badge> }], { initialEntries: [path] });
  const view = render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>);
  return { ...view, client: queryClient, router };
}

/** `/untaken` con los sin tomar de cada bandeja que devuelve el servidor en cada pedido; cuenta los pedidos. */
function untakenServer(answer: (request: number) => { customers: number | null; internal: number | null }) {
  const calls = { count: 0 };
  server.use(http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json(answer(++calls.count))));
  return calls;
}

afterEach(() => {
  focusManager.setFocused(undefined);
  vi.useRealTimers();
  resetHttpClient();
});

describe("UntakenBadge", () => {
  // Con una sola bandeja, la lista de Chats trae su contador y lo copia al menú: no hace falta otro pedido.
  it.each(["/org/whatsapp/chats", "/org/whatsapp/chats/c-123"])("con una sola bandeja, en Chats (%s) no sondea y muestra lo que copió la lista", async (path) => {
    vi.useFakeTimers();
    const calls = untakenServer(() => ({ customers: 4, internal: null }));

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(untakenQueryKey, { customers: 3, internal: null });
    mountBadge(path, "organization", { client, me: whatsappMember("whatsapp.customers") });

    expect(screen.getByRole("status")).toHaveTextContent("3");
    await act(async () => { await vi.advanceTimersByTimeAsync(untakenRefetchInterval * 2); });
    expect(calls.count).toBe(0);
  });

  // KAN-30: la lista de Chats trae solo los sin tomar de la bandeja abierta. Al recargar en Clientes (2) con 3 en Internos,
  // el menú pide `/untaken` y dice 5, no 2.
  it("con las dos bandejas, al recargar en Chats pide /untaken y suma la otra bandeja", async () => {
    vi.useFakeTimers();
    const calls = untakenServer(() => ({ customers: 2, internal: 3 }));

    mountBadge("/org/whatsapp/chats", "organization", { client: createQueryClient(), me: whatsappOwner });
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(calls.count).toBe(1);
    expect(screen.getByRole("status")).toHaveTextContent("5");
  });

  // KAN-30: viene del Inicio con 5 (2 + 3) y, mientras atiende Clientes, entran 2 chats a Internos: el siguiente sondeo sube a 7.
  it("con las dos bandejas, dentro de Chats el siguiente sondeo trae lo nuevo de la otra bandeja", async () => {
    vi.useFakeTimers();
    const calls = untakenServer((request) => ({ customers: 2, internal: request === 1 ? 3 : 5 }));

    const { router } = mountBadge("/org", "organization", { client: createQueryClient(), me: whatsappOwner });
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(screen.getByRole("status")).toHaveTextContent("5");

    await act(async () => { await router.navigate("/org/whatsapp/chats"); });
    await act(async () => { await vi.advanceTimersByTimeAsync(untakenRefetchInterval); });
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(calls.count).toBe(2);
    expect(screen.getByRole("status")).toHaveTextContent("7");

    // Con la pestaña en segundo plano tampoco sondea dentro de Chats.
    focusManager.setFocused(false);
    await act(async () => { await vi.advanceTimersByTimeAsync(untakenRefetchInterval * 2); });
    expect(calls.count).toBe(2);
  });

  it("fuera de la bandeja muestra la suma, espacia el sondeo a 30 s y no sondea en segundo plano", async () => {
    vi.useFakeTimers();
    let requests = 0;
    server.use(http.get("/api/organization/whatsapp/untaken", () => {
      requests++;
      return HttpResponse.json({ customers: 2, internal: requests });
    }));

    mountBadge("/org/whatsapp/contactos", "organization");
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(requests).toBe(1);
    expect(screen.getByRole("status")).toHaveTextContent("3");

    // A los 10 s todavía no volvió a sondear (se espació a 30 s).
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(requests).toBe(1);

    // Al cumplirse los 30 s sondea una vez y actualiza el contador.
    await act(async () => { await vi.advanceTimersByTimeAsync(untakenRefetchInterval - 10_000); });
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(requests).toBe(2);
    expect(screen.getByRole("status")).toHaveTextContent("4");

    // Con la pestaña en segundo plano no sondea.
    focusManager.setFocused(false);
    await act(async () => { await vi.advanceTimersByTimeAsync(untakenRefetchInterval * 2); });
    expect(requests).toBe(2);
  });
});

describe("PlatformUntakenBadge", () => {
  it.each(["/plataforma/whatsapp", "/plataforma/whatsapp/consultas/c-123"])("en Consultas (%s) no sondea ni duplica pedidos y muestra el valor en caché", async (path) => {
    vi.useFakeTimers();
    let requests = 0;
    server.use(http.get("/api/platform/whatsapp/conversations", () => {
      requests++;
      return HttpResponse.json({
        conversations: { items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false },
        counts: { customers: 0, internal: 0, untaken: 5 },
      });
    }));

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(platformUntakenQueryKey, 4);
    mountBadge(path, "platform", { client });

    expect(screen.getByRole("status")).toHaveTextContent("4");
    await act(async () => { await vi.advanceTimersByTimeAsync(untakenRefetchInterval * 2); });
    expect(requests).toBe(0);
  });

  it("fuera de Consultas pide pageSize=10, espacia el sondeo a 30 s y no sondea en segundo plano", async () => {
    vi.useFakeTimers();
    const pageSizesRequested: Array<string | null> = [];
    server.use(http.get("/api/platform/whatsapp/conversations", ({ request }) => {
      pageSizesRequested.push(new URL(request.url).searchParams.get("pageSize"));
      return HttpResponse.json({
        conversations: { items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false },
        counts: { customers: 0, internal: 0, untaken: pageSizesRequested.length + 1 },
      });
    }));

    mountBadge("/plataforma/whatsapp/bot", "platform");
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(pageSizesRequested).toEqual(["10"]);
    expect(screen.getByRole("status")).toHaveTextContent("2");

    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(pageSizesRequested).toHaveLength(1);

    await act(async () => { await vi.advanceTimersByTimeAsync(untakenRefetchInterval - 10_000); });
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(pageSizesRequested).toEqual(["10", "10"]);
    expect(screen.getByRole("status")).toHaveTextContent("3");

    focusManager.setFocused(false);
    await act(async () => { await vi.advanceTimersByTimeAsync(untakenRefetchInterval * 2); });
    expect(pageSizesRequested).toHaveLength(2);
  });
});
