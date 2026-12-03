import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { createMemoryRouter, Link, MemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextProps } from "react-oidc-context";
import { HttpResponse, http } from "msw";
import { routes } from "@/app/routes";
import { ApiError } from "@/shared/api/ApiError";
import { api } from "@/shared/api/httpClient";
import { publishAccessError, clearAccessError, getAccessError } from "@/shared/api/accessErrorStore";
import { createQueryClient } from "@/shared/api/queryClient";
import { FormatProvider } from "@/shared/format/useFormat";
import { toast } from "sonner";
import { rememberArrivalNotice, takeArrivalNotice } from "@/auth/arrivalNotice";
import i18n, { changeCulture, configureI18n } from "@/shared/i18n";
import { server } from "@/test/mocks/server";
import { visualBusiness } from "@/test/mocks/currentUsers";
import { AppBar } from "@/shared/ui/app/AppBar";
import { Toaster } from "@/shared/ui/sonner";
import { AppShell } from "./AppShell";
import { useNewVersion } from "./notifications/newVersion";

beforeAll(async () => {
  await configureI18n([
    { code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true },
    { code: "en-US", languageCode: "en", fallbackCulture: "es-AR", isEnabled: true, isDefault: false },
  ]);
});

afterEach(() => { vi.restoreAllMocks(); clearAccessError(); });

function renderShell(onReload = vi.fn()) {
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter><AppShell onReload={onReload}><main>{"Contenido"}</main></AppShell></MemoryRouter>
    </I18nextProvider>,
  );
  return onReload;
}

describe("AppShell", () => {
  // Tablero M-Avisos: si la pantalla tiene la barra de la app, la franja va debajo de ella y no arriba de todo.
  it("con la barra de la app, la franja sin conexión va debajo de la barra", () => {
    render(<I18nextProvider i18n={i18n}><MemoryRouter><AppShell onReload={vi.fn()}><AppBar title="Configuración" /></AppShell></MemoryRouter></I18nextProvider>);

    act(() => window.dispatchEvent(new Event("offline")));
    const banners = screen.getAllByRole("status", { name: "Sin conexión" });
    expect(banners).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Configuración" }).closest("header")!.nextElementSibling).toContainElement(banners[0]!);
    act(() => window.dispatchEvent(new Event("online")));
  });

  it("muestra la franja al perder conexión y la quita sola al volver", () => {
    renderShell();
    expect(screen.getByText("Contenido")).toBeInTheDocument();
    expect(screen.queryByText("Sin conexión")).not.toBeInTheDocument();

    act(() => window.dispatchEvent(new Event("offline")));
    expect(screen.getByRole("status", { name: "Sin conexión" })).toBeInTheDocument();

    act(() => window.dispatchEvent(new Event("online")));
    expect(screen.queryByText("Sin conexión")).not.toBeInTheDocument();
  });

  it("respeta el estado inicial sin conexión del navegador", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    renderShell();
    expect(screen.getByRole("status", { name: "Sin conexión" })).toBeInTheDocument();
  });

  // Base de la 12: la versión nueva se avisa en la campana, sin franja; la recarga es de la persona, al abrir el aviso.
  it("propaga el error de Vite y le pasa la versión nueva a la campana, sin franja ni recarga sola", async () => {
    const onReload = vi.fn();
    function Bell() {
      const version = useNewVersion();
      return version ? <button type="button" onClick={version.reload}>{version.detectedAtUtc}</button> : null;
    }
    render(<I18nextProvider i18n={i18n}><MemoryRouter><AppShell onReload={onReload}><Bell /></AppShell></MemoryRouter></I18nextProvider>);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    const event = new CustomEvent("vite:preloadError", { cancelable: true, detail: new Error("chunk") });

    act(() => window.dispatchEvent(event));

    expect(event.defaultPrevented).toBe(false);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^\d{4}-\d{2}-\d{2}T.*Z$/ })).toBeInTheDocument();
    expect(onReload).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button"));
    expect(onReload).toHaveBeenCalledOnce();
  });

  // «Criterio · Avisos» (Pantalla de error): la misma pieza que una ficha que no carga, con «Reintentar».
  it("contiene un fallo al pintar contenido con una acción manual traducida", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onReload = vi.fn();
    function Broken(): never { throw new Error("chunk"); }
    const { container } = render(<I18nextProvider i18n={i18n}><MemoryRouter>
      <AppShell onReload={onReload}><Broken /></AppShell>
    </MemoryRouter></I18nextProvider>);

    expect(screen.getByRole("heading", { name: "No pudimos abrir esta pantalla" })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    expect(onReload).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(onReload).toHaveBeenCalledOnce();
  });

  it("muestra la misma recuperación si falla la carga de una ruta", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const router = createMemoryRouter([{
      ...routes[0],
      loader: () => { throw new Error("chunk"); },
    }], { initialEntries: ["/"] });
    render(<I18nextProvider i18n={i18n}><RouterProvider router={router} /></I18nextProvider>);

    expect(await screen.findByRole("heading", { name: "No pudimos abrir esta pantalla" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });

  it("muestra la organización suspendida con su nombre del ProblemDetails", () => {
    const client = new QueryClient();
    const auth = { isAuthenticated: true, user: { profile: { access: "business" } } } as unknown as AuthContextProps;
    render(<I18nextProvider i18n={i18n}><AuthContext.Provider value={auth}><QueryClientProvider client={client}>
      <MemoryRouter><AppShell><main>{"Contenido"}</main></AppShell></MemoryRouter>
    </QueryClientProvider></AuthContext.Provider></I18nextProvider>);
    act(() => publishAccessError(new ApiError(403, { code: "Tenancy.Tenant.Suspended", organizationName: "Beta S.R.L.", tenantId: "beta" })));
    expect(screen.getByRole("heading", { name: "Beta S.R.L. está suspendida" })).toBeVisible();
    expect(screen.queryByText("Contenido")).not.toBeInTheDocument();
  });

  it("usa el ProblemDetails HTTP de tenant suspendido de la consulta principal para mostrar el estado de la organización", async () => {
    const tenantId = "be638f04-f371-451d-bbbe-729e99bdf8be";
    server.use(http.get("/api/protected-test", () => HttpResponse.json({
      type: "https://www.rfc-editor.org/rfc/rfc9110.html#name-403-forbidden",
      title: "Acceso denegado", status: 403, detail: "La organización está suspendida.",
      code: "Tenancy.Tenant.Suspended", traceId: "test-trace",
      organizationName: "Empresa A", tenantId,
    }, { status: 403 })));
    const client = createQueryClient({ queries: { retry: false } });
    const auth = { isAuthenticated: true, user: { profile: { access: "business" } } } as unknown as AuthContextProps;
    render(<I18nextProvider i18n={i18n}><AuthContext.Provider value={auth}><QueryClientProvider client={client}>
      <MemoryRouter><AppShell><main>{"Contenido"}</main></AppShell></MemoryRouter>
    </QueryClientProvider></AuthContext.Provider></I18nextProvider>);

    await act(async () => {
      await expect(client.fetchQuery({ queryKey: ["protegida"], queryFn: () => api.get("/api/protected-test"), meta: { silent: true, blocksView: true } }))
        .rejects.toBeInstanceOf(ApiError);
    });

    expect(screen.getByRole("heading", { name: "Empresa A está suspendida" })).toBeVisible();
    expect(screen.queryByText("Contenido")).not.toBeInTheDocument();
  });

  it("carga los otros perfiles desde /api/me pese al 403 de organización suspendida", async () => {
    server.use(http.get("/api/me", () => HttpResponse.json({
      id: "ana", displayName: "Ana", email: "ana@example.test", access: "business",
      activeTenantId: "beta", hasPersonalSpace: true, permissions: [], culture: "es-AR",
      timeZoneId: "America/Argentina/Buenos_Aires", currencyCode: "ARS",
      organizations: [
        { id: "beta", name: "Beta S.R.L.", roleName: null, status: "Suspended", memberStatus: "Active", isSelectable: false },
        { id: "delta", name: "Grupo Delta", roleName: null, status: "Active", memberStatus: "Active", isSelectable: true },
      ],
    })));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const auth = { isAuthenticated: true, user: { profile: { access: "business" } } } as unknown as AuthContextProps;
    render(<I18nextProvider i18n={i18n}><AuthContext.Provider value={auth}><QueryClientProvider client={client}>
      <MemoryRouter><AppShell><main>{"Contenido"}</main></AppShell></MemoryRouter>
    </QueryClientProvider></AuthContext.Provider></I18nextProvider>);
    act(() => publishAccessError(new ApiError(403, { code: "Tenancy.Tenant.Suspended", organizationName: "Beta S.R.L.", tenantId: "beta" })));
    expect(await screen.findByRole("button", { name: /Grupo Delta/ })).toBeVisible();
    expect(screen.getByRole("button", { name: /Personal.*Tu perfil personal/ })).toBeVisible();
    expect(screen.queryByRole("button", { name: /Beta S.R.L./ })).not.toBeInTheDocument();
  });

  it("muestra un 403 genérico en la misma ruta y limpia el bloqueo al volver al inicio", async () => {
    render(<I18nextProvider i18n={i18n}><MemoryRouter initialEntries={["/cuenta"]}>
      <AppShell><main>{"Contenido"}</main></AppShell>
    </MemoryRouter></I18nextProvider>);
    act(() => publishAccessError(new ApiError(403, { code: "Authorization.Forbidden" })));
    expect(screen.getByRole("status")).toHaveTextContent("No tenés permiso.");
    await userEvent.click(screen.getByRole("link", { name: "Volver al inicio" }));
    expect(screen.getByText("Contenido")).toBeVisible();
  });

  it("quita el 403 de una consulta al navegar por otra ruta", async () => {
    render(<I18nextProvider i18n={i18n}><MemoryRouter initialEntries={["/org/usuarios"]}>
      <Link to="/org">{"Ir a otra ruta"}</Link>
      <AppShell><main>{"Contenido nuevo"}</main></AppShell>
    </MemoryRouter></I18nextProvider>);
    act(() => publishAccessError(new ApiError(403, { code: "Authorization.Forbidden" })));
    expect(screen.getByRole("status")).toHaveTextContent("No tenés permiso.");

    await userEvent.click(screen.getByRole("link", { name: "Ir a otra ruta" }));

    expect(screen.getByText("Contenido nuevo")).toBeVisible();
    expect(getAccessError()).toBeNull();
  });

  it("conserva el layout de empresa y el nombre de la pantalla cuando una petición devuelve 403", async () => {
    server.use(http.get("/api/me", () => HttpResponse.json(visualBusiness)));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const auth = { isAuthenticated: true, user: { profile: { access: "business", tenant_id: "grupo-delta" } } } as unknown as AuthContextProps;
    // El marco con sesión lleva la campana, que cuenta con los formatos de la app.
    render(<I18nextProvider i18n={i18n}><AuthContext.Provider value={auth}><QueryClientProvider client={client}><FormatProvider>
      <MemoryRouter initialEntries={["/org/auditoria"]}><AppShell><main>{"Contenido"}</main></AppShell></MemoryRouter>
    </FormatProvider></QueryClientProvider></AuthContext.Provider></I18nextProvider>);
    act(() => publishAccessError(new ApiError(403, { code: "Authorization.Forbidden", organizationName: "Grupo Delta" })));
    expect(await screen.findByRole("heading", { level: 1, name: "Auditoría" })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("No tenés permiso.");
    expect(screen.getByRole("complementary", { name: "Navegación principal" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/org");
  });

  // B12-07 (tableros Ingreso y M-Ingreso): «Cancelar el borrado y entrar» sigue por OIDC, con una carga de página entera.
  // El aviso que la pantalla guardó antes de salir se ve una sola vez al llegar, en la pantalla de destino y no en el
  // callback, que sigue de largo. Si la cultura de la cuenta llega después, el aviso cambia con ella.
  it("muestra una sola vez, al llegar, el aviso guardado antes de salir de la app", async () => {
    rememberArrivalNotice("auth:deletion.cancelled");
    const router = createMemoryRouter([{ element: <AppShell onReload={vi.fn()} />, children: [
      { path: "/auth/callback", element: <Link to="/">{"Seguir"}</Link> },
      { path: "/", element: <Link to="/cuenta">{"Inicio"}</Link> },
      { path: "/cuenta", element: <main>{"Mi cuenta"}</main> },
    ] }], { initialEntries: ["/auth/callback"] });
    render(<I18nextProvider i18n={i18n}><RouterProvider router={router} /><Toaster /></I18nextProvider>);

    await userEvent.click(await screen.findByRole("link", { name: "Seguir" }));
    expect(await screen.findByText("Cancelamos el borrado.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Inicio" }));
    expect(await screen.findByText("Mi cuenta")).toBeInTheDocument();
    expect(toast.getToasts()).toHaveLength(1);

    await act(() => changeCulture("en-US"));
    expect(await screen.findByText("We cancelled the deletion.")).toBeInTheDocument();
    await act(() => changeCulture("es-AR"));
  });

  it("en el callback del ingreso todavía no muestra el aviso guardado", async () => {
    rememberArrivalNotice("auth:deletion.cancelled");
    const router = createMemoryRouter([{ element: <AppShell onReload={vi.fn()} />, children: [
      { path: "/auth/callback", element: <main>{"Entrando"}</main> },
    ] }], { initialEntries: ["/auth/callback"] });
    render(<I18nextProvider i18n={i18n}><RouterProvider router={router} /><Toaster /></I18nextProvider>);

    expect(await screen.findByText("Entrando")).toBeInTheDocument();
    expect(toast.getToasts()).toHaveLength(0);
    expect(takeArrivalNotice()).toBe("auth:deletion.cancelled");
  });
});
