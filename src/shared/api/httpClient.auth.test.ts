import { HttpResponse, http } from "msw";
import { waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/test/mocks/server";
import { ApiError } from "./ApiError";
import { api, configureHttpClient, resetHttpClient } from "./httpClient";

afterEach(() => resetHttpClient());

describe("httpClient con sesión", () => {
  it("permite el alta de organización con la cookie de identidad y sin bearer B2C", async () => {
    let authorization: string | null = "not-called";
    server.use(http.post("/api/auth/business-signup", ({ request }) => {
      authorization = request.headers.get("authorization");
      return HttpResponse.json({ tenantId: "org-id" });
    }));
    configureHttpClient({ getAccessToken: () => "consumer-token" });

    await expect(api.postCookie("/api/auth/business-signup", { organizationName: "Acme" }, {
      headers: { "RequestVerificationToken": "csrf" },
    })).resolves.toEqual({ tenantId: "org-id" });

    expect(authorization).toBeNull();
  });

  // E9: el desafío del segundo factor va solo con su cookie. Un 401 suyo no renueva ni cierra la sesión abierta.
  it("getCookie no manda el token ni renueva la sesión ante un 401", async () => {
    let authorization: string | null = "sin pedir";
    server.use(http.get("/api/auth/platform-factor", ({ request }) => {
      authorization = request.headers.get("authorization");
      return HttpResponse.json({ code: "Auth.TwoFactor.ChallengeExpired" }, { status: 401 });
    }));
    const renewAccessToken = vi.fn(async () => "new-token");
    const onSessionExpired = vi.fn();
    configureHttpClient({ getAccessToken: () => "consumer-token", renewAccessToken, onSessionExpired });

    await expect(api.getCookie("/api/auth/platform-factor")).rejects.toMatchObject({ status: 401, code: "Auth.TwoFactor.ChallengeExpired" });
    expect(authorization).toBeNull();
    expect(renewAccessToken).not.toHaveBeenCalled();
    expect(onSessionExpired).not.toHaveBeenCalled();
  });

  it("renueva el token tras 401 y repite una sola vez la misma petición", async () => {
    const seen: string[] = [];
    server.use(http.post("/api/protected", async ({ request }) => {
      seen.push(`${request.headers.get("authorization")}:${await request.text()}:${request.headers.get("idempotency-key")}`);
      return seen.length === 1
        ? HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 })
        : HttpResponse.json({ ok: true });
    }));
    const renewAccessToken = vi.fn(async () => "new-token");
    configureHttpClient({ getAccessToken: () => "old-token", renewAccessToken });

    await expect(api.post("/api/protected", { value: 7 }, { headers: { "idempotency-key": "same-key" } }))
      .resolves.toEqual({ ok: true });
    expect(renewAccessToken).toHaveBeenCalledOnce();
    expect(seen).toEqual([
      'Bearer old-token:{"value":7}:same-key',
      'Bearer new-token:{"value":7}:same-key',
    ]);
  });

  it("comparte una sola renovación entre dos respuestas 401 simultáneas", async () => {
    const seen: string[] = [];
    server.use(http.get("/api/protected", ({ request }) => {
      const authorization = request.headers.get("authorization") ?? "";
      seen.push(authorization);
      return authorization === "Bearer old-token"
        ? HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 })
        : HttpResponse.json({ ok: true });
    }));
    let releaseRenewal = (_token: string): void => {};
    const renewal = new Promise<string>((resolve) => { releaseRenewal = resolve; });
    const renewAccessToken = vi.fn(() => renewal);
    configureHttpClient({ getAccessToken: () => "old-token", renewAccessToken });

    const first = api.get("/api/protected");
    const second = api.get("/api/protected");
    await waitFor(() => expect(seen.filter((token) => token === "Bearer old-token")).toHaveLength(2));
    releaseRenewal("new-token");

    await expect(Promise.all([first, second])).resolves.toEqual([{ ok: true }, { ok: true }]);
    expect(renewAccessToken).toHaveBeenCalledOnce();
    expect(seen.filter((token) => token === "Bearer new-token")).toHaveLength(2);
  });

  it("reintenta un 401 tardío con el token que otra petición ya renovó", async () => {
    let releaseLate = (): void => {};
    const lateResponse = new Promise<void>((resolve) => { releaseLate = resolve; });
    let currentToken = "old-token";
    const seen: string[] = [];
    server.use(http.get("/api/:kind", async ({ params, request }) => {
      const authorization = request.headers.get("authorization") ?? "";
      seen.push(`${params.kind}:${authorization}`);
      if (params.kind === "late" && authorization === "Bearer old-token") await lateResponse;
      return authorization === "Bearer old-token"
        ? HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 })
        : HttpResponse.json({ ok: true });
    }));
    const renewAccessToken = vi.fn(async () => {
      currentToken = "new-token";
      return currentToken;
    });
    configureHttpClient({ getAccessToken: () => currentToken, renewAccessToken });

    const late = api.get("/api/late");
    await expect(api.get("/api/early")).resolves.toEqual({ ok: true });
    releaseLate();

    await expect(late).resolves.toEqual({ ok: true });
    expect(renewAccessToken).toHaveBeenCalledOnce();
    expect(seen).toContain("late:Bearer new-token");
  });

  it("notifica una sola expiración cuando fallan dos renovaciones concurrentes", async () => {
    server.use(http.get("/api/protected", () => HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 })));
    let releaseRenewal = (): void => {};
    const renewal = new Promise<undefined>((resolve) => { releaseRenewal = () => resolve(undefined); });
    const renewAccessToken = vi.fn(() => renewal);
    const onSessionExpired = vi.fn(async () => {});
    configureHttpClient({ getAccessToken: () => "old-token", renewAccessToken, onSessionExpired });

    const first = api.get("/api/protected").catch((error: unknown) => error);
    const second = api.get("/api/protected").catch((error: unknown) => error);
    await waitFor(() => expect(renewAccessToken).toHaveBeenCalled());
    releaseRenewal();
    const errors = await Promise.all([first, second]);

    expect(errors).toEqual([expect.objectContaining({ status: 401 }), expect.objectContaining({ status: 401 })]);
    expect(renewAccessToken).toHaveBeenCalledOnce();
    expect(onSessionExpired).toHaveBeenCalledOnce();
  });

  it("entrega el segundo 401 sin volver a renovar", async () => {
    let calls = 0;
    server.use(http.get("/api/protected", () => {
      calls += 1;
      return HttpResponse.json({ code: "Http.Unauthorized", traceId: "trace-401" }, { status: 401 });
    }));
    const renewAccessToken = vi.fn(async () => "new-token");
    configureHttpClient({ getAccessToken: () => "old-token", renewAccessToken });

    const error = await api.get("/api/protected").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, traceId: "trace-401" });
    expect(calls).toBe(2);
    expect(renewAccessToken).toHaveBeenCalledOnce();
  });

  // KAN-97: si la sesión muere justo entre la renovación y el reintento (2do 401), avisa expiración una sola vez.
  it("avisa sesión vencida una sola vez si el reintento tras renovar vuelve a dar 401", async () => {
    const seen: string[] = [];
    let currentToken = "old-token";
    server.use(http.get("/api/protected", ({ request }) => {
      seen.push(request.headers.get("authorization") ?? "");
      return HttpResponse.json({ code: "Http.Unauthorized", traceId: "trace-revoked" }, { status: 401 });
    }));
    let releaseRenewal = (_token: string): void => {};
    const renewal = new Promise<string>((resolve) => { releaseRenewal = resolve; });
    const renewAccessToken = vi.fn(() => renewal);
    const onSessionExpired = vi.fn(async () => {});
    configureHttpClient({ getAccessToken: () => currentToken, renewAccessToken, onSessionExpired });

    const first = api.get("/api/protected").catch((caught: unknown) => caught);
    const second = api.get("/api/protected").catch((caught: unknown) => caught);
    await waitFor(() => expect(seen).toEqual(["Bearer old-token", "Bearer old-token"]));
    currentToken = "new-token";
    releaseRenewal("new-token");

    const errors = await Promise.all([first, second]);
    expect(errors).toEqual([
      expect.objectContaining({ status: 401, traceId: "trace-revoked" }),
      expect.objectContaining({ status: 401, traceId: "trace-revoked" }),
    ]);
    expect(renewAccessToken).toHaveBeenCalledOnce();
    expect(onSessionExpired).toHaveBeenCalledOnce();

    // Un pedido posterior con el token recién revocado no vuelve a renovar ni avisa de nuevo.
    await expect(api.get("/api/protected")).rejects.toMatchObject({ status: 401, traceId: "trace-revoked" });
    expect(renewAccessToken).toHaveBeenCalledOnce();
    expect(onSessionExpired).toHaveBeenCalledOnce();
  });

  // KAN-97: un 401 de negocio con su propio código (la invitación por teléfono que pide entrar con el código) no es una
  // sesión vencida: después de renovar llega a la pantalla con su código y no saca a la persona al ingreso.
  it("un 401 de negocio después de renovar llega con su código y no cierra la sesión", async () => {
    const seen: string[] = [];
    server.use(http.post("/api/invitations/accept", ({ request }) => {
      seen.push(request.headers.get("authorization") ?? "");
      return HttpResponse.json({ code: "Invitations.Invitation.SignInRequired", traceId: "trace-invitation" }, { status: 401 });
    }));
    let currentToken = "old-token";
    const renewAccessToken = vi.fn(async () => { currentToken = "new-token"; return currentToken; });
    const onSessionExpired = vi.fn();
    configureHttpClient({ getAccessToken: () => currentToken, renewAccessToken, onSessionExpired });

    await expect(api.post("/api/invitations/accept", {})).rejects.toMatchObject({
      status: 401, code: "Invitations.Invitation.SignInRequired", traceId: "trace-invitation",
    });
    expect(seen).toEqual(["Bearer old-token", "Bearer new-token"]);
    expect(onSessionExpired).not.toHaveBeenCalled();
  });

  it("si falla la renovación conserva el 401 original y no reintenta", async () => {
    let calls = 0;
    server.use(http.get("/api/protected", () => {
      calls += 1;
      return HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 });
    }));
    const renewAccessToken = vi.fn(async () => { throw new Error("login_required"); });
    configureHttpClient({ getAccessToken: () => "old-token", renewAccessToken });

    const error = await api.get("/api/protected").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401 });
    expect(calls).toBe(1);
    expect(renewAccessToken).toHaveBeenCalledOnce();
  });

  it("avisa una sola vez que la sesión venció cuando la renovación no entrega token", async () => {
    server.use(http.get("/api/protected", () => HttpResponse.json({
      code: "Http.Unauthorized", traceId: "trace-expired",
    }, { status: 401 })));
    const onSessionExpired = vi.fn(async () => {});
    configureHttpClient({
      getAccessToken: () => "old-token",
      renewAccessToken: async () => undefined,
      onSessionExpired,
    });

    await expect(api.get("/api/protected")).rejects.toMatchObject({ status: 401, traceId: "trace-expired" });
    await expect(api.get("/api/protected")).rejects.toMatchObject({ status: 401, traceId: "trace-expired" });
    expect(onSessionExpired).toHaveBeenCalledOnce();
  });

  it("también avisa si la renovación lanza invalid_grant", async () => {
    server.use(http.get("/api/protected", () => HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 })));
    const onSessionExpired = vi.fn(async () => {});
    configureHttpClient({
      getAccessToken: () => "old-token",
      renewAccessToken: async () => { throw new Error("invalid_grant"); },
      onSessionExpired,
    });

    await expect(api.get("/api/protected")).rejects.toMatchObject({ status: 401 });
    expect(onSessionExpired).toHaveBeenCalledOnce();
  });

  it("si la persona vuelve a ingresar, los pedidos que esperaban siguen con la sesión nueva, con su cuerpo y su clave", async () => {
    const seen: string[] = [];
    server.use(http.post("/api/protected", async ({ request }) => {
      const authorization = request.headers.get("authorization");
      seen.push(`${authorization}:${await request.text()}:${request.headers.get("idempotency-key")}`);
      return authorization === "Bearer again-token" ? HttpResponse.json({ ok: true }) : HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 });
    }));
    let signInAgain = (_token: string): void => {};
    const signedIn = new Promise<string>((resolve) => { signInAgain = resolve; });
    const renewAccessToken = vi.fn(async () => undefined);
    const onSessionExpired = vi.fn(() => signedIn);
    configureHttpClient({ getAccessToken: () => "old-token", renewAccessToken, onSessionExpired });
    const send = (value: number) => api.post("/api/protected", { value }, { headers: { "idempotency-key": `key-${value}` } });

    const waiting = [send(1), send(2)];
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledOnce());
    // Uno que sale mientras tanto espera lo mismo: no renueva ni vuelve a avisar.
    waiting.push(send(3));
    await waitFor(() => expect(seen).toHaveLength(3));
    signInAgain("again-token");

    await expect(Promise.all(waiting)).resolves.toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    expect(seen.slice(3).sort()).toEqual([1, 2, 3].map((value) => `Bearer again-token:{"value":${value}}:key-${value}`));
    expect(renewAccessToken).toHaveBeenCalledOnce();
    expect(onSessionExpired).toHaveBeenCalledOnce();
  });

  it("cortar un pedido que espera el ingreso no corta a los demás", async () => {
    server.use(http.get("/api/protected", ({ request }) => request.headers.get("authorization") === "Bearer again-token"
      ? HttpResponse.json({ ok: true }) : HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 })));
    let signInAgain = (_token: string): void => {};
    const signedIn = new Promise<string>((resolve) => { signInAgain = resolve; });
    const onSessionExpired = vi.fn(() => signedIn);
    configureHttpClient({ getAccessToken: () => "old-token", renewAccessToken: async () => undefined, onSessionExpired });
    const controller = new AbortController();

    const cancelled = api.get("/api/protected", { signal: controller.signal });
    const waiting = api.get("/api/protected");
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledOnce());
    controller.abort();
    await expect(cancelled).rejects.toMatchObject({ name: "AbortError" });
    signInAgain("again-token");

    await expect(waiting).resolves.toEqual({ ok: true });
  });

  it("no intenta renovar una petición anónima", async () => {
    server.use(http.get("/api/protected", () => HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 })));
    const renewAccessToken = vi.fn(async () => "new-token");
    configureHttpClient({ renewAccessToken });

    await expect(api.get("/api/protected")).rejects.toMatchObject({ status: 401 });
    expect(renewAccessToken).not.toHaveBeenCalled();
  });
});
