import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import type { User } from "oidc-client-ts";
import { StrictMode, useLayoutEffect, type ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { selectSession } from "@/auth/sessionScope";
import { ApiError } from "@/shared/api/ApiError";
import { resetHttpClient } from "@/shared/api/httpClient";
import type { AssistantProposalResponse } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { assistantProposalQueryKey } from "./api";
import type { AssistantProposalValues } from "./operations";
import { assistantProposalAlreadySaved, useAssistantProposal, type AssistantProposal } from "./useAssistantProposal";

const base = "/api/organization/assistant/proposals/p-1";
const profile = (tenant: string): User["profile"] => ({
  iss: "https://example.test", aud: "web", sub: "ana", iat: 1, exp: 4102444800, access: "business", tenant_id: tenant,
});

function delayedReply() {
  let release!: () => void;
  let started!: () => void;
  const blocked = new Promise<void>((resolve) => { release = resolve; });
  const waiting = new Promise<void>((resolve) => { started = resolve; });
  const pause = async () => { started(); await blocked; };
  return { pause, waiting, release };
}

function proposal(overrides: Partial<AssistantProposalResponse> = {}): AssistantProposalResponse {
  return {
    id: "p-1", conversationId: "c-1", kind: "action", action: "users.invite", version: 1, state: "new",
    values: [
      { field: "email", value: "ana@example.test" },
      { field: "roles", value: { op: "add", id: "r-1" }, label: "Ventas", doubt: "Assistant.Action.Doubt.Similar" },
    ],
    ...overrides,
  };
}

interface InviteForm { email: string; roleIds: string[]; roleLabels: string[] }
const toInviteForm = (values: AssistantProposalValues): InviteForm | undefined => ({
  email: String(values.fields.email?.value ?? ""),
  roleIds: (values.lists.roles ?? []).map((role) => role.id),
  roleLabels: (values.lists.roles ?? []).map((role) => role.label),
});
const toRoleIds = (values: AssistantProposalValues) => (values.lists.roles ?? []).map((role) => role.id);

function render<TForm>(use: () => AssistantProposal<TForm>, entry = "/org?proposal=p-1") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>
    <MemoryRouter initialEntries={[entry]}>{children}</MemoryRouter>
  </QueryClientProvider>;
  return { ...renderHook(use, { wrapper }), client };
}

function ready<TForm>(state: AssistantProposal<TForm>) {
  if (state.status !== "ready") throw new Error(`La propuesta está ${state.status}.`);
  return state;
}

afterEach(() => {
  act(() => selectSession(undefined));
  resetHttpClient();
});

describe("useAssistantProposal", () => {
  it("sin ?proposal es la pantalla de siempre y no lee nada", () => {
    const { result } = render(() => useAssistantProposal("users.invite@1", toInviteForm), "/org");
    expect(result.current).toEqual({ status: "none" });
  });

  it("lee la propuesta por id y entrega lo propuesto con su forma, sus nombres y «Revisá»", async () => {
    server.use(http.get(base, () => HttpResponse.json(proposal())));
    const { result } = render(() => useAssistantProposal("users.invite@1", toInviteForm));

    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    const state = ready(result.current);
    expect(state.formValues).toEqual({ email: "ana@example.test", roleIds: ["r-1"], roleLabels: ["Ventas"] });
    expect(state.doubtOf("roles", "r-1")).toBe("Assistant.Action.Doubt.Similar");
    expect(state.doubtOf("email")).toBeUndefined();
  });

  it.each([
    ["de otra acción", proposal({ action: "roles.create" }), "none"],
    ["de otra versión", proposal({ version: 2 }), "none"],
    ["reemplazada", proposal({ state: "replaced" }), "unavailable"],
    ["sin confirmar", proposal({ state: "unconfirmed" }), "unavailable"],
    ["ya no disponible", proposal({ state: "unavailable", unavailableReason: "permission" }), "unavailable"],
    ["ya guardada", proposal({ state: "applied", appliedLocation: "/org/usuarios" }), "applied"],
    ["con un valor que no entra", proposal({ values: [{ field: "email", value: 42 }] }), "rejected"],
  ])("una propuesta %s no se abre como propuesta", async (_case, response, status) => {
    server.use(http.get(base, () => HttpResponse.json(response)));
    const { result } = render(() => useAssistantProposal("users.invite@1", toInviteForm));
    await waitFor(() => expect(result.current.status).toBe(status));
  });

  it("si la pantalla no puede dibujar un valor, rechaza la propuesta", async () => {
    server.use(http.get(base, () => HttpResponse.json(proposal())));
    const { result } = render(() => useAssistantProposal("users.invite@1", () => undefined));
    await waitFor(() => expect(result.current.status).toBe("rejected"));
  });

  it("si no se puede leer, la pantalla sigue como siempre", async () => {
    server.use(http.get(base, () => HttpResponse.json({ code: "Assistant.Proposal.NotFound" }, { status: 404 })));
    const { result } = render(() => useAssistantProposal("users.invite@1", toInviteForm));
    await waitFor(() => expect(result.current.status).toBe("rejected"));
  });

  it("editar espera lo leído al abrir y aplica las operaciones sobre eso, con «Lo que cambia»", async () => {
    server.use(http.get(base, () => HttpResponse.json(proposal({
      action: "users.edit", target: { id: "m-1", label: "Kevin", version: 7 },
      values: [{ field: "roles", value: { op: "add", id: "r-2" }, label: "Compras" }, { field: "roles", value: { op: "remove", id: "r-1" }, label: "Ventas" }],
    }))));
    const read: AssistantProposalValues = { fields: {}, lists: { roles: [{ id: "r-1", label: "Ventas" }, { id: "r-3", label: "Depósito" }] }, rows: {} };
    let current: AssistantProposalValues | undefined;
    const { result, rerender } = render<string[]>(() => useAssistantProposal("users.edit@1", toRoleIds, current));

    await waitFor(() => expect(result.current.status).toBe("waiting"));
    current = read;
    rerender();
    const state = ready(result.current);
    expect(state.formValues).toEqual(["r-3", "r-2"]);
    expect(state.changes.lists).toEqual([{ field: "roles", added: [{ id: "r-2", label: "Compras" }], removed: [{ id: "r-1", label: "Ventas" }] }]);
  });

  it("lo armado como dato (fieldsFromTarget) espera los campos del destino y aplica las filas con ellos", async () => {
    server.use(http.get(base, () => HttpResponse.json(proposal({
      action: "catalogoptions.edit", target: { id: "cat-1", label: "Motivos", version: 3 },
      values: [
        { field: "options", value: { op: "add", key: "GAR", row: { code: "GAR", text: "Garantía" } } },
        { field: "options", value: { op: "change", key: "i-1", row: { detail: "Nuevo" } }, label: "Venta" },
      ],
    }))));
    const fields = [{ name: "options", type: "items" as const, required: false, maxItems: 500, itemKey: "code", itemFields: [
      { name: "code", type: "text" as const, required: true, maxLength: 40 },
      { name: "text", type: "text" as const, required: true, maxLength: 30 },
      { name: "detail", type: "longText" as const, required: false, maxLength: 300 },
    ] }];
    const read: AssistantProposalValues = { fields: {}, lists: {}, rows: { options: [{ key: "i-1", label: "Venta", values: { code: "VEN", text: "Venta" } }] } };
    const toKeys = (values: AssistantProposalValues) => (values.rows.options ?? []).map((row) => `${row.key}:${String(row.values.detail ?? "")}`);
    let targetFields: typeof fields | undefined;
    const { result, rerender } = render<string[]>(() => useAssistantProposal("catalogoptions.edit@1", toKeys, read, targetFields));

    await waitFor(() => expect(result.current.status).toBe("waiting"));
    targetFields = fields;
    rerender();
    expect(ready(result.current).formValues).toEqual(["i-1:Nuevo", "GAR:"]);
  });

  it("crear guarda con la clave de la propuesta y después avisa que se aplicó", async () => {
    const calls: string[] = [];
    server.use(
      http.get(base, () => HttpResponse.json(proposal())),
      http.post(`${base}/attempts`, () => { calls.push("attempts"); return HttpResponse.json({ idempotencyKey: "k-1" }); }),
      http.post(`${base}/applied`, async ({ request }) => {
        calls.push(`applied ${JSON.stringify(await request.json())}`);
        return HttpResponse.json(proposal({ state: "applied", appliedLocation: "/org/usuarios" }));
      }),
    );
    const { result } = render(() => useAssistantProposal("users.invite@1", toInviteForm));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    const saved = await act(() => ready(result.current).send(async (key) => { calls.push(`save ${key}`); return { id: "i-1" }; }));
    expect(saved).toEqual({ id: "i-1" });
    expect(calls).toEqual(["attempts", "save k-1", "applied {}"]);
    await waitFor(() => expect(result.current.status).toBe("applied"));
  });

  it.each(["send", "markApplied"].flatMap((operation) =>
    ["otra organización", "ida y vuelta"].map((change) => ({ operation, change })),
  ))("primera llamada a $operation desde una referencia anterior tras $change", async ({ operation, change }) => {
    const creating = operation === "send";
    const data = creating ? proposal() : proposal({ action: "users.edit", target: { id: "m-1", label: "Kevin", version: 7 }, values: [] });
    const calls: string[] = [];
    server.use(
      http.post(`${base}/attempts`, () => { calls.push("attempts"); return HttpResponse.json({ idempotencyKey: "k-1" }); }),
      http.post(`${base}/applied`, () => { calls.push("applied"); return HttpResponse.json({ ...data, state: "applied" }); }),
    );
    const client = new QueryClient();
    const queryKey = assistantProposalQueryKey(data.id);
    client.setQueryData(queryKey, data);
    const current: AssistantProposalValues = { fields: {}, lists: {}, rows: {} };
    let session = profile("a");
    // Como HttpClientBridge, el padre selecciona el perfil después de renderizar al hijo.
    function Bridge({ children }: { children: ReactNode }) {
      useLayoutEffect(() => { selectSession(session); });
      useLayoutEffect(() => () => selectSession(undefined), []);
      return <QueryClientProvider client={client}><MemoryRouter initialEntries={["/org?proposal=p-1"]}>{children}</MemoryRouter></QueryClientProvider>;
    }
    const { result, rerender } = renderHook(() => useAssistantProposal(
      creating ? "users.invite@1" : "users.edit@1", toRoleIds, current, undefined, { readOnMount: false },
    ), { wrapper: ({ children }) => <StrictMode><Bridge>{children}</Bridge></StrictMode> });
    const previous = ready(result.current);
    session = profile("b");
    rerender();
    if (change === "ida y vuelta") {
      session = profile("a");
      rerender();
    }
    const active = ready(result.current);
    act(() => selectSession({ ...session, iat: 2 }));
    const write = vi.spyOn(client, "setQueryData");
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const save = async (key: string) => { calls.push(`save ${key}`); return "creada"; };
    const outcome = await act(() => (creating ? previous.send(save) : previous.markApplied(8)).catch((error: unknown) => error));
    expect(calls).toEqual([]);
    expect(write).not.toHaveBeenCalled();
    expect(invalidate).not.toHaveBeenCalled();
    expect(client.getQueryData(queryKey)).toEqual(data);
    if (creating) expect(outcome).toMatchObject({ name: "AbortError" });
    else expect(outcome).toBeUndefined();

    await act(async () => {
      if (creating) expect(await active.send(save)).toBe("creada");
      else await active.markApplied(8);
    });
    expect(calls).toEqual(creating ? ["attempts", "save k-1", "applied"] : ["applied"]);
    expect(client.getQueryData(queryKey)).toMatchObject({ state: "applied" });
  });

  it.each(["clave", "422", "applied", "applied con error"].flatMap((phase) =>
    ["otra organización", "ida y vuelta", "misma sesión"].map((change) => ({ phase, change })),
  ))("crear conserva el perfil durante la espera de $phase con $change", async ({ phase, change }) => {
    selectSession(profile("a"));
    const { pause, waiting, release } = delayedReply();
    let attempts = 0;
    let applied = 0;
    const saved: string[] = [];
    const marking = phase === "applied" || phase === "applied con error";
    server.use(
      http.get(base, () => HttpResponse.json(proposal())),
      http.post(`${base}/attempts`, async () => {
        const key = `k-${++attempts}`;
        if (phase === "clave" && attempts === 1) await pause();
        return HttpResponse.json({ idempotencyKey: key });
      }),
      http.post(`${base}/applied`, async () => {
        applied++;
        if (marking) await pause();
        return phase === "applied con error" ? HttpResponse.json({}, { status: 500 }) : HttpResponse.json(proposal({ state: "applied" }));
      }),
    );
    const { result, client } = render(() => useAssistantProposal("users.invite@1", toInviteForm));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    const current = change === "misma sesión";
    const queryKey = assistantProposalQueryKey("p-1");
    const fresh = proposal({ conversationId: "otra-lectura" });
    await act(async () => {
      const outcome = ready(result.current).send(async (key) => {
        saved.push(key);
        if (phase === "422" && key === "k-1") {
          await pause();
          throw new ApiError(422, { code: "Request.IdempotencyKeyReused" });
        }
        return "creada";
      }).catch((error: unknown) => error);
      await waiting;
      if (!current) selectSession(profile("b"));
      if (change !== "otra organización") selectSession(profile("a"));
      if (!current) client.setQueryData(queryKey, fresh);
      const write = vi.spyOn(client, "setQueryData");
      const invalidate = vi.spyOn(client, "invalidateQueries");
      release();
      const completed = await outcome;
      expect(attempts).toBe(current && phase === "422" ? 2 : 1);
      expect(saved).toEqual(phase === "422" && current ? ["k-1", "k-2"] : phase === "clave" && !current ? [] : ["k-1"]);
      expect(applied).toBe(current || marking ? 1 : 0);
      if (current) {
        expect(completed).toBe("creada");
        if (phase === "applied con error") expect(invalidate).toHaveBeenCalledWith({ queryKey });
        else expect(client.getQueryData(queryKey)).toMatchObject({ state: "applied" });
      } else {
        expect(write).not.toHaveBeenCalled();
        expect(invalidate).not.toHaveBeenCalled();
        expect(client.getQueryData(queryKey)).toEqual(fresh);
        expect(completed).toMatchObject({ name: "AbortError" });
      }
    });
  });

  it("un 422 de una clave que ya se guardó es «Ya se guardó», con el enlace a lo creado", async () => {
    const keys: string[] = [];
    let attempts = 0;
    let reads = 0;
    server.use(
      http.get(base, () => { reads++; return HttpResponse.json(reads === 1 ? proposal() : proposal({ state: "applied", appliedLocation: "/org/usuarios?invitation=i-1" })); }),
      http.post(`${base}/attempts`, () => (++attempts === 1
        ? HttpResponse.json({ idempotencyKey: "k-1" })
        : HttpResponse.json({ code: "Assistant.Proposal.AlreadyApplied", location: "/org/usuarios?invitation=i-1" }, { status: 409 }))),
    );
    const { result } = render(() => useAssistantProposal("users.invite@1", toInviteForm));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    const failure = await act(() => ready(result.current).send(async (key) => {
      keys.push(key);
      throw new ApiError(422, { code: "Request.IdempotencyKeyReused" });
    }).catch((error: unknown) => error));

    expect(keys).toEqual(["k-1"]);
    expect(attempts).toBe(2);
    expect(assistantProposalAlreadySaved(failure)).toEqual({ location: "/org/usuarios?invitation=i-1" });
    await waitFor(() => expect(result.current.status).toBe("applied"));
  });

  it("con recibo por lectura verifica la clave tras 422 sin marcar aplicado ni repetir un envío ya recibido", async () => {
    let attempts = 0;
    const save = vi.fn(async () => { throw new ApiError(422, { code: "Request.IdempotencyKeyReused" }); });
    const mark = vi.fn(() => HttpResponse.json({}));
    server.use(
      http.get(base, () => HttpResponse.json(proposal({ state: attempts > 1 ? "applied" : "new" }))),
      http.post(`${base}/attempts`, () => ++attempts === 1 ? HttpResponse.json({ idempotencyKey: "same" })
        : HttpResponse.json({ code: "Assistant.Proposal.AlreadyApplied" }, { status: 409 })),
      http.post(`${base}/applied`, mark),
    );
    const { result } = render(() => useAssistantProposal("users.invite@1", toInviteForm, undefined, undefined,
      { readReceipt: true, messageProposalId: "p-1" }), "/org");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    await act(async () => {
      await expect(ready(result.current).send(save)).rejects.toMatchObject({ status: 409 });
    });
    expect(attempts).toBe(2);
    expect(save).toHaveBeenCalledOnce();
    expect(mark).not.toHaveBeenCalled();
    await waitFor(() => expect(result.current.status).toBe("applied"));
  });

  it("un 422 de una clave que no se guardó es otro intento, con la clave nueva", async () => {
    const keys: string[] = [];
    let attempts = 0;
    let applied = 0;
    server.use(
      http.get(base, () => HttpResponse.json(proposal())),
      http.post(`${base}/attempts`, () => HttpResponse.json({ idempotencyKey: `k-${++attempts}` })),
      http.post(`${base}/applied`, () => { applied++; return HttpResponse.json(proposal({ state: "applied" })); }),
    );
    const { result } = render(() => useAssistantProposal("users.invite@1", toInviteForm));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    const saved = await act(() => ready(result.current).send(async (key) => {
      keys.push(key);
      if (key === "k-1") throw new ApiError(422, { code: "Request.IdempotencyKeyReused" });
      return "created";
    }));

    expect(saved).toBe("created");
    expect(keys).toEqual(["k-1", "k-2"]);
    expect(applied).toBe(1);
  });

  it("si otra pestaña está guardando con la misma clave, espera y reintenta con esa clave", async () => {
    const keys: string[] = [];
    let applied = 0;
    server.use(
      http.get(base, () => HttpResponse.json(proposal())),
      http.post(`${base}/attempts`, () => HttpResponse.json({ idempotencyKey: "k-1" })),
      http.post(`${base}/applied`, () => { applied++; return HttpResponse.json(proposal({ state: "applied" })); }),
    );
    const { result } = render(() => useAssistantProposal("users.invite@1", toInviteForm));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const saved = await act(async () => {
        const saving = ready(result.current).send(async (key) => {
          keys.push(key);
          if (keys.length === 1) throw new ApiError(409, { code: "Request.InProgress", retryAfter: 1 });
          return "created";
        });
        await vi.advanceTimersByTimeAsync(1_000);
        return saving;
      });
      expect(saved).toBe("created");
    } finally {
      vi.useRealTimers();
    }
    expect(keys).toEqual(["k-1", "k-1"]);
    expect(applied).toBe(1);
  });

  it("si después del 422 vuelve la misma clave, muestra el 422 de siempre sin repetir", async () => {
    let saves = 0;
    server.use(
      http.get(base, () => HttpResponse.json(proposal())),
      http.post(`${base}/attempts`, () => HttpResponse.json({ idempotencyKey: "k-1" })),
    );
    const { result } = render(() => useAssistantProposal("users.invite@1", toInviteForm));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    const failure = await act(() => ready(result.current).send(async () => {
      saves++;
      throw new ApiError(422, { code: "Request.IdempotencyKeyReused" });
    }).catch((error: unknown) => error));

    expect(saves).toBe(1);
    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).code).toBe("Request.IdempotencyKeyReused");
    expect(assistantProposalAlreadySaved(failure)).toBeUndefined();
  });

  it("otro error de la ruta es el de siempre, sin preguntar otra vez ni avisar que se aplicó", async () => {
    let attempts = 0;
    let applied = 0;
    server.use(
      http.get(base, () => HttpResponse.json(proposal())),
      http.post(`${base}/attempts`, () => HttpResponse.json({ idempotencyKey: `k-${++attempts}` })),
      http.post(`${base}/applied`, () => { applied++; return HttpResponse.json(proposal()); }),
    );
    const { result } = render(() => useAssistantProposal("users.invite@1", toInviteForm));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    const failure = await act(() => ready(result.current).send(async () => {
      throw new ApiError(422, { code: "Validation.Failed", errors: { email: ["Ya tiene una invitación."] } });
    }).catch((error: unknown) => error));

    expect((failure as ApiError).code).toBe("Validation.Failed");
    expect(attempts).toBe(1);
    expect(applied).toBe(0);
  });

  it("editar avisa que se aplicó con la versión nueva", async () => {
    let body: unknown;
    server.use(
      http.get(base, () => HttpResponse.json(proposal({ action: "users.edit", target: { id: "m-1", label: "Kevin", version: 7 }, values: [] }))),
      http.post(`${base}/applied`, async ({ request }) => { body = await request.json(); return HttpResponse.json(proposal({ action: "users.edit", state: "applied" })); }),
    );
    const read: AssistantProposalValues = { fields: {}, lists: {}, rows: {} };
    const { result } = render<string[]>(() => useAssistantProposal("users.edit@1", toRoleIds, read));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    await act(() => ready(result.current).markApplied(8));
    expect(body).toEqual({ version: 8 });
    await waitFor(() => expect(result.current.status).toBe("applied"));
  });

  it.each([200, 500].flatMap((status) =>
    ["otra organización", "ida y vuelta", "misma sesión"].map((change) => ({ status, change })),
  ))("marcado directo de edición con respuesta $status tras $change", async ({ status, change }) => {
    selectSession(profile("a"));
    const { pause, waiting, release } = delayedReply();
    const edit = proposal({ action: "users.edit", target: { id: "m-1", label: "Kevin", version: 7 }, values: [] });
    const bodies: unknown[] = [];
    server.use(
      http.get(base, () => HttpResponse.json(edit)),
      http.post(`${base}/applied`, async ({ request }) => {
        bodies.push(await request.json());
        await pause();
        return HttpResponse.json(status === 200 ? { ...edit, state: "applied" } : {}, { status });
      }),
    );
    const read: AssistantProposalValues = { fields: {}, lists: {}, rows: {} };
    const { result, client } = render(() => useAssistantProposal("users.edit@1", toRoleIds, read));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    const queryKey = assistantProposalQueryKey(edit.id);
    const fresh = { ...edit, conversationId: "otra-lectura" };
    const current = change === "misma sesión";
    await act(async () => {
      const marking = ready(result.current).markApplied(8);
      await waiting;
      if (!current) selectSession(profile("b"));
      if (change !== "otra organización") selectSession(profile("a"));
      if (!current) client.setQueryData(queryKey, fresh);
      const write = vi.spyOn(client, "setQueryData");
      const invalidate = vi.spyOn(client, "invalidateQueries");
      release();
      await expect(marking).resolves.toBeUndefined();
      expect(bodies).toEqual([{ version: 8 }]);
      expect(write).toHaveBeenCalledTimes(current && status === 200 ? 1 : 0);
      expect(invalidate).toHaveBeenCalledTimes(current && status === 500 ? 1 : 0);
      if (!current) expect(client.getQueryData(queryKey)).toEqual(fresh);
    });
  });
});
