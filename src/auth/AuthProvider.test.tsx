import type { ReactNode } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { MemoryRouter } from "react-router";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/app/providers";
import { AppShell } from "@/layouts/AppShell";
import { fixtureAuth } from "@/test/mocks/authContext";
import { server } from "@/test/mocks/server";
import { api, resetHttpClient } from "@/shared/api/httpClient";
import { queryClient } from "@/shared/api/queryClient";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import { settleRecentAuthentication } from "@/shared/api/recentAuthentication";
import { retryWhileInProgress } from "@/shared/api/useIdempotentMutation";
import { discardUnsavedWork, hasUnsavedWork, keepUnsavedWork } from "@/shared/lib/unsavedWork";
import * as delay from "@/shared/lib/waitForDelay";
import { RecentAuthenticationHost } from "@/shared/platform/RecentAuthenticationDialog";
import { Toaster } from "@/shared/ui/sonner";
import { deliverPendingMessages, FakeBroadcastChannel } from "@/test/utils/broadcastChannel";
import { AppAuthProvider } from "./AuthProvider";
import { LegalAcceptanceDialog } from "./LegalAcceptanceDialog";
import { announceLegalAccepted } from "./legalAcceptedChannel";
import { SessionEndedDialog } from "./SessionEndedDialog";
import { announceSignIn } from "./signInChannel";
import { publicSiteHost } from "@/tenancy/publicSite";
import { useSwitchAccess } from "@/tenancy/useSwitchAccess";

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
    queryClient.clear();
    resetHttpClient();
    signinSilent.mockReset();
    removeUser.mockReset();
    signinRedirect.mockReset();
    discardUnsavedWork();
    sessionStorage.removeItem("arquitecturabasemt.sessionExpired");
    sessionStorage.removeItem("arquitecturabasemt.last-access");
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("reintentos en el acceso de origen", () => {
    function gate() {
      let release!: () => void;
      const promise = new Promise<void>((resolve) => { release = resolve; });
      return { promise, release };
    }

    const send = () => api.post("/api/auth-provider", { name: "Carpeta" }, { headers: { "Idempotency-Key": "alta" } });
    const rejected = (status: number) => HttpResponse.json({
      code: status === 401 ? "Http.Unauthorized" : "Legal.AcceptanceRequired",
    }, { status });

    function ChangeAccess() {
      const { switchAccess } = useSwitchAccess();
      return <button onClick={() => void switchAccess({ access: "business", tenantId: "org-beta" })}>{"Cambiar"}</button>;
    }

    function open(extra?: ReactNode) {
      keepUnsavedWork();
      const app = () => <AppAuthProvider><QueryClientProvider client={queryClient}><MemoryRouter>
        <ChangeAccess /><SessionEndedDialog /><LegalAcceptanceDialog />{extra}
      </MemoryRouter></QueryClientProvider></AppAuthProvider>;
      const view = render(app());
      return (user: object) => {
        oidc.user = user;
        view.rerender(app());
      };
    }

    const operator = (token: string, sub = "lucia") => sessionOf(token, { sub, access: "platform", tenant_id: undefined });
    const requireProof = () => HttpResponse.json({ code: "Auth.Platform.ReauthenticationRequired" }, { status: 403 });

    it.each(["409 en curso", "confirmación reciente"].flatMap((reason) =>
      ["otro perfil", "ida y vuelta", "solo token"].map((change) => ({ reason, change })),
    ))("espera ligada a la sesión: $reason con cambio de $change", async ({ reason, change }) => {
      const platform = reason === "confirmación reciente";
      const blocked = gate();
      const waiting = vi.spyOn(delay, "waitForDelay").mockImplementationOnce(() => blocked.promise);
      const seen: string[] = [];
      server.use(http.post("/api/auth-provider", async ({ request }) => {
        seen.push(`${request.headers.get("authorization")}:${request.headers.get("idempotency-key")}:${await request.text()}`);
        if (seen.length > 1) return HttpResponse.json({ ok: true });
        return platform ? requireProof() : HttpResponse.json({ code: "Request.InProgress" }, { status: 409 });
      }));
      if (platform) oidc.user = operator("test-token");
      const changeProfile = open(platform ? <RecentAuthenticationHost /> : null);
      const result = (platform ? send() : retryWhileInProgress(send, new AbortController().signal))
        .catch((error: unknown) => error);
      if (platform) await screen.findByRole("dialog", { name: "Confirmá que sos vos" });
      else await waitFor(() => expect(waiting).toHaveBeenCalledOnce());
      if (change !== "solo token") {
        changeProfile(platform ? operator("beta", "mateo") : sessionOf("beta", { tenant_id: "org-beta" }));
      }
      if (change !== "otro perfil") changeProfile(platform ? operator("renewed") : sessionOf("renewed"));
      if (platform) act(() => settleRecentAuthentication(true));
      else blocked.release();
      const outcome = await result;
      const first = 'Bearer test-token:alta:{"name":"Carpeta"}';
      if (change === "solo token") {
        expect(seen).toEqual([first, 'Bearer renewed:alta:{"name":"Carpeta"}']);
        expect(outcome).toEqual({ ok: true });
      } else {
        expect(seen).toEqual([first]);
        expect(outcome).toMatchObject({ name: expect.stringMatching(/^(AbortError|ReauthenticationCancelled)$/u) });
      }
    });

    it("espera ligada a la sesión: una confirmación anterior no se comparte ni confirma la del nuevo operador", async () => {
      const proof = gate();
      const proofs: string[] = [];
      const writes: string[] = [];
      server.use(http.post("/api/auth-provider", async ({ request }) => {
        const key = request.headers.get("idempotency-key")!;
        writes.push(`${request.headers.get("authorization")}:${key}:${await request.text()}`);
        return writes.filter((item) => item.includes(`:${key}:`)).length === 1 ? requireProof() : HttpResponse.json({ ok: true });
      }), http.post("/api/platform/reauthentication", async ({ request }) => {
        proofs.push(request.headers.get("authorization")!);
        if (proofs.length === 1) await proof.promise;
        return HttpResponse.json({ ok: true });
      }));
      function confirm(code: string) {
        fireEvent.change(screen.getByRole("textbox", { name: "Código 1" }), { target: { value: code } });
        fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
      }
      oidc.user = operator("one");
      const changeProfile = open(<RecentAuthenticationHost />);
      const first = send().catch((error: unknown) => error);
      const oldDialog = await screen.findByRole("dialog", { name: "Confirmá que sos vos" });
      confirm("123456");
      await waitFor(() => expect(proofs).toEqual(["Bearer one"]));
      changeProfile(operator("two", "mateo"));
      const second = api.post("/api/auth-provider", { name: "Otra" }, { headers: { "Idempotency-Key": "otra" } })
        .catch((error: unknown) => error);
      await waitFor(() => expect(writes).toHaveLength(2));
      const nextDialog = await screen.findByRole("dialog", { name: "Confirmá que sos vos" });
      proof.release();
      await waitFor(() => expect(queryClient.isMutating()).toBe(0));
      expect(nextDialog).not.toBe(oldDialog);
      expect(nextDialog).toBeVisible();
      expect(screen.getByRole("textbox", { name: "Código 1" })).toHaveValue("");
      expect(writes).toEqual(['Bearer one:alta:{"name":"Carpeta"}', 'Bearer two:otra:{"name":"Otra"}']);
      confirm("654321");
      await expect(second).resolves.toEqual({ ok: true });
      expect(proofs).toEqual(["Bearer one", "Bearer two"]);
      expect(writes).toEqual(['Bearer one:alta:{"name":"Carpeta"}', 'Bearer two:otra:{"name":"Otra"}', 'Bearer two:otra:{"name":"Otra"}']);
      await expect(first).resolves.toMatchObject({ name: expect.stringMatching(/^(AbortError|ReauthenticationCancelled)$/u) });
    });

    it.each([401, 403].flatMap((status) => [
      { status, change: "organización", claims: { tenant_id: "org-beta" } },
      { status, change: "cuenta", claims: { sub: "mateo" } },
      { status, change: "acceso", claims: { access: "consumer", tenant_id: undefined } },
      { status, change: "solo token", claims: {} },
    ]))("con $status tardío y cambio de $change solo repite si sigue en el mismo perfil", async ({ status, claims, change }) => {
      const blocked = gate();
      const next = sessionOf("next-token", claims);
      const seen: string[] = [];
      const check = vi.fn(() => HttpResponse.json({ id: next.profile.sub, access: next.profile.access, activeTenantId: next.profile.tenant_id }));
      server.use(http.get("/api/me", check), http.post("/api/auth-provider", async ({ request }) => {
        seen.push(`${request.headers.get("authorization")}:${request.headers.get("idempotency-key")}:${await request.text()}`);
        if (seen.length > 1) return HttpResponse.json({ ok: true });
        await blocked.promise;
        return rejected(status);
      }));
      const changeProfile = open();
      const result = send().catch((error: unknown) => error);
      await waitFor(() => expect(seen).toHaveLength(1));
      changeProfile(next);
      blocked.release();

      const same = change === "solo token";
      await expect(result).resolves.toMatchObject(same ? { ok: true } : { name: "AbortError" });
      expect(seen).toEqual(same
        ? ['Bearer test-token:alta:{"name":"Carpeta"}', 'Bearer next-token:alta:{"name":"Carpeta"}']
        : ['Bearer test-token:alta:{"name":"Carpeta"}']);
      expect(check).toHaveBeenCalledTimes(same && status === 403 ? 1 : 0);
      expect(signinSilent).not.toHaveBeenCalled();
      expect(removeUser).not.toHaveBeenCalled();
    });

    it("al desmontar el puente deja pasar lecturas sin token y cancela el 401 aunque vuelva el mismo perfil", async () => {
      const blocked = gate();
      const post = vi.fn(async () => {
        await blocked.promise;
        return rejected(401);
      });
      server.use(http.post("/api/auth-provider", post), http.get("/api/auth-provider", ({ request }) =>
        HttpResponse.json({ authorization: request.headers.get("authorization") })));
      const app = <AppAuthProvider><div /></AppAuthProvider>;
      const view = render(app);
      const result = send().catch((error: unknown) => error);
      await waitFor(() => expect(post).toHaveBeenCalledOnce());
      view.unmount();
      await expect(api.get("/api/auth-provider")).resolves.toEqual({ authorization: null });
      render(app);
      blocked.release();
      await expect(result).resolves.toMatchObject({ name: "AbortError" });
      expect(post).toHaveBeenCalledOnce();
      expect(signinSilent).not.toHaveBeenCalled();
    });

    it("separa las renovaciones en curso de dos organizaciones aunque el cambio todavía no se haya pintado", async () => {
      const pending = gate();
      const next = sessionOf("beta", { tenant_id: "org-beta" });
      const seen: string[] = [];
      signinSilent.mockImplementationOnce(async () => { await pending.promise; return sessionOf("delta-renovado"); })
        .mockResolvedValueOnce(next).mockResolvedValueOnce(sessionOf("beta-renovado", next.profile));
      server.use(http.post("/api/auth-provider", ({ request }) => {
        const bearer = request.headers.get("authorization") ?? "";
        seen.push(bearer);
        return bearer.endsWith("-renovado") ? HttpResponse.json({ ok: true }) : rejected(401);
      }));
      const changeProfile = open();
      const first = send().catch((error: unknown) => error);
      await waitFor(() => expect(signinSilent).toHaveBeenCalledOnce());
      await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Cambiar" })); });
      changeProfile(next);
      const second = send();
      await waitFor(() => expect(seen).toContain("Bearer beta"));
      pending.release();
      await expect(first).resolves.toMatchObject({ name: "AbortError" });
      await expect(second).resolves.toEqual({ ok: true });
      expect(seen).toEqual(["Bearer test-token", "Bearer beta", "Bearer beta-renovado"]);
      expect(removeUser).not.toHaveBeenCalled();
    });

    it("un ingreso pendiente no vuelve a mandar ni descarta lo escrito al cambiar de cuenta", async () => {
      const pending = gate();
      signinSilent.mockResolvedValueOnce(null).mockImplementationOnce(async () => {
        await pending.promise;
        return sessionOf("again-token");
      });
      const post = vi.fn(() => rejected(401));
      server.use(http.post("/api/auth-provider", post));
      const changeProfile = open();
      const result = send().catch((error: unknown) => error);
      await waitFor(() => expect(signinSilent).toHaveBeenCalledTimes(2));
      changeProfile(sessionOf("mateo", { sub: "mateo" }));
      pending.release();
      await expect(result).resolves.toMatchObject({ name: "AbortError" });
      expect(post).toHaveBeenCalledOnce();
      expect(hasUnsavedWork()).toBe(true);
      expect(removeUser).not.toHaveBeenCalled();
    });

    it("una comprobación de términos tardía no reemplaza /me ni reenvía en la otra organización", async () => {
      const pending = gate();
      const post = vi.fn(() => rejected(403));
      const check = vi.fn(async () => {
        await pending.promise;
        return HttpResponse.json({ id: "lucia", access: "business", activeTenantId: "org-delta" });
      });
      server.use(http.post("/api/auth-provider", post), http.get("/api/me", check));
      const changeProfile = open();
      const result = send().catch((error: unknown) => error);
      await waitFor(() => expect(check).toHaveBeenCalledOnce());
      changeProfile(sessionOf("beta", { tenant_id: "org-beta" }));
      const me = { id: "lucia", access: "business", activeTenantId: "org-beta" };
      queryClient.setQueryData(currentUserQueryKey, me);
      const write = vi.spyOn(queryClient, "setQueryData");
      await act(async () => { pending.release(); await result; });
      await expect(result).resolves.toMatchObject({ name: "AbortError" });
      expect(post).toHaveBeenCalledOnce();
      expect(write).not.toHaveBeenCalled();
      expect(queryClient.getQueryData(currentUserQueryKey)).toEqual(me);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("al volver a la organización inicial no revive un pedido anterior aunque React no haya pintado la intermedia", async () => {
      const blocked = gate();
      const post = vi.fn(async () => {
        await blocked.promise;
        return rejected(401);
      });
      server.use(http.post("/api/auth-provider", post));
      const changeProfile = open();
      const result = send().catch((error: unknown) => error);
      await waitFor(() => expect(post).toHaveBeenCalledOnce());
      signinSilent.mockResolvedValueOnce(sessionOf("beta", { tenant_id: "org-beta" }));
      await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Cambiar" })); });
      changeProfile(sessionOf("delta-otra-vez"));
      blocked.release();
      await expect(result).resolves.toMatchObject({ name: "AbortError" });
      expect(post).toHaveBeenCalledOnce();
      expect(signinSilent).toHaveBeenCalledOnce();
      expect(removeUser).not.toHaveBeenCalled();
    });

    it("una renovación con otro perfil antes del repintado no reenvía ni cierra la sesión", async () => {
      const post = vi.fn(() => rejected(401));
      server.use(http.post("/api/auth-provider", post));
      signinSilent.mockResolvedValue(sessionOf("beta", { tenant_id: "org-beta" }));
      open();
      await expect(send()).rejects.toMatchObject({ name: "AbortError" });
      expect(post).toHaveBeenCalledOnce();
      expect(signinSilent).toHaveBeenCalledOnce();
      expect(removeUser).not.toHaveBeenCalled();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("un reingreso con otro perfil antes del repintado cancela sin descartar el borrador", async () => {
      const post = vi.fn(() => rejected(401));
      server.use(http.post("/api/auth-provider", post));
      signinSilent.mockResolvedValueOnce(null).mockResolvedValueOnce(sessionOf("beta", { tenant_id: "org-beta" }));
      open();
      await expect(send()).rejects.toMatchObject({ name: "AbortError" });
      expect(post).toHaveBeenCalledOnce();
      expect(signinSilent).toHaveBeenCalledTimes(2);
      expect(removeUser).not.toHaveBeenCalled();
      expect(hasUnsavedWork()).toBe(true);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    const personalSpace = "dfe33fef-73a2-474c-9a04-29f5f973869f";

    it.each([
      { access: "consumer", tenant: personalSpace },
      { access: "business", tenant: "org-delta" },
      { access: "platform", tenant: undefined },
    ])("tras el 403 en $access, aceptar términos reanuda una sola vez con el mismo cuerpo y clave", async ({ access, tenant }) => {
      vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
      oidc.user = sessionOf("test-token", { access, tenant_id: tenant });
      const me = { id: "lucia", access, activeTenantId: tenant ?? null };
      let accepted = false;
      const attempts: string[] = [];
      server.use(
        http.get("/api/me", () => HttpResponse.json(accepted ? me : {
          ...me, pendingLegalDocuments: [{ id: "terms-v2", kind: "Terms", version: 2 }],
        })),
        http.post("/api/auth-provider", async ({ request }) => {
          attempts.push(`${request.headers.get("idempotency-key")}:${await request.text()}`);
          return accepted ? HttpResponse.json({ ok: true }) : rejected(403);
        }),
      );
      keepUnsavedWork();
      queryClient.setQueryData(currentUserQueryKey, me);
      render(<AppProviders><div /></AppProviders>);
      const result = send().catch((error: unknown) => error);
      await screen.findByRole("dialog", { name: "Actualizamos los términos" });
      expect(attempts).toEqual(['alta:{"name":"Carpeta"}']);
      accepted = true;
      announceLegalAccepted(access, me.id);
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      await expect(result).resolves.toEqual({ ok: true });
      expect(attempts).toEqual(['alta:{"name":"Carpeta"}', 'alta:{"name":"Carpeta"}']);
      expect(queryClient.getQueryData(currentUserQueryKey)).toEqual(me);
    });

    it.each([
      { change: "cuenta", mismatch: { id: "mateo" } },
      { change: "espacio", mismatch: { activeTenantId: "0da22d0a-cf0a-438c-8042-d50502542cd0" } },
    ])("en Personal un /me de otra cuenta o espacio ($change) no escribe la caché ni reenvía", async ({ mismatch }) => {
      oidc.user = sessionOf("test-token", { access: "consumer", tenant_id: personalSpace });
      const me = { id: "lucia", access: "consumer", activeTenantId: personalSpace };
      const post = vi.fn(() => rejected(403));
      server.use(http.post("/api/auth-provider", post), http.get("/api/me", () => HttpResponse.json({ ...me, ...mismatch })));
      const changeProfile = open();
      queryClient.setQueryData(currentUserQueryKey, me);
      const write = vi.spyOn(queryClient, "setQueryData");
      const result = send().catch((error: unknown) => error);
      await screen.findByRole("dialog");
      expect(write).not.toHaveBeenCalled();
      expect(queryClient.getQueryData(currentUserQueryKey)).toEqual(me);
      changeProfile(sessionOf("beta"));
      await expect(result).resolves.toMatchObject({ name: "AbortError" });
      expect(post).toHaveBeenCalledOnce();
    });

    it("si /me devuelve otra organización conserva la caché y espera una comprobación del perfil correcto", async () => {
      const me = { id: "lucia", access: "business", activeTenantId: "org-delta" };
      let valid = false;
      const post = vi.fn(() => valid ? HttpResponse.json({ ok: true }) : rejected(403));
      server.use(http.post("/api/auth-provider", post),
        http.get("/api/me", () => HttpResponse.json(valid ? me : { ...me, activeTenantId: "org-beta" })));
      open();
      queryClient.setQueryData(currentUserQueryKey, me);
      const result = send().catch((error: unknown) => error);
      await screen.findByRole("dialog");
      expect(post).toHaveBeenCalledOnce();
      expect(queryClient.getQueryData(currentUserQueryKey)).toEqual(me);
      valid = true;
      await act(async () => { globalThis.dispatchEvent(new Event("online")); await result; });
      await expect(result).resolves.toEqual({ ok: true });
      expect(post).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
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

  it("la sesión inyectada usa su token sin crear ni reemplazar el acceso de la pestaña", async () => {
    const key = "arquitecturabasemt.last-access";
    server.use(http.get("/api/auth-provider", ({ request }) =>
      HttpResponse.json({ authorization: request.headers.get("authorization") })));
    const view = render(<AppAuthProvider authContext={fixtureAuth("consumer-empty")}><div /></AppAuthProvider>);
    await expect(api.get("/api/auth-provider")).resolves.toEqual({ authorization: "Bearer test-consumer-empty" });
    expect(sessionStorage.getItem(key)).toBeNull();

    view.rerender(<AppAuthProvider><div /></AppAuthProvider>);
    expect(sessionStorage.getItem(key)).toBe("business:org-delta");
    view.rerender(<AppAuthProvider authContext={fixtureAuth("platform-operator")}><div /></AppAuthProvider>);
    await expect(api.get("/api/auth-provider")).resolves.toEqual({ authorization: "Bearer test-platform-operator" });
    expect(sessionStorage.getItem(key)).toBe("business:org-delta");
  });

  it("inyecta la renovación OIDC y entrega el token renovado al reintento", async () => {
    signinSilent.mockResolvedValue(sessionOf("renewed-token"));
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
    queryClient.setQueryData(currentUserQueryKey, { id: "lucia", access: "business", activeTenantId: "org-delta" });
    render(<AppProviders><div /></AppProviders>);
    return { assign, clear, seen, sent: api.post("/api/auth-provider", {}).catch((error: unknown) => error) };
  }

  it("con algo sin guardar sigue sin interrumpir si otra pestaña ya volvió a ingresar con la misma cuenta", async () => {
    signinSilent.mockImplementation(async (args?: { forceIframeAuth?: boolean }) => args?.forceIframeAuth ? sessionOf("again-token") : null);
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
