import { invalidateLiveNotices } from "@/shared/api/liveNotices";
import { act, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { resetHttpClient } from "@/shared/api/httpClient";
import { createQueryClient } from "@/shared/api/queryClient";
import type { MeResponse } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { platformUntakenQueryKey, untakenQueryKey } from "../api/untaken";
import { whatsappMember, whatsappOwner } from "../test/support";
import { PlatformUntakenBadge, UntakenBadge } from "./UntakenBadge";

const businessScope = { access: "business", tenantId: "org", userId: "member" } as const;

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
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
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

  // KAN-30: viene del Inicio con 5 (2 + 3) y, mientras atiende Clientes, entran 2 chats a Internos: el aviso sube el contador a 7.
  it("con las dos bandejas, dentro de Chats un aviso trae lo nuevo de la otra bandeja", async () => {
    vi.useFakeTimers();
    const calls = untakenServer((request) => ({ customers: 2, internal: request === 1 ? 3 : 5 }));

    const { router, client } = mountBadge("/org", "organization", { client: createQueryClient(), me: whatsappOwner });
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(screen.getByRole("status")).toHaveTextContent("5");

    await act(async () => { await router.navigate("/org/whatsapp/chats"); });
    await act(() => invalidateLiveNotices(client, businessScope, "whatsapp"));
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(calls.count).toBe(2);
    expect(screen.getByRole("status")).toHaveTextContent("7");

    // Sin avisos, no hace más pedidos dentro de Chats.
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(calls.count).toBe(2);
  });

  it("fuera de la bandeja muestra la suma, se actualiza por aviso sin pedidos en reposo", async () => {
    vi.useFakeTimers();
    let requests = 0;
    server.use(http.get("/api/organization/whatsapp/untaken", () => {
      requests++;
      return HttpResponse.json({ customers: 2, internal: requests });
    }));

    const { client } = mountBadge("/org/whatsapp/contactos", "organization");
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(requests).toBe(1);
    expect(screen.getByRole("status")).toHaveTextContent("3");

    // Sin avisos, no repite la lectura.
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(requests).toBe(1);

    // Un aviso actualiza el contador.
    await act(() => invalidateLiveNotices(client, businessScope, "whatsapp"));
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(requests).toBe(2);
    expect(screen.getByRole("status")).toHaveTextContent("4");

    // En reposo no repite la lectura.
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(requests).toBe(2);
  });
});

describe("PlatformUntakenBadge", () => {
  it.each(["/plataforma/whatsapp", "/plataforma/whatsapp/consultas/c-123"])("en Consultas (%s) no sondea ni duplica pedidos y muestra el valor en caché", async (path) => {
    vi.useFakeTimers();
    let requests = 0;
    server.use(http.get("/api/platform/whatsapp/untaken", () => {
      requests++;
      return HttpResponse.json({ untaken: 5 });
    }));

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(platformUntakenQueryKey, 4);
    mountBadge(path, "platform", { client });

    expect(screen.getByRole("status")).toHaveTextContent("4");
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(requests).toBe(0);
  });

  it("fuera de Consultas consulta /api/platform/whatsapp/untaken, se actualiza por aviso sin pedidos en reposo", async () => {
    vi.useFakeTimers();
    let requests = 0;
    server.use(http.get("/api/platform/whatsapp/untaken", () => {
      requests++;
      return HttpResponse.json({ untaken: requests + 1 });
    }));

    const { client } = mountBadge("/plataforma/whatsapp/bot", "platform");
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(requests).toBe(1);
    expect(screen.getByRole("status")).toHaveTextContent("2");

    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(requests).toBe(1);

    await act(() => invalidateLiveNotices(client, { access: "platform", tenantId: null, userId: "operator" }, "whatsapp"));
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(requests).toBe(2);
    expect(screen.getByRole("status")).toHaveTextContent("3");

    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(requests).toBe(2);
  });
});
