import { render, renderHook, act, fireEvent, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createMemoryRouter, MemoryRouter, RouterProvider, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { selectSession } from "@/auth/sessionScope";
import { useFilters } from "./useFilters";
import { usePagination } from "./usePagination";
import { useQueryUpdate } from "./useQueryUpdate";

const claves = ["isActive", "role", "createdWithinDays"] as const;

function wrapperFor(url: string) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>;
  };
}

/// Los filtros y el paginado escriben en la misma query string: se prueban juntos, porque el riesgo real es
/// que uno pise lo del otro.
function renderFilters(url: string) {
  return renderHook(
    () => ({ filters: useFilters(claves), pagination: usePagination(), location: useLocation() }),
    { wrapper: wrapperFor(url) },
  );
}

describe("useFilters", () => {
  it("reads the filters from the URL", () => {
    const { result } = renderFilters("/usuarios?isActive=false&role=Admin&page=3");

    expect(result.current.filters.values.isActive).toBe("false");
    expect(result.current.filters.values.role).toBe("Admin");
    expect(result.current.filters.values.createdWithinDays).toBeUndefined();
    expect(result.current.filters.active).toEqual(["isActive", "role"]);
  });

  it("writes a filter to the URL and leaves the ones that are not set out of it", () => {
    const { result } = renderFilters("/usuarios");

    act(() => result.current.filters.setFilter("role", "Admin"));

    expect(result.current.location.search).toBe("?role=Admin");
  });

  it("takes a filter out of the URL instead of writing it empty", () => {
    const { result } = renderFilters("/usuarios?role=Admin");

    act(() => result.current.filters.setFilter("role", undefined));

    expect(result.current.location.search).toBe("");
  });

  it("goes back to the first page when a filter changes", () => {
    // Si no, se puede quedar parada en una página que con el filtro nuevo ya no existe, y el listado se ve
    // vacío por un motivo que no tiene nada que ver con el filtro.
    const { result } = renderFilters("/usuarios?page=3");

    act(() => result.current.filters.setFilter("isActive", "true"));

    expect(result.current.pagination.page).toBe(1);
    expect(result.current.location.search).toBe("?isActive=true");
  });

  it("clears every filter and the search, and keeps the sort", () => {
    // El orden no es un filtro: no cambia qué filas hay, solo en qué orden. Limpiar los filtros no tiene
    // por qué devolver la tabla al orden por omisión.
    const { result } = renderFilters("/usuarios?isActive=false&role=Admin&search=ana&sort=-email&page=2");

    act(() => result.current.filters.clear());

    expect(result.current.filters.active).toEqual([]);
    expect(result.current.pagination.search).toBeUndefined();
    expect(result.current.pagination.page).toBe(1);
    expect(result.current.pagination.sort).toBe("-email");
  });
});

const labels = { status: "Estado", company: "Empresa", start: "Inicio" };

function List() {
  const status = useFilters(["estado"] as const);
  const company = useFilters(["empresa"] as const);
  const pagination = usePagination();
  return <>
    <button onClick={() => status.setFilter("estado", "ok")}>{labels.status}</button>
    <button onClick={() => company.setFilter("empresa", "A")}>{labels.company}</button>
    <output>{[status.values.estado, company.values.empresa, pagination.page].join("/")}</output>
  </>;
}

function openList() {
  const router = createMemoryRouter([
    { path: "/inicio", element: <p>{labels.start}</p> },
    { path: "/lista", id: "lista", element: <List />, loader: () => new Promise<null>(resolve => {
      setTimeout(() => resolve(null), 550);
    }) },
  ], {
    hydrationData: { loaderData: { lista: null } },
    initialEntries: ["/inicio", { pathname: "/lista", search: "?page=2&sort=name", state: { listOrigin: "/inicio" } }],
  });
  const { unmount } = render(<RouterProvider router={router} />);
  return { router, unmount };
}

const profile = { iss: "https://example.test", aud: "web", sub: "ana", iat: 1, exp: 4102444800, access: "business", tenant_id: "A" };

describe("navegación pendiente de un listado", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    selectSession(profile);
  });
  afterEach(() => {
    act(() => selectSession(undefined));
    vi.useRealTimers();
  });
  const choose = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const finish = () => act(async () => { await vi.advanceTimersByTimeAsync(550); });

  it("acumula los cambios del listado solo durante la misma visita y sesión", async () => {
    // Una regresión de composición. Comparar al final para ver todos los órdenes que pierden un dato.
    const results: Record<string, string> = {};
    for (const [first, second] of [["isActive", "role"], ["role", "isActive"]] as const) {
      const view = renderFilters("/usuarios?page=2&sort=name");
      const values = { role: "Admin", isActive: "true" };
      act(() => {
        view.result.current.filters.setFilter(first, values[first]);
        view.result.current.filters.setFilter(second, values[second]);
      });
      const { pagination, location } = view.result.current;
      expect(pagination.page).toBe(1);
      expect(pagination.sort).toBe("name");
      results[first] = location.search;
      view.unmount();
    }

    const panel = renderHook(() => ({
      users: useFilters(claves),
      members: useFilters(claves, "m_"),
      pagination: usePagination(),
      location: useLocation(),
    }), { wrapper: wrapperFor("/usuarios?page=2&m_page=3&search=ana") });
    act(() => {
      panel.result.current.users.setFilter("role", "Admin");
      panel.result.current.members.setFilter("role", "Lector");
      panel.result.current.users.clear();
      panel.result.current.pagination.setSort("name");
    });
    results.clear = panel.result.current.location.search;
    results.active = panel.result.current.users.active.join(",");
    panel.unmount();

    const sheet = renderHook(() => ({
      update: useQueryUpdate(), location: useLocation(),
    }), { wrapper: wrapperFor("/planilla?columns=fecha") });
    const previous = sheet.result.current.update;
    act(() => { selectSession({ ...profile, tenant_id: "B" }); selectSession(profile); });
    act(() => previous({ respuesta: "anterior" }));
    results.stale = sheet.result.current.location.search;
    act(() => {
      sheet.result.current.update({ versions: "3" });
      sheet.result.current.update({ sort: "fecha" });
    });
    results.sheet = sheet.result.current.location.search;
    sheet.unmount();

    for (const [first, second] of [["Estado", "Empresa"], ["Empresa", "Estado"]] as const) {
      const { router, unmount } = openList();
      expect(screen.getByRole("status")).toHaveTextContent("//2");
      choose(first);
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(router.state.navigation.state).toBe("loading");
      expect(router.state.location.search).toBe("?page=2&sort=name");
      if (first === "Empresa") act(() => selectSession({ ...profile, iat: 2 }));
      choose(second);
      await finish();
      results[first] = router.state.location.search;
      results[first + "Visible"] = screen.getByRole("status").textContent ?? "";
      expect(router.state.location.state).toEqual({ listOrigin: "/inicio" });
      await act(async () => { await router.navigate(-1); });
      expect(router.state.location.pathname).toBe("/inicio");
      unmount();
      router.dispose();
    }

    expect(results).toEqual({
      isActive: "?sort=name&isActive=true&role=Admin",
      role: "?sort=name&role=Admin&isActive=true",
      clear: "?m_role=Lector&sort=name", active: "",
      stale: "?columns=fecha", sheet: "?columns=fecha&versions=3&sort=fecha",
      Estado: "?sort=name&estado=ok&empresa=A", EstadoVisible: "ok/A/1",
      Empresa: "?sort=name&empresa=A&estado=ok", EmpresaVisible: "ok/A/1",
    });
  });

  it.each([["Estado", "Empresa"], ["Empresa", "Estado"]])("navegación terminada %s → %s", async (first, second) => {
    const { router } = openList();
    choose(first);
    await finish();
    expect(router.state.navigation.state).toBe("idle");
    choose(second);
    await finish();
    expect(screen.getByRole("status")).toHaveTextContent("ok/A/1");
    expect(Object.fromEntries(new URLSearchParams(router.state.location.search))).toEqual({ sort: "name", empresa: "A", estado: "ok" });
    router.dispose();
  });

  it("una navegación interrumpida no reaparece al volver a la lista", async () => {
    const { router } = openList();
    choose("Estado");
    await act(async () => { await router.navigate(-1); });
    act(() => { void router.navigate(1); });
    await finish();
    choose("Empresa");
    await finish();
    expect(screen.getByRole("status")).toHaveTextContent("/A/1");
    expect(router.state.location.search).toBe("?sort=name&empresa=A");
    router.dispose();
  });

  it.each([
    ["organización", { tenant_id: "B" }], ["cuenta", { sub: "otra" }], ["acceso", { access: "consumer" }],
  ] as const)("descarta la escritura anterior al cambiar de %s y volver", async (_, change) => {
    const { router } = openList();
    choose("Estado");
    act(() => { selectSession({ ...profile, ...change }); selectSession(profile); });
    choose("Empresa");
    await finish();
    expect(router.state.location.search).toBe("?sort=name&empresa=A");
    router.dispose();
  });
});
