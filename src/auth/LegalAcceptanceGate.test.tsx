import { act, render, screen, waitFor } from "@testing-library/react";
import { useEffect, useState, type ReactNode } from "react";
import { User, UserManager } from "oidc-client-ts";
import { useAuth, type AuthContextProps } from "react-oidc-context";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { Outlet, RouterProvider, createMemoryRouter } from "react-router";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/app/providers";
import { routes } from "@/app/routes";
import { api, configureHttpClient, resetHttpClient } from "@/shared/api/httpClient";
import { createQueryClient } from "@/shared/api/queryClient";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useUnsavedChangesGuard } from "@/shared/hooks/useUnsavedChangesGuard";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { discardUnsavedWork } from "@/shared/lib/unsavedWork";
import { fixtureAuth } from "@/test/mocks/authContext";
import { businessUser, consumerWithoutOrganizations, platformOperator } from "@/test/mocks/currentUsers";
import { currentUserQueryKey } from "./useCurrentUser";
import { authConfig } from "./authConfig";
import { LegalAcceptanceGate } from "./LegalAcceptanceGate";
import { recoveryAccess } from "./recoveryAccess";
import { holdSession } from "./sessionHold";
import { announceSignIn } from "./signInChannel";
import { legalDocumentsQueryKey } from "@/areas/platform/legal/api/legalDocuments";
import { clearAccessError } from "@/shared/api/accessErrorStore";
import type { MeResponse } from "@/shared/api/types";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/ui/dialog";
import { FakeBroadcastChannel } from "@/test/utils/broadcastChannel";
import { rereadAll } from "@/test/utils/rereadAll";
import { announceLegalAccepted } from "./legalAcceptedChannel";
import { dismissLegalHold } from "./legalHold";

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

afterEach(() => {
  dismissLegalHold();
  discardUnsavedWork();
  clearAccessError();
  resetHttpClient();
  FakeBroadcastChannel.reset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// Como renderRouteWithProviders, pero con el /api/me de la prueba: el de `as` respondería primero.
function renderWithSession(path: string) {
  const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(<AppProviders client={client} authContext={fixtureAuth("consumer-empty")}><RouterProvider router={router} /></AppProviders>);
}

describe("LegalAcceptanceGate", () => {
  // «Criterio · Avisos»: el mismo error nunca va en dos lugares. Si /api/me falla no se puede mostrar nada: la
  // «Pantalla de error» con «Reintentar», sin el aviso rojo de abajo. «Reintentar» lo vuelve a pedir.
  it("si falla /api/me, sale la pantalla de error con «Reintentar» y nada más", async () => {
    const user = userEvent.setup();
    const errorToast = vi.spyOn(toast, "error");
    let fail = true;
    server.use(http.get("/api/me", () => fail
      ? HttpResponse.json({ status: 500, title: "Error", traceId: "00-abc-01" }, { status: 500, headers: { "Content-Type": "application/problem+json" } })
      : HttpResponse.json(consumerWithoutOrganizations)));
    renderWithSession("/cuenta");

    expect(await screen.findByRole("heading", { name: "No pudimos abrir esta pantalla" })).toBeVisible();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(errorToast).not.toHaveBeenCalled();

    fail = false;
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("heading", { name: "Mi cuenta" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "No pudimos abrir esta pantalla" })).not.toBeInTheDocument();
  });

  it.each([false, true])("mantiene bloqueado Platform mientras Me fresco está demorado tras 403, sin loop ni cambio OIDC (refetch falla %s)", async (failFreshRead) => {
    await import("@/areas/platform/legal/pages/LegalDocumentsPage");
    await import("@/areas/public/legal/pages/AcceptTermsPage");
    const manager = new UserManager(authConfig);
    await manager.storeUser(new User({ access_token: "test-legal-platform", id_token: "test-legal-platform-id", token_type: "Bearer", scope: authConfig.scope,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      profile: { iss: authConfig.authority, aud: "web", sub: platformOperator.id, iat: 1, exp: 4102444800, access: "platform" } }));
    let auth: AuthContextProps | undefined;
    function AuthReady({ children }: { children: ReactNode }) {
      const current = useAuth();
      useEffect(() => { auth = current; }, [current]);
      return current.isLoading || !current.isAuthenticated ? null : children;
    }
    let blocked = false; let accepted = false; let meCalls = 0; let legalCalls = 0; let pendingMe = false; let fail = failFreshRead;
    let releaseMe!: () => void;
    const held = new Promise<void>((resolve) => { releaseMe = resolve; });
    const headers: Array<string | null> = []; const oidcCalls: string[] = [];
    const pending: MeResponse = { ...platformOperator, pendingLegalDocuments: [{ id: "privacy-v3", kind: "Privacy", version: 3 }] };
    const groups = [{ kind: "Privacy", currentVersion: 3, currentEffectiveAtUtc: "2026-10-11T03:00:00Z",
      versions: [{ id: "privacy-v3", version: 3, effectiveAtUtc: "2026-10-11T03:00:00Z", isCurrent: true }] }];
    server.use(http.get("/api/me", async ({ request }) => {
      headers.push(request.headers.get("authorization")); meCalls++;
      if (blocked && !accepted) {
        pendingMe = true; await held;
        if (fail) { fail = false; return HttpResponse.json({ status: 500, title: "Error", traceId: "test-legal-me" }, { status: 500 }); }
        return HttpResponse.json(pending);
      }
      return HttpResponse.json(platformOperator);
    }), http.get("/api/platform/legal-documents", async ({ request }) => {
      headers.push(request.headers.get("authorization")); legalCalls++;
      // Una lectura repetida queda demorada también: el fallo se ve en las aserciones, sin un loop ilimitado del test.
      if (blocked && !accepted && legalCalls > 2) await held;
      return blocked && !accepted ? HttpResponse.json({ code: "Legal.AcceptanceRequired", status: 403 }, { status: 403 }) : HttpResponse.json(groups);
    }), http.post("/api/legal/accept", async ({ request }) => {
      headers.push(request.headers.get("authorization")); expect(await request.json()).toEqual({ documents: [{ id: "privacy-v3", version: 3 }] });
      accepted = true; return new HttpResponse(null, { status: 204 });
    }), http.all("*/connect/*", ({ request }) => { oidcCalls.push(new URL(request.url).pathname); return HttpResponse.json({}, { status: 400 }); }));
    const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
    const router = createMemoryRouter(routes, { initialEntries: ["/plataforma/legales"] });
    const locations: string[] = []; const unsubscribe = router.subscribe((state) => locations.push(state.location.pathname));
    const view = render(<AppProviders client={client}><AuthReady><RouterProvider router={router} /></AuthReady></AppProviders>);
    try {
      expect(await screen.findByRole("heading", { name: "Documentos legales" })).toBeVisible();
      await waitFor(() => expect(legalCalls).toBe(1));
      blocked = true;
      await act(async () => { void client.invalidateQueries({ queryKey: legalDocumentsQueryKey }); });
      await waitFor(() => expect(pendingMe).toBe(true));
      await act(async () => { await Promise.resolve(); });
      expect(screen.queryByRole("heading", { name: "Documentos legales" })).not.toBeInTheDocument();
      expect(meCalls).toBe(2);
      expect(legalCalls).toBe(2);
      await act(async () => { releaseMe(); });
      if (failFreshRead) {
        expect(await screen.findByRole("heading", { name: "No pudimos abrir esta pantalla" })).toBeVisible();
        expect(screen.queryByRole("heading", { name: "Documentos legales" })).not.toBeInTheDocument();
        await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));
      }
      expect(await screen.findByRole("heading", { name: "Actualizamos los términos" })).toBeVisible();
      expect(router.state.location.pathname).toBe("/aceptar-terminos");
      expect(locations.filter((path, index) => path === "/plataforma/legales" && locations[index - 1] === "/aceptar-terminos")).toHaveLength(0);
      expect(auth?.user?.profile.access).toBe("platform"); expect(recoveryAccess("/aceptar-terminos")).toBe("platform");
      expect(client.getQueryData<MeResponse>(currentUserQueryKey)?.access).toBe("platform");
      const user = userEvent.setup(); await user.click(screen.getByRole("checkbox")); await user.click(screen.getByRole("button", { name: "Aceptar y seguir" }));
      expect(await screen.findByRole("heading", { name: "Documentos legales" })).toBeVisible();
      expect(headers.every((value) => value === "Bearer test-legal-platform")).toBe(true);
      expect(oidcCalls).toEqual([]);
    } finally { releaseMe(); unsubscribe(); view.unmount(); client.clear(); await auth?.removeUser(); await manager.removeUser(); }
  });

  it("con cambios sin guardar conserva la pantalla al publicarse términos nuevos y guarda una sola vez al aceptar", async () => {
    vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
    const user = userEvent.setup();
    let accepted = false;
    const attempts: { note: string; key: string | null }[] = [];
    const saved: { note: string; key: string | null }[] = [];

    function LongForm() {
      const [note, setNote] = useState("");
      const [done, setDone] = useState(false);
      useUnsavedChangesGuard(note.length > 0 && !done);
      const save = useIdempotentMutation(
        (body: { note: string }, key) => api.post<{ ok: boolean }>("/api/long-form", body, { headers: { "Idempotency-Key": key } }),
      );
      return <div>
        <textarea aria-label="Detalle" value={note} onChange={(event) => setNote(event.target.value)} />
        <button type="button" disabled={save.isPending} onClick={() => save.mutate({ note }, { onSuccess: () => setDone(true) })}>{"Guardar"}</button>
        {done ? <p>{"Guardado"}</p> : null}
      </div>;
    }

    const withPending: MeResponse = { ...businessUser, pendingLegalDocuments: [{ id: "terms-v2", kind: "Terms", version: 2 }] };
    let termsPublished = false;
    server.use(
      http.get("/api/me", () => HttpResponse.json(termsPublished && !accepted ? withPending : businessUser)),
      http.post("/api/long-form", async ({ request }) => {
        const body = await request.json() as { note: string };
        const key = request.headers.get("idempotency-key");
        attempts.push({ note: body.note, key });
        if (termsPublished && !accepted) {
          return HttpResponse.json({ code: "Legal.AcceptanceRequired", status: 403 }, { status: 403 });
        }
        saved.push({ note: body.note, key });
        return HttpResponse.json({ ok: true });
      }),
    );

    const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
    const router = createMemoryRouter([
      { element: <Outlet />, children: [
        { path: "/aceptar-terminos", element: <h1>{"Actualizamos los términos"}</h1> },
        { element: <LegalAcceptanceGate />, children: [{ path: "/org/carga", element: <LongForm /> }] },
      ] },
    ], { initialEntries: ["/org/carga"] });
    render(<AppProviders client={client} authContext={fixtureAuth("business-admin")}><RouterProvider router={router} /></AppProviders>);

    const field = await screen.findByRole("textbox", { name: "Detalle" });
    await user.type(field, "Veinte bolsas de cemento");
    termsPublished = true;
    await user.dblClick(screen.getByRole("button", { name: "Guardar" }));

    // No tiene que sacar a la persona de la pantalla ni perder lo escrito.
    const dialog = await screen.findByRole("dialog", { name: "Actualizamos los términos" });
    expect(router.state.location.pathname).toBe("/org/carga");
    expect(screen.getByRole("textbox", { name: "Detalle", hidden: true })).toHaveValue("Veinte bolsas de cemento");
    expect(dialog).toBeVisible();
    expect(saved).toEqual([]);

    // Acepta los términos en la otra pestaña: el pedido pendiente sigue una sola vez con la misma clave de idempotencia.
    accepted = true;
    announceLegalAccepted("business", businessUser.id);
    expect(await screen.findByText("Guardado")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(attempts).toHaveLength(2);
    expect(saved).toHaveLength(1);
    expect(attempts[1].key).toBeTruthy();
    expect(attempts[1].key).toBe(attempts[0].key);
    expect(saved[0].note).toBe("Veinte bolsas de cemento");
  });

  it("«Salir sin guardar» descarta lo escrito y lleva a aceptar los términos", async () => {
    vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
    const user = userEvent.setup();
    const withPending: MeResponse = { ...businessUser, pendingLegalDocuments: [{ id: "terms-v2", kind: "Terms", version: 2 }] };
    let termsPublished = false;
    server.use(
      http.get("/api/me", () => HttpResponse.json(termsPublished ? withPending : businessUser)),
      http.post("/api/long-form", () => HttpResponse.json({ code: "Legal.AcceptanceRequired", status: 403 }, { status: 403 })),
    );

    function LongForm() {
      const [note, setNote] = useState("");
      useUnsavedChangesGuard(note.length > 0);
      const save = useIdempotentMutation(
        (body: { note: string }, key) => api.post<{ ok: boolean }>("/api/long-form", body, { headers: { "Idempotency-Key": key } }),
      );
      return <div>
        <textarea aria-label="Detalle" value={note} onChange={(event) => setNote(event.target.value)} />
        <button type="button" onClick={() => save.mutate({ note })}>{"Guardar"}</button>
      </div>;
    }

    const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
    const router = createMemoryRouter([
      { element: <Outlet />, children: [
        { path: "/aceptar-terminos", element: <h1>{"Aceptar términos"}</h1> },
        { element: <LegalAcceptanceGate />, children: [{ path: "/org/carga", element: <LongForm /> }] },
      ] },
    ], { initialEntries: ["/org/carga"] });
    render(<AppProviders client={client} authContext={fixtureAuth("business-admin")}><RouterProvider router={router} /></AppProviders>);

    await user.type(await screen.findByRole("textbox", { name: "Detalle" }), "Texto que descarta");
    termsPublished = true;
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await screen.findByRole("dialog", { name: "Actualizamos los términos" });

    await user.click(screen.getByRole("button", { name: "Salir sin guardar" }));
    expect(await screen.findByRole("heading", { name: "Aceptar términos" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/aceptar-terminos");
  });

  it("al volver de «Tu sesión se cerró» con términos nuevos publicados conserva lo escrito y guarda una sola vez al aceptar", async () => {
    vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
    const user = userEvent.setup();
    let termsPending = false;
    let accepted = false;
    const attempts: { auth: string | null; key: string | null }[] = [];

    function LongForm() {
      const [note, setNote] = useState("");
      const [done, setDone] = useState(false);
      useUnsavedChangesGuard(note.length > 0 && !done);
      const save = useIdempotentMutation(
        (body: { note: string }, key) => api.post<{ ok: boolean }>("/api/long-form", body, { headers: { "Idempotency-Key": key } }),
      );
      return <div>
        <textarea aria-label="Detalle" value={note} onChange={(event) => setNote(event.target.value)} />
        <button type="button" onClick={() => save.mutate({ note }, { onSuccess: () => setDone(true) })}>{"Guardar"}</button>
        {done ? <p>{"Guardado"}</p> : null}
      </div>;
    }

    const withPending: MeResponse = { ...businessUser, pendingLegalDocuments: [{ id: "terms-v2", kind: "Terms", version: 2 }] };
    server.use(
      http.get("/api/me", () => HttpResponse.json(termsPending && !accepted ? withPending : businessUser)),
      http.post("/api/long-form", ({ request }) => {
        const auth = request.headers.get("authorization");
        attempts.push({ auth, key: request.headers.get("idempotency-key") });
        if (auth === "Bearer vieja") {
          return HttpResponse.json({ code: "Http.Unauthorized", status: 401 }, { status: 401 });
        }
        if (termsPending && !accepted) {
          return HttpResponse.json({ code: "Legal.AcceptanceRequired", status: 403 }, { status: 403 });
        }
        return HttpResponse.json({ ok: true });
      }),
    );

    const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
    const router = createMemoryRouter([
      { element: <Outlet />, children: [
        { path: "/aceptar-terminos", element: <h1>{"Actualizamos los términos"}</h1> },
        { element: <LegalAcceptanceGate />, children: [{ path: "/org/carga", element: <LongForm /> }] },
      ] },
    ], { initialEntries: ["/org/carga"] });
    render(<AppProviders client={client} authContext={fixtureAuth("business-admin")}><RouterProvider router={router} /></AppProviders>);

    const field = await screen.findByRole("textbox", { name: "Detalle" });
    await user.type(field, "Pedido largo de obra");

    const resume = vi.fn(async (): Promise<string | undefined> => "nueva").mockResolvedValueOnce(undefined);
    configureHttpClient({
      getAccessToken: () => "vieja",
      renewAccessToken: async () => undefined,
      onSessionExpired: async () => {
        const token = await holdSession({ access: "business", account: businessUser.id, signInHref: "/login/empresa", resume });
        if (token) void client.invalidateQueries({ queryKey: currentUserQueryKey });
        return token;
      },
    });
    termsPending = true;
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByRole("dialog", { name: "Tu sesión se cerró" })).toBeVisible();
    announceSignIn("business", businessUser.id);

    expect(await screen.findByRole("dialog", { name: "Actualizamos los términos" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/org/carga");
    expect(screen.getByRole("textbox", { name: "Detalle", hidden: true })).toHaveValue("Pedido largo de obra");

    accepted = true;
    announceLegalAccepted("business", businessUser.id);
    expect(await screen.findByText("Guardado")).toBeVisible();
    expect(attempts.map((a) => a.auth)).toEqual(["Bearer vieja", "Bearer nueva", "Bearer nueva"]);
    expect(attempts[1].key).toBe(attempts[0].key);
    expect(attempts[2].key).toBe(attempts[0].key);
  });

  describe("con un motivo escrito en un diálogo, que no se anota como algo sin guardar", () => {
    const withPending: MeResponse = { ...businessUser, pendingLegalDocuments: [{ id: "terms-v2", kind: "Terms", version: 2 }] };
    let terms: "none" | "published" | "accepted";
    let keys: (string | null)[];

    function Rejection() {
      const [open, setOpen] = useState(true);
      const [reason, setReason] = useState("");
      const send = useIdempotentMutation(
        (body: { reason: string }, key) => api.post<{ ok: boolean }>("/api/rejection", body, { headers: { "Idempotency-Key": key } }),
        { meta: { handlesError: true } },
      );
      return <>
        <p>{open ? "Por aprobar" : "Rechazada"}</p>
        <Dialog open={open}><DialogContent><DialogTitle>{"Rechazar"}</DialogTitle><DialogDescription>{"Escribí el motivo."}</DialogDescription>
          <textarea aria-label="Motivo" value={reason} onChange={(event) => setReason(event.target.value)} />
          <button type="button" onClick={() => send.mutate({ reason }, { onSuccess: () => setOpen(false) })}>{"Rechazar"}</button>
        </DialogContent></Dialog>
      </>;
    }

    async function writeReason() {
      vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
      terms = "none";
      keys = [];
      server.use(
        http.get("/api/me", () => HttpResponse.json(terms === "published" ? withPending : businessUser)),
        http.post("/api/rejection", ({ request }) => {
          keys.push(request.headers.get("idempotency-key"));
          return terms === "published" ? HttpResponse.json({ code: "Legal.AcceptanceRequired", status: 403 }, { status: 403 }) : HttpResponse.json({ ok: true });
        }),
      );
      const user = userEvent.setup();
      const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
      const router = createMemoryRouter([{ element: <Outlet />, children: [
        { path: "/aceptar-terminos", element: <h1>{"Aceptar términos"}</h1> },
        { element: <LegalAcceptanceGate />, children: [{ path: "/org/carga", element: <Rejection /> }] },
      ] }], { initialEntries: ["/org/carga"] });
      const view = (auth: AuthContextProps) => <AppProviders client={client} authContext={auth}><RouterProvider router={router} /></AppProviders>;
      const { rerender } = render(view(fixtureAuth("business-admin")));
      await user.type(await screen.findByRole("textbox", { name: "Motivo" }), "Falta la firma");
      terms = "published";
      return { user, client, router, renewSession: () => rerender(view(fixtureAuth("business-admin"))) };
    }
    const accept = () => {
      terms = "accepted";
      announceLegalAccepted("business", businessUser.id);
    };

    it("al enviarlo no se pierde y sale una sola vez al aceptar, aunque la sesión se renueve mientras tanto", async () => {
      const { user, router, renewSession } = await writeReason();
      await user.click(screen.getByRole("button", { name: "Rechazar" }));
      expect(await screen.findByRole("dialog", { name: "Actualizamos los términos" })).toBeVisible();
      expect(router.state.location.pathname).toBe("/org/carga");

      renewSession();
      expect(screen.getByRole("dialog", { name: "Actualizamos los términos" })).toBeVisible();
      accept();
      expect(await screen.findByText("Rechazada")).toBeVisible();
      expect(keys).toHaveLength(2);
      expect(keys[1]).toBe(keys[0]);
    });

    it("al releer la cuenta tampoco se pierde", async () => {
      const { client, router } = await writeReason();
      await rereadAll(client);
      expect(await screen.findByRole("dialog", { name: "Actualizamos los términos" })).toBeVisible();
      expect(router.state.location.pathname).toBe("/org/carga");
      accept();
      await waitFor(() => expect(screen.getByRole("dialog", { name: "Rechazar" })).toBeVisible());
      expect(screen.getByRole("textbox", { name: "Motivo" })).toHaveValue("Falta la firma");
      expect(keys).toEqual([]);
    });

    it("«Salir sin guardar» lo descarta y lleva a aceptar, sin volver a preguntar", async () => {
      const { user, router } = await writeReason();
      await user.click(screen.getByRole("button", { name: "Rechazar" }));
      await user.click(await screen.findByRole("button", { name: "Salir sin guardar" }));
      expect(await screen.findByRole("heading", { name: "Aceptar términos" })).toBeVisible();
      expect(router.state.location.pathname).toBe("/aceptar-terminos");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});
