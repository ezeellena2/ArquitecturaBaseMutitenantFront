import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/test/mocks/server";
import { api, resetHttpClient } from "@/shared/api/httpClient";
import { queryClient } from "@/shared/api/queryClient";
import { discardUnsavedWork, hasUnsavedWork, keepUnsavedWork } from "@/shared/lib/unsavedWork";
import { AppAuthProvider } from "./AuthProvider";
import { SessionEndedDialog } from "./SessionEndedDialog";
import { publicSiteHost } from "@/tenancy/publicSite";

const signinSilent = vi.hoisted(() => vi.fn());
const removeUser = vi.hoisted(() => vi.fn());
const signinRedirect = vi.hoisted(() => vi.fn());

vi.mock("react-oidc-context", () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuth: () => ({ user: { access_token: "test-token", profile: { sub: "lucia", access: "business", tenant_id: "org-delta" } }, signinSilent, removeUser, signinRedirect }),
}));

describe("AppAuthProvider", () => {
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
});
