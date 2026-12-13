import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useResourceOptions } from "./useResourceOptions";

afterEach(() => vi.useRealTimers());

describe("un buscador compartido pide una sola vez", () => {
  it("cinco letras escritas seguidas hacen un solo pedido", async () => {
    vi.useFakeTimers();
    const queryFn = vi.fn(async (_query: { search?: string | null }) => ({ items: [] as { id: string }[], page: 1, pageSize: 10, hasNext: false, totalCount: 0 }));
    const client = new QueryClient();
    const resource = { queryKeyRoot: ["opciones"], id: (item: { id: string }) => item.id, queryFn };
    const { result } = renderHook(() => useResourceOptions(resource), {
      wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
    });
    await act(() => vi.advanceTimersByTimeAsync(0));
    queryFn.mockClear();

    for (const typed of ["m", "ma", "mar", "mart", "marta"]) {
      act(() => result.current.remote.onSearch(typed));
      await act(() => vi.advanceTimersByTimeAsync(100));
    }
    expect(queryFn).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(300));

    expect(queryFn).toHaveBeenCalledTimes(1);
    expect(queryFn.mock.calls[0]?.[0]).toMatchObject({ search: "marta" });
  });
});
