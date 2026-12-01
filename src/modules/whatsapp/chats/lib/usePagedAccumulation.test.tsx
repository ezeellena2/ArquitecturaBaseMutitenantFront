import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/shared/api/ApiError";
import { mergeUniqueById, usePagedAccumulation } from "./usePagedAccumulation";

interface TestItem {
  readonly id: string;
  readonly label: string;
}

interface TestPage {
  readonly items: readonly TestItem[];
  readonly hasNext: boolean;
}

function wrapperWithClient(staleTime?: number) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime } } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { client, Wrapper };
}

describe("mergeUniqueById", () => {
  it("deduplica elementos desplazados entre páginas conservando la versión de la página más reciente", () => {
    const merged = mergeUniqueById<TestItem>([
      [{ id: "3", label: "nuevo" }, { id: "2", label: "actualizado" }],
      [{ id: "2", label: "viejo" }, { id: "1", label: "primero" }],
    ]);
    expect(merged).toEqual([
      { id: "3", label: "nuevo" },
      { id: "2", label: "actualizado" },
      { id: "1", label: "primero" },
    ]);
  });
});

describe("usePagedAccumulation", () => {
  it("acumula páginas sucesivas sin tope en 100 y sin reemplazar las anteriores", async () => {
    const all: TestItem[] = Array.from({ length: 150 }, (_, index) => ({ id: `item-${index + 1}`, label: `Ítem ${index + 1}` }));
    const fetchPage = vi.fn(async (page: number, pageSize: number): Promise<TestPage> => {
      const start = (page - 1) * pageSize;
      return { items: all.slice(start, start + pageSize), hasNext: start + pageSize < all.length };
    });
    const { client, Wrapper } = wrapperWithClient();
    const { result } = renderHook(() => usePagedAccumulation({
      resetKey: "inbox",
      pageSize: 50,
      queryKey: (page, pageSize) => ["test-list", page, pageSize],
      queryFn: (page, pageSize) => fetchPage(page, pageSize),
      selectItems: (data) => data.items,
      hasNext: (data) => data.hasNext,
    }), { wrapper: Wrapper });

    await waitFor(() => expect(result.current.items).toHaveLength(50));
    expect(result.current.hasMore).toBe(true);

    act(() => { result.current.loadMore(); });
    await waitFor(() => expect(result.current.items).toHaveLength(100));
    expect(result.current.hasMore).toBe(true);

    act(() => { result.current.loadMore(); });
    await waitFor(() => expect(result.current.items).toHaveLength(150));
    expect(result.current.hasMore).toBe(false);
    expect(result.current.items[0]?.id).toBe("item-1");
    expect(result.current.items[149]?.id).toBe("item-150");
    client.clear();
  });

  it("reinicia a una página cuando cambia resetKey y reintenta una página extra fallida sin saltar números", async () => {
    let failSecond = true;
    const fetchPage = vi.fn(async (key: string, page: number): Promise<TestPage> => {
      if (key === "a" && page === 2 && failSecond) {
        failSecond = false;
        throw new Error("fallo transitorio");
      }
      return { items: [{ id: `${key}-${page}`, label: `${key}-${page}` }], hasNext: page < 3 };
    });
    const { client, Wrapper } = wrapperWithClient();
    const hook = renderHook(({ key }) => usePagedAccumulation({
      resetKey: key,
      pageSize: 50,
      queryKey: (page) => ["test-retry", key, page],
      queryFn: (page) => fetchPage(key, page),
      selectItems: (data) => data.items,
      hasNext: (data) => data.hasNext,
    }), { wrapper: Wrapper, initialProps: { key: "a" } });

    await waitFor(() => expect(hook.result.current.items.map((item) => item.id)).toEqual(["a-1"]));
    act(() => { hook.result.current.loadMore(); });
    await waitFor(() => expect(fetchPage).toHaveBeenCalledWith("a", 2));
    // Al reintentar tras error en página 2, reintenta la página 2 sin saltar a la 3.
    await waitFor(() => expect(hook.result.current.isLoadingMore).toBe(false));
    act(() => { hook.result.current.loadMore(); });
    await waitFor(() => expect(hook.result.current.items.map((item) => item.id)).toEqual(["a-1", "a-2"]));

    hook.rerender({ key: "b" });
    await waitFor(() => expect(hook.result.current.items.map((item) => item.id)).toEqual(["b-1"]));
    expect(fetchPage).not.toHaveBeenCalledWith("b", 2);
    client.clear();
  });

  // KAN-124: al entrar un mensaje nuevo en la página 1 con dos páginas cargadas, el último de la 1 (m11) pasa a la 2.
  it("relee las páginas posteriores cuando cambia la página 1 y evita huecos sin releer si no cambiaron los ids", async () => {
    let all: TestItem[] = Array.from({ length: 60 }, (_, index) => {
      const number = 60 - index;
      return { id: `m${number}`, label: `Mensaje ${number}` };
    });
    const fetchPage = vi.fn(async (page: number, pageSize: number): Promise<TestPage> => {
      const start = (page - 1) * pageSize;
      return { items: all.slice(start, start + pageSize), hasNext: start + pageSize < all.length };
    });
    const { client, Wrapper } = wrapperWithClient();
    const { result } = renderHook(() => usePagedAccumulation({
      resetKey: "chat-1",
      pageSize: 50,
      queryKey: (page, pageSize) => ["kan-124", page, pageSize],
      queryFn: (page, pageSize) => fetchPage(page, pageSize),
      selectItems: (data) => data.items,
      hasNext: (data) => data.hasNext,
      refetchInterval: false,
    }), { wrapper: Wrapper });

    await waitFor(() => expect(result.current.items).toHaveLength(50));
    act(() => { result.current.loadMore(); });
    await waitFor(() => expect(result.current.items).toHaveLength(60));
    expect(result.current.hasMore).toBe(false);
    expect(fetchPage.mock.calls.filter(([page]) => page === 2)).toHaveLength(1);

    // Llega m61: página 1 pasa a m61..m12 y m11 se corre a página 2.
    all = [{ id: "m61", label: "Mensaje 61" }, ...all];
    await act(async () => { await result.current.refetchFirst(); });

    await waitFor(() => expect(result.current.items).toHaveLength(61));
    expect(result.current.items.map((item) => item.id)).toEqual(all.map((item) => item.id));
    expect(result.current.items.some((item) => item.id === "m11")).toBe(true);
    expect(new Set(result.current.items.map((item) => item.id)).size).toBe(61);
    expect(fetchPage.mock.calls.filter(([page]) => page === 2)).toHaveLength(2);

    // Un sondeo siguiente sin ítems nuevos (solo cambia un estado/etiqueta) no relee la página 2.
    all = [{ id: "m61", label: "Mensaje 61 (leído)" }, ...all.slice(1)];
    await act(async () => { await result.current.refetchFirst(); });
    await waitFor(() => expect(result.current.items[0]?.label).toBe("Mensaje 61 (leído)"));
    expect(fetchPage.mock.calls.filter(([page]) => page === 2)).toHaveLength(2);

    // En la bandeja, una conversación de la página 1 que recibe un mensaje sube al primer lugar: cambia el orden pero no
    // el borde con la página 2, así que tampoco la relee (cada sondeo de una bandeja activa la releería entera).
    all = [all[20]!, ...all.slice(0, 20), ...all.slice(21)];
    await act(async () => { await result.current.refetchFirst(); });
    await waitFor(() => expect(result.current.items[0]?.id).toBe("m41"));
    expect(result.current.items.map((item) => item.id)).toEqual(all.map((item) => item.id));
    expect(fetchPage.mock.calls.filter(([page]) => page === 2)).toHaveLength(2);
    client.clear();
  });

  it("sincroniza múltiples páginas cargadas ante varios ingresos nuevos y reabre hasMore si quedan ítems más viejos", async () => {
    let all: TestItem[] = Array.from({ length: 30 }, (_, index) => {
      const number = 30 - index;
      return { id: `m${number}`, label: `Mensaje ${number}` };
    });
    const fetchPage = vi.fn(async (page: number, pageSize: number): Promise<TestPage> => {
      const start = (page - 1) * pageSize;
      return { items: all.slice(start, start + pageSize), hasNext: start + pageSize < all.length };
    });
    const { client, Wrapper } = wrapperWithClient();
    const { result } = renderHook(() => usePagedAccumulation({
      resetKey: "chat-multi",
      pageSize: 10,
      queryKey: (page, pageSize) => ["kan-124-multi", page, pageSize],
      queryFn: (page, pageSize) => fetchPage(page, pageSize),
      selectItems: (data) => data.items,
      hasNext: (data) => data.hasNext,
    }), { wrapper: Wrapper });

    await waitFor(() => expect(result.current.items).toHaveLength(10));
    act(() => { result.current.loadMore(); });
    await waitFor(() => expect(result.current.items).toHaveLength(20));
    act(() => { result.current.loadMore(); });
    await waitFor(() => expect(result.current.items).toHaveLength(30));
    expect(result.current.hasMore).toBe(false);

    all = [{ id: "m32", label: "Mensaje 32" }, { id: "m31", label: "Mensaje 31" }, ...all];
    await act(async () => { await result.current.refetchFirst(); });

    await waitFor(() => expect(result.current.items.map((item) => item.id)).toEqual(all.slice(0, 30).map((item) => item.id)));
    expect(result.current.hasMore).toBe(true);
    expect(fetchPage.mock.calls.filter(([page]) => page === 2)).toHaveLength(2);
    expect(fetchPage.mock.calls.filter(([page]) => page === 3)).toHaveLength(2);
    client.clear();
  });

  it("no reintenta automáticamente una página posterior que respondió 429", async () => {
    let all: TestItem[] = Array.from({ length: 20 }, (_, index) => ({ id: `m${20 - index}`, label: `M${20 - index}` }));
    const fetchPage = vi.fn(async (page: number, pageSize: number): Promise<TestPage> => {
      if (page === 2) throw new ApiError(429, { code: "Security.RateLimit.Exceeded", retryAfter: 30 });
      const start = (page - 1) * pageSize;
      return { items: all.slice(start, start + pageSize), hasNext: start + pageSize < all.length };
    });
    const { client, Wrapper } = wrapperWithClient();
    const { result } = renderHook(() => usePagedAccumulation({
      resetKey: "chat-429",
      pageSize: 10,
      queryKey: (page, pageSize) => ["kan-124-429", page, pageSize],
      queryFn: (page, pageSize) => fetchPage(page, pageSize),
      selectItems: (data) => data.items,
      hasNext: (data) => data.hasNext,
    }), { wrapper: Wrapper });

    await waitFor(() => expect(result.current.items).toHaveLength(10));
    act(() => { result.current.loadMore(); });
    await waitFor(() => expect(fetchPage.mock.calls.filter(([page]) => page === 2)).toHaveLength(1));
    await waitFor(() => expect(result.current.isLoadingMore).toBe(false));

    // Cambia la página 1 mientras página 2 tiene un 429: nunca se repite sola.
    all = [{ id: "m21", label: "M21" }, ...all];
    await act(async () => { await result.current.refetchFirst(); });
    await waitFor(() => expect(result.current.items[0]?.id).toBe("m21"));
    expect(fetchPage.mock.calls.filter(([page]) => page === 2)).toHaveLength(1);
    client.clear();
  });

  // «Lo que carga no mueve lo que ya se ve»: al buscar, la página 1 anterior se ve hasta que llega la nueva, y su
  // `placeholderData` recibe la consulta anterior para decidir (la bandeja no muestra las filas de la otra).
  it("muestra la página 1 anterior mientras carga la de otra búsqueda, si placeholderData la acepta", async () => {
    const gates = new Map<string, () => void>();
    const fetchPage = vi.fn((scope: string, search: string): Promise<TestPage> => new Promise((resolve) => {
      const respond = () => resolve({ items: [{ id: `${scope}-${search}`, label: `${scope}-${search}` }], hasNext: true });
      if (search === "") respond(); else gates.set(`${scope}-${search}`, respond);
    }));
    const { client, Wrapper } = wrapperWithClient();
    const hook = renderHook(({ scope, search }) => usePagedAccumulation({
      resetKey: `${scope}|${search}`,
      pageSize: 10,
      queryKey: (page) => ["test-placeholder", scope, search, page],
      queryFn: () => fetchPage(scope, search),
      selectItems: (data) => data.items,
      hasNext: (data) => data.hasNext,
      placeholderData: (previous, previousQuery) => previousQuery?.queryKey[1] === scope ? previous : undefined,
    }), { wrapper: Wrapper, initialProps: { scope: "customers", search: "" } });

    await waitFor(() => expect(hook.result.current.items.map((item) => item.id)).toEqual(["customers-"]));
    hook.rerender({ scope: "customers", search: "pere" });
    await waitFor(() => expect(fetchPage).toHaveBeenCalledWith("customers", "pere"));
    expect(hook.result.current.items.map((item) => item.id)).toEqual(["customers-"]);
    expect(hook.result.current.firstPage).toBeDefined();
    expect(hook.result.current.isPlaceholderData).toBe(true);
    expect(hook.result.current.hasMore).toBe(false);

    act(() => { gates.get("customers-pere")?.(); });
    await waitFor(() => expect(hook.result.current.items.map((item) => item.id)).toEqual(["customers-pere"]));
    expect(hook.result.current.isPlaceholderData).toBe(false);

    // Otra bandeja: el comparador no acepta las filas de la anterior, así que no se ven mientras llegan las nuevas.
    hook.rerender({ scope: "internal", search: "pere" });
    await waitFor(() => expect(fetchPage).toHaveBeenCalledWith("internal", "pere"));
    expect(hook.result.current.items).toEqual([]);
    expect(hook.result.current.firstPage).toBeUndefined();
    act(() => { gates.get("internal-pere")?.(); });
    await waitFor(() => expect(hook.result.current.items.map((item) => item.id)).toEqual(["internal-pere"]));
    client.clear();
  });

  it("no relee páginas posteriores mientras enabled es false y sincroniza al volver a habilitarse", async () => {
    let all: TestItem[] = Array.from({ length: 15 }, (_, index) => ({ id: `m${15 - index}`, label: `M${15 - index}` }));
    const fetchPage = vi.fn(async (page: number, pageSize: number): Promise<TestPage> => {
      const start = (page - 1) * pageSize;
      return { items: all.slice(start, start + pageSize), hasNext: start + pageSize < all.length };
    });
    // Con staleTime real (30 s), habilitar de nuevo no relee página 2 por sí solo: lo hace el efecto al ver el cambio en página 1.
    const { client, Wrapper } = wrapperWithClient(30_000);
    const hook = renderHook(({ enabled }) => usePagedAccumulation({
      resetKey: "chat-enabled",
      pageSize: 10,
      queryKey: (page, pageSize) => ["kan-124-enabled", page, pageSize],
      queryFn: (page, pageSize) => fetchPage(page, pageSize),
      selectItems: (data) => data.items,
      hasNext: (data) => data.hasNext,
      enabled,
    }), { wrapper: Wrapper, initialProps: { enabled: true } });

    await waitFor(() => expect(hook.result.current.items).toHaveLength(10));
    act(() => { hook.result.current.loadMore(); });
    await waitFor(() => expect(hook.result.current.items).toHaveLength(15));
    expect(fetchPage.mock.calls.filter(([page]) => page === 2)).toHaveLength(1);

    hook.rerender({ enabled: false });
    all = [{ id: "m16", label: "M16" }, ...all];
    act(() => {
      client.setQueryData(["kan-124-enabled", 1, 10], { items: all.slice(0, 10), hasNext: true });
    });
    expect(fetchPage.mock.calls.filter(([page]) => page === 2)).toHaveLength(1);

    hook.rerender({ enabled: true });
    await waitFor(() => expect(hook.result.current.items).toHaveLength(16));
    expect(hook.result.current.items.map((item) => item.id)).toEqual(all.map((item) => item.id));
    expect(fetchPage.mock.calls.filter(([page]) => page === 2)).toHaveLength(2);
    client.clear();
  });
});
