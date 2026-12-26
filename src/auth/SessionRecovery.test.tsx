import { act, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import type { User } from "oidc-client-ts";
import type { AuthContextProps } from "react-oidc-context";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProtectedRoute } from "./ProtectedRoute";
import { AccessRoute } from "./AccessRoute";
import { rememberRecoveryAccess } from "./recoveryAccess";
import { SessionRecovery } from "./SessionRecovery";
import { publicSiteHost } from "@/tenancy/publicSite";
import { PublicSiteHostContext } from "@/tenancy/usePublicSite";

const signinSilent = vi.fn<(...args: unknown[]) => Promise<User | null>>();
const auth = {
  isAuthenticated: false,
  isLoading: false,
  user: undefined as User | undefined,
  signinSilent,
  signinRedirect: vi.fn(),
};

vi.mock("react-oidc-context", () => ({ useAuth: () => auth as unknown as AuthContextProps }));

function renderPrivateRoute(strict = false, path = "/org") {
  const router = createMemoryRouter([
    { path: "/login/empresa", element: <main aria-label="Ingreso de empresa" /> },
    { element: <SessionRecovery />, children: [
      { element: <ProtectedRoute />, children: [
        { path: "/cuenta", element: <main aria-label="Mi cuenta" /> },
        { element: <AccessRoute access="business" />, children: [
          { path: "/org", element: <main aria-label="Inicio de organización" /> },
        ] },
        { element: <AccessRoute access="platform" />, children: [
          { path: "/plataforma", element: <main aria-label="Inicio de plataforma" /> },
          { path: "/plataforma/cuentas", element: <main aria-label="Cuentas de plataforma" /> },
        ] },
      ] },
    ] },
  ], { initialEntries: [path] });
  const route = <RouterProvider router={router} />;
  render(strict ? <StrictMode>{route}</StrictMode> : route);
  return router;
}

describe("SessionRecovery", () => {
  beforeEach(() => {
    auth.isAuthenticated = false;
    auth.user = undefined;
    auth.isLoading = false;
    signinSilent.mockReset();
    auth.signinRedirect.mockClear();
    sessionStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  /** Lo que entrega el servidor al entrar como empresa en esa organización. */
  async function enter(tenant: string): Promise<User> {
    auth.user = { access_token: tenant, profile: { access: "business", tenant_id: tenant } } as unknown as User;
    auth.isAuthenticated = true;
    return auth.user;
  }

  // Con dos pestañas en organizaciones distintas, el servidor elige la última que se usó: «Recargar» abría la otra en la misma dirección.
  it("al recargar pide la organización de esta pestaña", async () => {
    rememberRecoveryAccess("business", "org-a");
    signinSilent.mockImplementation(() => enter("org-a"));
    renderPrivateRoute();
    expect(await screen.findByRole("main", { name: "Inicio de organización" })).toBeInTheDocument();
    expect(signinSilent).toHaveBeenCalledExactlyOnceWith({ extraQueryParams: { access: "business", tenant: "org-a" } });
  });

  // La quitaron de la organización o entró otra cuenta. OIDC no rechaza: entrega `null`.
  it("si la organización de la pestaña ya no se puede abrir, entra igual con la que elige el servidor", async () => {
    rememberRecoveryAccess("business", "org-a");
    signinSilent.mockResolvedValueOnce(null).mockImplementationOnce(() => enter("org-b"));
    const router = renderPrivateRoute();
    expect(await screen.findByRole("main", { name: "Inicio de organización" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/org");
    expect(signinSilent.mock.calls).toEqual([[{ extraQueryParams: { access: "business", tenant: "org-a" } }], [{ extraQueryParams: { access: "business" } }]]);
  });

  // Desde la página pública se elige otra organización y se sigue en el principal, en la misma pestaña.
  it("al llegar de otro sitio no pide la que tenía antes la pestaña", async () => {
    vi.stubGlobal("performance", { now: () => 0, getEntriesByType: () => [{ type: "navigate" }] });
    rememberRecoveryAccess("business", "org-a");
    signinSilent.mockImplementation(() => new Promise<User>(() => undefined));
    renderPrivateRoute();
    await waitFor(() => expect(signinSilent).toHaveBeenCalledExactlyOnceWith({ extraQueryParams: { access: "business" } }));
  });

  it.each(["business", "platform"])("en storefront pide Consumer y muestra la página mientras recupera la cookie previa %s", async (lastAccess) => {
    rememberRecoveryAccess(lastAccess, "org-a");
    let complete!: (user: User) => void;
    signinSilent.mockImplementation(() => new Promise<User>((resolve) => { complete = resolve; }));
    const router = createMemoryRouter([{ element: <SessionRecovery />, children: [
      { path: "/", element: <main aria-label="Página pública" /> },
    ] }], { initialEntries: ["/?from=directory#contacto"] });
    render(<PublicSiteHostContext.Provider value={publicSiteHost("grupo-delta")}><RouterProvider router={router} /></PublicSiteHostContext.Provider>);
    expect(screen.getByRole("main", { name: "Página pública" })).toBeVisible();
    await waitFor(() => expect(signinSilent).toHaveBeenCalledExactlyOnceWith({ forceIframeAuth: true, extraQueryParams: { access: "consumer" } }));
    const user = { access_token: "personal", profile: { access: "consumer" } } as unknown as User;
    await act(async () => { auth.user = user; auth.isAuthenticated = true; complete(user); });
    expect(router.state.location.pathname + router.state.location.search + router.state.location.hash).toBe("/?from=directory#contacto");
    expect(screen.getByRole("main", { name: "Página pública" })).toBeVisible();
  });

  it("sin espacio personal termina anónimo en la página pública sin iniciar ingreso ni registro", async () => {
    signinSilent.mockRejectedValue(new Error("login_required"));
    const router = createMemoryRouter([{ element: <SessionRecovery />, children: [{ path: "/", element: <main aria-label="Página pública" /> }] }]);
    render(<PublicSiteHostContext.Provider value={publicSiteHost("grupo-delta")}><RouterProvider router={router} /></PublicSiteHostContext.Provider>);
    await waitFor(() => expect(signinSilent).toHaveBeenCalledOnce());
    await act(async () => { await Promise.resolve(); });
    expect(auth.isAuthenticated).toBe(false);
    expect(auth.user).toBeUndefined();
    expect(auth.signinRedirect).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe("/");
    expect(screen.getByRole("main", { name: "Página pública" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Iniciando sesión…" })).not.toBeInTheDocument();
  });

  it("recupera la puerta previa al recargar la ruta global de cuenta", async () => {
    sessionStorage.setItem("arquitecturabasemt.last-access", "business");
    signinSilent.mockImplementation(() => new Promise<User>(() => undefined));
    renderPrivateRoute(false, "/cuenta");
    await waitFor(() => expect(signinSilent).toHaveBeenCalledWith({ extraQueryParams: { access: "business" } }));
  });

  it("canjea la cookie tras F5 y conserva la ruta privada", async () => {
    let complete = (): void => { throw new Error("No se inició la recuperación"); };
    signinSilent.mockImplementation(() => new Promise<User>((resolve) => {
      complete = () => {
        auth.user = { access_token: "token", profile: { access: "business" } } as unknown as User;
        auth.isAuthenticated = true;
        resolve(auth.user);
      };
    }));
    const router = renderPrivateRoute();

    await waitFor(() => expect(signinSilent).toHaveBeenCalledOnce());
    expect(signinSilent).toHaveBeenCalledWith({ extraQueryParams: { access: "business" } });
    expect(router.state.location.pathname).toBe("/org");
    expect(screen.getByRole("heading", { name: "Iniciando sesión…" })).toBeVisible();
    expect(screen.queryByRole("main", { name: "Inicio de organización" })).not.toBeInTheDocument();
    await act(async () => { complete(); });
    expect(screen.getByRole("main", { name: "Inicio de organización" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/org");
  });

  it("si no hay cookie termina en la puerta correcta con retorno", async () => {
    signinSilent.mockRejectedValue(new Error("login_required"));
    const router = renderPrivateRoute();

    await waitFor(() => expect(router.state.location.pathname).toBe("/login/empresa"));
    expect(router.state.location.search).toContain("returnUrl=%2Forg");
    expect(signinSilent).toHaveBeenCalledOnce();
  });

  it("canjea la cookie tras F5 en Cuentas conservando el acceso y la ruta de Plataforma", async () => {
    let complete = (): void => { throw new Error("No se inició la recuperación"); };
    signinSilent.mockImplementation(() => new Promise<User>((resolve) => {
      complete = () => {
        auth.user = { access_token: "token", profile: { access: "platform" } } as unknown as User;
        auth.isAuthenticated = true;
        resolve(auth.user);
      };
    }));
    const router = renderPrivateRoute(false, "/plataforma/cuentas");
    await waitFor(() => expect(signinSilent).toHaveBeenCalledOnce());
    expect(signinSilent).toHaveBeenCalledWith({ extraQueryParams: { access: "platform" } });
    expect(screen.getByRole("heading", { name: "Iniciando sesión…" })).toBeVisible();
    expect(screen.queryByRole("main", { name: "Cuentas de plataforma" })).not.toBeInTheDocument();
    await act(async () => { complete(); });
    expect(screen.getByRole("main", { name: "Cuentas de plataforma" })).toBeInTheDocument();
    expect(auth.user?.profile.access).toBe("platform");
    expect(router.state.location.pathname).toBe("/plataforma/cuentas");
  });

  it("recupera el acceso de plataforma desde su ruta", async () => {
    signinSilent.mockImplementation(() => new Promise<User>(() => undefined));
    renderPrivateRoute(false, "/plataforma");

    await waitFor(() => expect(signinSilent).toHaveBeenCalledOnce());
    expect(signinSilent).toHaveBeenCalledWith({ extraQueryParams: { access: "platform" } });
  });

  it("omite el iframe cuando ya hay un usuario en memoria", async () => {
    auth.user = { access_token: "token", profile: { access: "business" } } as unknown as User;
    auth.isAuthenticated = true;
    renderPrivateRoute();

    expect(await screen.findByRole("main", { name: "Inicio de organización" })).toBeInTheDocument();
    expect(signinSilent).not.toHaveBeenCalled();
  });

  it("no duplica el canje de cookie en StrictMode", async () => {
    signinSilent.mockImplementation(() => new Promise<User>(() => undefined));
    renderPrivateRoute(true);

    await waitFor(() => expect(signinSilent).toHaveBeenCalledOnce());
  });
});
