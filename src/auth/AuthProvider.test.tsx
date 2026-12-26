import type { ReactNode } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { MemoryRouter } from "react-router";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/layouts/AppShell";
import { server } from "@/test/mocks/server";
import { api, resetHttpClient } from "@/shared/api/httpClient";
import { queryClient } from "@/shared/api/queryClient";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import { discardUnsavedWork, hasUnsavedWork, keepUnsavedWork } from "@/shared/lib/unsavedWork";
import { Toaster } from "@/shared/ui/sonner";
import { deliverPendingMessages, FakeBroadcastChannel } from "@/test/utils/broadcastChannel";
import { AppAuthProvider } from "./AuthProvider";
import { SessionEndedDialog } from "./SessionEndedDialog";
import { announceSignIn } from "./signInChannel";
import { publicSiteHost } from "@/tenancy/publicSite";

const signinSilent = vi.hoisted(() => vi.fn());
const removeUser = vi.hoisted(() => vi.fn());
const signinRedirect = vi.hoisted(() => vi.fn());
/** La sesión en memoria. OIDC pone la nueva apenas la consigue; acá, al volver a pintar. */
const oidc = vi.hoisted(() => ({ user: undefined as object | undefined }));
const sessionOf = (access_token: string, claims: object = {}) =>
  ({ access_token, profile: { sub: "lucia", access: "business", tenant_id: "org-delta", ...claims } });

vi.mock("react-oidc-context", async () => {
  const { createContext, createElement, useContext } = await import("react");
  const AuthContext = createContext<unknown>(undefined);
  return {
    AuthContext, useAuth: () => useContext(AuthContext),
    AuthProvider: ({ children }: { children: ReactNode }) => createElement(AuthContext.Provider,
      { value: { isAuthenticated: true, user: oidc.user, signinSilent, removeUser, signinRedirect } }, children),
  };
});

describe("AppAuthProvider", () => {
  beforeEach(() => { oidc.user = sessionOf("test-token"); });
  afterEach(() => {
    resetHttpClient();
    signinSilent.mockReset();
    removeUser.mockReset();
    signinRedirect.mockReset();
    discardUnsavedWork();
    sessionStorage.removeItem("arquitecturabasemt.sessionExpired");
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("entrega el token de memoria al cliente HTTP", async () => {
    let authorization: string | null = null;
    server.use(http.get("/api/auth-provider", ({ request }) => {
      authorization = request.headers.get("authorization");
      return HttpResponse.json({ ok: true });
    }));

    render(<AppAuthProvider><div /></AppAuthProvider>);
    await api.get("/api/auth-provider");

    expect(authorization).toBe("Bearer test-token");
  });

  it("inyecta la renovación OIDC y entrega el token renovado al reintento", async () => {
    signinSilent.mockResolvedValue({ access_token: "renewed-token" });
    const seen: string[] = [];
    server.use(http.get("/api/auth-provider", ({ request }) => {
      seen.push(request.headers.get("authorization") ?? "");
      return seen.length === 1
        ? HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 })
        : HttpResponse.json({ ok: true });
    }));

    render(<AppAuthProvider><div /></AppAuthProvider>);
    await expect(api.get("/api/auth-provider")).resolves.toEqual({ ok: true });
    expect(signinSilent).toHaveBeenCalledOnce();
    expect(seen).toEqual(["Bearer test-token", "Bearer renewed-token"]);
    // Lo que pide la pestaña al recargar: su acceso y su organización, nunca el token.
    expect(sessionStorage.getItem("arquitecturabasemt.last-access")).toBe("business:org-delta");
  });

  it("limpia la sesión y la caché y abre la puerta empresa con el retorno y aviso al vencer", async () => {
    const navigate = vi.fn();
    vi.stubGlobal("location", {
      origin: "http://localhost:3000",
      host: "localhost:3000",
      pathname: "/org",
      search: "?tab=1",
      href: "http://localhost:3000/org?tab=1",
      assign: navigate,
    });
    signinSilent.mockResolvedValue(null);
    removeUser.mockResolvedValue(undefined);
    const clear = vi.spyOn(queryClient, "clear");
    server.use(http.get("/api/auth-provider", () => HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 })));

    render(<AppAuthProvider><div /></AppAuthProvider>);
    await expect(api.get("/api/auth-provider")).rejects.toMatchObject({ status: 401 });

    await waitFor(() => expect(navigate).toHaveBeenCalledOnce());
    expect(removeUser).toHaveBeenCalledOnce();
    expect(clear).toHaveBeenCalledOnce();
    expect(sessionStorage.getItem("arquitecturabasemt.sessionExpired")).toBe("1");
    expect(navigate).toHaveBeenCalledWith("/login/empresa?returnUrl=%2Forg%3Ftab%3D1&session=expired");
  });

  it("al vencer en storefront limpia la sesión y reingresa Consumer con retorno propio sin abrir /login local", async () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { host: publicSiteHost("grupo-delta"), origin: `https://${publicSiteHost("grupo-delta")}`,
      href: `https://${publicSiteHost("grupo-delta")}/?from=directory#contacto`,
      pathname: "/", search: "?from=directory", hash: "#contacto", assign });
    signinSilent.mockResolvedValue(null);
    signinRedirect.mockResolvedValue(undefined);
    removeUser.mockResolvedValue(undefined);
    const clear = vi.spyOn(queryClient, "clear");
    server.use(http.get("*/api/auth-provider", () => HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 })));
    render(<AppAuthProvider><div /></AppAuthProvider>);
    await expect(api.get("/api/auth-provider")).rejects.toMatchObject({ status: 401 });
    await waitFor(() => expect(signinRedirect).toHaveBeenCalledExactlyOnceWith({ extraQueryParams: { access: "consumer", prompt: "login" },
      state: { returnTo: "/?from=directory#contacto" } }));
    expect(removeUser).toHaveBeenCalledOnce();
    expect(clear).toHaveBeenCalledOnce();
    expect(assign).not.toHaveBeenCalled();
  });

  /// Lucía carga una respuesta y su sesión termina: el servidor rechaza su token y ya no lo renueva.
  function endWithUnsavedWork() {
    const assign = vi.fn();
    vi.stubGlobal("location", { origin: "http://localhost:3000", host: "localhost:3000", pathname: "/org/formularios/pedido/cargar", search: "",
      href: "http://localhost:3000/org/formularios/pedido/cargar", assign });
    const clear = vi.spyOn(queryClient, "clear");
    const seen: string[] = [];
    server.use(http.post("*/api/auth-provider", ({ request }) => {
      seen.push(request.headers.get("authorization") ?? "");
      return seen.at(-1) === "Bearer again-token" ? HttpResponse.json({ ok: true }) : HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 });
    }));
    keepUnsavedWork();
    render(<AppAuthProvider><SessionEndedDialog /></AppAuthProvider>);
    return { assign, clear, seen, sent: api.post("/api/auth-provider", {}).catch((error: unknown) => error) };
  }

  it("con algo sin guardar sigue sin interrumpir si otra pestaña ya volvió a ingresar con la misma cuenta", async () => {
    signinSilent.mockImplementation(async (args?: { forceIframeAuth?: boolean }) => args?.forceIframeAuth ? { access_token: "again-token" } : null);
    const { assign, clear, seen, sent } = endWithUnsavedWork();

    await expect(sent).resolves.toEqual({ ok: true });
    expect(seen).toEqual(["Bearer test-token", "Bearer again-token"]);
    // Con la cookie, para el mismo acceso y la misma organización.
    expect(signinSilent).toHaveBeenLastCalledWith({ forceIframeAuth: true, extraQueryParams: { access: "business", tenant: "org-delta" } });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(removeUser).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
    expect(hasUnsavedWork()).toBe(true);
  });

  it("si no hay otra sesión deja la pantalla y ofrece ingresar en otra pestaña; al salir sin guardar sigue la salida de siempre", async () => {
    signinSilent.mockResolvedValue(null);
    removeUser.mockResolvedValue(undefined);
    const { assign, clear, sent } = endWithUnsavedWork();

    expect(await screen.findByRole("link", { name: "Ingresar de nuevo" })).toHaveAttribute("href",
      "/login/empresa?returnUrl=%2Forg%2Fformularios%2Fpedido%2Fcargar&session=expired&resume=1");
    expect(removeUser).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Salir sin guardar" }));
    await expect(sent).resolves.toMatchObject({ status: 401 });
    expect(assign).toHaveBeenCalledExactlyOnceWith("/login/empresa?returnUrl=%2Forg%2Fformularios%2Fpedido%2Fcargar&session=expired");
    expect(removeUser).toHaveBeenCalledOnce();
    expect(clear).toHaveBeenCalledOnce();
    // El navegador no le vuelve a preguntar lo que ya eligió.
    expect(hasUnsavedWork()).toBe(false);
  });

  // K1: `tenant_revision` dice con qué datos de la organización se entró; sin mudanzas no viene.
  it.each([[undefined, "0"], ["3", "3"]])("con los mismos datos de la organización (%s y %s) sigue con la sesión nueva", async (before, after) => {
    oidc.user = sessionOf("test-token", { tenant_revision: before });
    signinSilent.mockImplementation(async (args?: { forceIframeAuth?: boolean }) => args?.forceIframeAuth ? sessionOf("again-token", { tenant_revision: after }) : null);
    const { seen, sent } = endWithUnsavedWork();
    await expect(sent).resolves.toEqual({ ok: true });
    expect(seen).toEqual(["Bearer test-token", "Bearer again-token"]);
  });

  /// Lucía escribe una respuesta, su sesión termina y, mientras tanto, se mudan los datos de la organización.
  it.each([[undefined, "1"], ["1", "2"]])("si volvió a ingresar con los datos ya mudados (%s y %s), nada sale de nuevo y la pantalla pide recargar sin perder lo escrito", async (before, after) => {
    vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
    oidc.user = sessionOf("test-token", { tenant_revision: before });
    const back = sessionOf("again-token", { tenant_revision: after });
    let signedIn = false;
    signinSilent.mockImplementation(async (args?: { forceIframeAuth?: boolean }) => args?.forceIframeAuth && signedIn ? back : null);
    queryClient.setQueryData(currentUserQueryKey, { activeTenantId: "org-delta", organizations: [{ id: "org-delta", name: "Grupo Delta" }] });
    const clear = vi.spyOn(queryClient, "clear");
    const seen: string[] = [];
    server.use(http.post("/api/auth-provider", ({ request }) => {
      seen.push(request.headers.get("authorization") ?? "");
      return seen.at(-1) === "Bearer test-token" ? HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 }) : HttpResponse.json({ ok: true });
    }));
    keepUnsavedWork();
    const onReload = vi.fn();
    const app = () => <AppAuthProvider><QueryClientProvider client={queryClient}><MemoryRouter>
      <AppShell onReload={onReload}><textarea aria-label="Detalle" defaultValue="Veinte bolsas de cemento" /></AppShell>
      <Toaster /><SessionEndedDialog />
    </MemoryRouter></QueryClientProvider></AppAuthProvider>;
    const view = render(app());
    const send = () => act(() => api.post("/api/auth-provider", {}).catch((error: unknown) => error));

    const waiting = Promise.all([1, 2].map(() => api.post("/api/auth-provider", {}).catch((error: unknown) => error)));
    expect(await screen.findByRole("dialog", { name: "Tu sesión se cerró" })).toBeVisible();
    signedIn = true;
    announceSignIn("business", "lucia");
    await deliverPendingMessages();

    const reload = expect.objectContaining({ status: 503, code: "Tenancy.Tenant.ReloadRequired" });
    expect(await act(() => waiting)).toEqual([reload, reload]);
    expect(seen).toEqual(["Bearer test-token", "Bearer test-token"]);
    const notice = "Hubo un mantenimiento en Grupo Delta. Para guardar hay que recargar: copiá antes lo que escribiste.";
    expect(await screen.findByText(notice)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Detalle" })).toHaveValue("Veinte bolsas de cemento");

    // La sesión nueva ya está en memoria, y la pantalla de antes no la usa: ningún pedido suyo llega con ella.
    oidc.user = back;
    view.rerender(app());
    expect(await send()).toEqual(reload);
    expect(new Set(seen)).toEqual(new Set(["Bearer test-token"]));
    expect(toast.getToasts()).toHaveLength(1);
    expect(hasUnsavedWork()).toBe(true);
    expect(removeUser).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
    expect(onReload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Recargar" }));
    expect(onReload).toHaveBeenCalledOnce();

    // Con otro perfil se vuelve a trabajar, con la sesión de ese perfil.
    oidc.user = sessionOf("other-token", { tenant_id: "org-beta" });
    view.rerender(app());
    expect(await send()).toEqual({ ok: true });
    expect(seen.at(-1)).toBe("Bearer other-token");
    await waitFor(() => expect(screen.queryByText(notice)).not.toBeInTheDocument());
    FakeBroadcastChannel.reset();
  });
});
