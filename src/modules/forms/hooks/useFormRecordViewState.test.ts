import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as session from "@/auth/sessionScope";
import { recordScopeKey } from "../lib/recordFilters";
import { clearAllFormRecordStates, clearFormRecordState, useFormRecordViewState } from "./useFormRecordViewState";

const fieldChoice = "00000000-0000-4000-8000-000000000101";

function makeWrapper(initialEntry: string) {
  const router = createMemoryRouter(
    [
      { path: "/org/formularios/:id/respuestas", element: null },
      { path: "/org/formularios/:id/tablero", element: null },
      { path: "/org/formularios/:id/respuestas/:recordId/completa", element: null },
    ],
    { initialEntries: [initialEntry] },
  );
  function Wrapper({ children }: { children: ReactNode }) {
    return createElement(RouterProvider, {
      router: createMemoryRouter(
        [{ path: "*", element: children }],
        { initialEntries: [router.state.location.pathname + router.state.location.search] },
      ),
    });
  }
  return { Wrapper, router };
}

describe("useFormRecordViewState (E15 · F3)", () => {
  beforeEach(() => {
    clearAllFormRecordStates();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("mantiene búsqueda, personas, empresas y condiciones solo en memoria y escribe en la URL únicamente orden, versiones, columnas y ?respuesta", () => {
    const scope = recordScopeKey({ id: "u-1", activeTenantId: "t-delta" });
    let activeRouter!: ReturnType<typeof createMemoryRouter>;
    const renderAt = (entry: string) =>
      renderHook(
        () => useFormRecordViewState(scope, "f-1"),
        {
          wrapper: ({ children }: { children: ReactNode }) => {
            activeRouter = activeRouter ?? createMemoryRouter([{ path: "*", element: children }], { initialEntries: [entry] });
            return createElement(RouterProvider, { router: activeRouter });
          },
        },
      );

    const { result } = renderAt("/org/formularios/f-1/respuestas");

    act(() => {
      result.current.setPage(3);
      result.current.setSearch("texto privado confidencial");
      result.current.setCompanies(["comp-1"], { "company:comp-1": "Delta S.A." });
      result.current.setRespondents([{ kind: "Member", id: "m-1" }], { "respondent:Member:m-1": "Ana Gómez" });
      result.current.setReceived({ preset: "Last7Days" });
      result.current.setCondition({ fieldId: fieldChoice, operator: "in", values: ["opt-1"] }, { [`choice:${fieldChoice}:opt-1`]: "Aceros Rosario" });
    });
    act(() => { result.current.setSort(`field:${fieldChoice}`); });
    act(() => { result.current.setVersions([4, 3]); });
    act(() => { result.current.setColumnDiff([`field:${fieldChoice}:cuit`]); });
    act(() => { result.current.setQuickViewRecordId("rec-99"); });

    const search = activeRouter.state.location.search;
    const params = new URLSearchParams(search);
    expect([...params.keys()].sort()).toEqual(["columns", "respuesta", "sort", "versions"]);
    expect(params.get("sort")).toBe(`field:${fieldChoice}`);
    expect(params.get("versions")).toBe("4,3");
    expect(params.get("columns")).toBe(`field:${fieldChoice}:cuit`);
    expect(params.get("respuesta")).toBe("rec-99");

    // Nada privado ni paginación asoma jamás en URL ni en localStorage / sessionStorage.
    expect(search).not.toContain("privado");
    expect(search).not.toContain("m-1");
    expect(search).not.toContain("comp-1");
    expect(search).not.toContain("opt-1");
    expect(search).not.toContain("page");
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    // Cada cambio de filtro o de orden vuelve a la página 1, y «Limpiar todo» conserva el orden y las columnas.
    expect(result.current.page).toBe(1);
    expect(result.current.knownItems[`choice:${fieldChoice}:opt-1`]).toBe("Aceros Rosario");

    act(() => {
      result.current.setPage(2);
      result.current.clearAllFilters();
    });
    expect(result.current.page).toBe(1);
    expect(result.current.search).toBe("");
    expect(result.current.companies).toEqual([]);
    expect(result.current.respondents).toEqual([]);
    expect(result.current.received).toBeNull();
    expect(result.current.conditions).toEqual([]);
    expect(result.current.versions).toEqual([]);
    expect(result.current.sort).toBe(`field:${fieldChoice}`);
    expect(new URLSearchParams(activeRouter.state.location.search).get("sort")).toBe(`field:${fieldChoice}`);
    expect(new URLSearchParams(activeRouter.state.location.search).get("columns")).toBe(`field:${fieldChoice}:cuit`);
    expect(new URLSearchParams(activeRouter.state.location.search).get("versions")).toBeNull();
  });

  it("no revive empresas ni etiquetas al volver de otra sesión que nunca abrió Respuestas", () => {
    const scope = recordScopeKey({ id: "u-1", activeTenantId: "t-delta" });
    const { Wrapper } = makeWrapper("/org/formularios/f-1/respuestas");
    const firstSession = new AbortController();
    const signal = vi.spyOn(session, "sessionSignal").mockReturnValue(firstSession.signal);
    try {
      const first = renderHook(() => useFormRecordViewState(scope, "f-1"), { wrapper: Wrapper });
      act(() => first.result.current.setCompanies(["a", "b"], { "company/a": "Norte" }));
      expect(first.result.current.companies).toHaveLength(2);
      first.unmount();
      signal.mockReturnValue(new AbortController().signal);
      firstSession.abort();
      const again = renderHook(() => useFormRecordViewState(scope, "f-1"), { wrapper: Wrapper });
      expect(again.result.current.companies).toEqual([]);
      expect(again.result.current.knownItems).toEqual({});
    } finally {
      signal.mockRestore();
    }
  });

  it("comparte página y filtros en la misma organización y aísla o limpia todo al cambiar de organización o ante un 403", () => {
    const scopeDelta = recordScopeKey({ id: "u-1", activeTenantId: "t-delta" });
    const scopeBeta = recordScopeKey({ id: "u-1", activeTenantId: "t-beta" });
    const { Wrapper: Wrapper1 } = makeWrapper("/org/formularios/f-1/respuestas");

    const first = renderHook(() => useFormRecordViewState(scopeDelta, "f-1"), { wrapper: Wrapper1 });
    act(() => {
      first.result.current.setSearch("exclusivo delta");
      first.result.current.setCompanies(["norte", "sur"], { "company/norte": "Norte", "company/sur": "Sur" });
      first.result.current.setPage(4);
    });
    expect(first.result.current.page).toBe(4);
    first.unmount();

    // En «Tablero» del mismo formulario y misma organización se comparte el estado en memoria.
    const { Wrapper: WrapperTab } = makeWrapper("/org/formularios/f-1/tablero");
    const dashboard = renderHook(() => useFormRecordViewState(scopeDelta, "f-1"), { wrapper: WrapperTab });
    expect(dashboard.result.current.search).toBe("exclusivo delta");
    expect(dashboard.result.current.companies).toEqual(["norte", "sur"]);
    expect(dashboard.result.current.page).toBe(4);
    dashboard.unmount();

    // Al cambiar de organización (CAZADORES aislamiento), se descarta el ámbito anterior y no queda rastro.
    const { Wrapper: WrapperBeta } = makeWrapper("/org/formularios/f-1/respuestas");
    const beta = renderHook(() => useFormRecordViewState(scopeBeta, "f-1"), { wrapper: WrapperBeta });
    expect(beta.result.current.search).toBe("");
    expect(beta.result.current.companies).toEqual([]);
    expect(beta.result.current.knownItems).toEqual({});
    expect(beta.result.current.page).toBe(1);
    act(() => {
      beta.result.current.setSearch("dato beta");
    });
    act(() => {
      clearFormRecordState(scopeBeta, "f-1");
    });
    expect(beta.result.current.search).toBe("");
    beta.unmount();

    // Volver a t-delta tampoco revive lo que ya fue desalojado al cambiar de organización.
    const { Wrapper: WrapperDeltaAgain } = makeWrapper("/org/formularios/f-1/respuestas");
    const deltaAgain = renderHook(() => useFormRecordViewState(scopeDelta, "f-1"), { wrapper: WrapperDeltaAgain });
    expect(deltaAgain.result.current.search).toBe("");
    expect(deltaAgain.result.current.companies).toEqual([]);
    expect(deltaAgain.result.current.page).toBe(1);
  });
});
