import { MutationObserver, type QueryMeta } from "@tanstack/react-query";
import { toast } from "sonner";
import { beforeAll, afterEach, describe, expect, it, vi } from "vitest";
import i18n, { configureI18n } from "@/shared/i18n";
import { organizationProblem } from "@/test/mocks/organizationAvailability";
import { ApiError } from "./ApiError";
import { clearAccessError, getAccessError } from "./accessErrorStore";
import { actionErrorMessage } from "./errorMessage";
import { createQueryClient, queryClient } from "./queryClient";
import { currentUserQueryKey } from "./queryKeys";

beforeAll(async () => {
  await configureI18n([
    { code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true },
    { code: "en-US", languageCode: "en", fallbackCulture: "es-AR", isEnabled: true, isDefault: false },
  ]);
});

afterEach(() => {
  queryClient.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function failQuery(key: string, error: ApiError, meta?: { silent: boolean }): Promise<ApiError> {
  const caught = await queryClient.fetchQuery({
    queryKey: [key],
    queryFn: () => Promise.reject(error),
    retry: false,
    meta,
  }).catch((failure: unknown) => failure);
  expect(caught).toBe(error);
  return caught as ApiError;
}

describe("queryClient", () => {
  it("limita también los reintentos de errores inesperados", () => {
    const retry = queryClient.getDefaultOptions().queries?.retry;
    expect(retry).toBeTypeOf("function");
    if (typeof retry !== "function") throw new Error("retry debe ser función");
    expect(retry(0, new Error("unexpected"))).toBe(true);
    expect(retry(2, new Error("unexpected"))).toBe(false);
  });

  it.each([401, 403])("no muestra toast para %i", async (status) => {
    const toastError = vi.spyOn(toast, "error");
    await failQuery(`status-${status}`, new ApiError(status, { code: `Http.${status}` }));
    expect(toastError).not.toHaveBeenCalled();
  });

  it("respeta meta.silent cuando la pantalla maneja el error", async () => {
    const toastError = vi.spyOn(toast, "error");
    await failQuery("silent", new ApiError(500, { code: "General.Unexpected", traceId: "trace-silent" }), { silent: true });
    expect(toastError).not.toHaveBeenCalled();
  });

  it("muestra un error de red con acción Reintentar", async () => {
    const toastError = vi.spyOn(toast, "error");
    await failQuery("network", ApiError.network());

    expect(toastError).toHaveBeenCalledWith(
      i18n.t("network", { ns: "errors" }),
      expect.objectContaining({
        action: expect.objectContaining({ label: i18n.t("actions.retry") }),
        duration: Number.POSITIVE_INFINITY,
        closeButton: true,
      }),
    );
  });

  it("muestra el aviso 5xx y permite copiar el traceId sin exponerlo en pantalla", async () => {
    const toastError = vi.spyOn(toast, "error");
    const toastSuccess = vi.spyOn(toast, "success");
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await failQuery("server", new ApiError(500, {
      code: "General.Unexpected", detail: "Detalle interno", traceId: "trace-abc-123",
    }));

    expect(toastError).toHaveBeenCalledWith(i18n.t("server", { ns: "errors" }), expect.objectContaining({
      action: expect.objectContaining({ label: i18n.t("copyCode", { ns: "errors" }) }),
      duration: Number.POSITIVE_INFINITY,
      closeButton: true,
    }));
    const options = toastError.mock.calls.find(([message]) => message === i18n.t("server", { ns: "errors" }))?.[1] as unknown as { action: { onClick: () => void | Promise<void> }; description?: string };
    expect(options.description).toBeUndefined();
    await options.action.onClick();
    expect(writeText).toHaveBeenCalledWith("trace-abc-123");
    expect(toastSuccess).toHaveBeenCalledWith(i18n.t("codeCopied", { ns: "errors" }));
  });

  // K1: la base de la organización no responde. Es un 5xx de ese pedido, con el texto que tradujo el back.
  it("avisa la base de la organización que no responde con su texto y «Copiar código»", async () => {
    const toastError = vi.spyOn(toast, "error");
    await failQuery("data-unavailable", new ApiError(503, organizationProblem("Tenancy.Tenant.DataUnavailable")));
    expect(toastError).toHaveBeenCalledExactlyOnceWith(
      "No pudimos acceder a los datos de la organización. Probá de nuevo en unos minutos. Si era un cambio, fijate antes si quedó guardado.",
      expect.objectContaining({ action: expect.objectContaining({ label: "Copiar código" }) }));
  });

  it.each(["Tenancy.Tenant.Maintenance", "Tenancy.Tenant.ReloadRequired"] as const)("no repite %s, que ya resolvió la app entera", async (code) => {
    const toastError = vi.spyOn(toast, "error");
    clearAccessError();
    const error = new ApiError(503, organizationProblem(code));
    await failQuery(code, error);
    await new MutationObserver(queryClient, { mutationFn: () => Promise.reject(error) }).mutate().catch(() => undefined);
    expect(toastError).not.toHaveBeenCalled();
    expect(getAccessError()).toBeNull();
    expect(actionErrorMessage(error, i18n.t)).toBeNull();
  });

  it("muestra un 429 sin reintento automático y conserva retryAfterSeconds", async () => {
    const toastError = vi.spyOn(toast, "error");
    const call = vi.fn(async () => {
      throw new ApiError(429, { code: "Http.TooManyRequests", retryAfter: 42, detail: "Esperá." });
    });
    const caught = await queryClient.fetchQuery({ queryKey: ["limited"], queryFn: call }).catch((error: unknown) => error);

    expect(call).toHaveBeenCalledTimes(1);
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).retryAfterSeconds).toBe(42);
    // 210: sin una acción, el aviso de error se va a los 10 s.
    expect(toastError).toHaveBeenCalledWith(i18n.t("rateLimited", { ns: "errors" }), expect.objectContaining({
      duration: 10_000,
      closeButton: true,
    }));
  });

  it("muestra el detail ya traducido de un error de negocio", async () => {
    const toastError = vi.spyOn(toast, "error");
    await failQuery("business", new ApiError(409, { code: "Users.Email.AlreadyTaken", detail: "Ese correo ya está en uso." }));
    expect(toastError).toHaveBeenCalledWith("Ese correo ya está en uso.", expect.objectContaining({
      duration: 10_000,
      closeButton: true,
    }));
  });
});

// F1: el cliente HTTP solo transporta; la pantalla «sin permiso» la decide la consulta que lo declara en `meta`.
describe("bloqueo de la vista por un 403", () => {
  async function failWith(error: ApiError, meta?: QueryMeta): Promise<void> {
    const client = createQueryClient({ queries: { retry: false } });
    await client.fetchQuery({ queryKey: ["vista"], queryFn: () => Promise.reject(error), meta }).catch(() => undefined);
  }

  it("lo publica cuando viene de la consulta principal de la pantalla", async () => {
    const error = new ApiError(403, { code: "Authorization.Forbidden" });
    await failWith(error, { silent: true, blocksView: true });
    expect(getAccessError()).toBe(error);
  });

  it("no lo publica cuando viene de una consulta secundaria", async () => {
    await failWith(new ApiError(403, { code: "Authorization.Forbidden" }), { silent: true });
    expect(getAccessError()).toBeNull();
  });

  it("los términos nuevos siguen su camino desde cualquier consulta o mutación", async () => {
    const fromQuery = new ApiError(403, { code: "Legal.AcceptanceRequired" });
    await failWith(fromQuery, { silent: true });
    expect(getAccessError()).toBe(fromQuery);

    const fromMutation = new ApiError(403, { code: "Legal.AcceptanceRequired" });
    const client = createQueryClient();
    await new MutationObserver(client, { mutationFn: () => Promise.reject(fromMutation) }).mutate().catch(() => undefined);
    expect(getAccessError()).toBe(fromMutation);
  });

  it("ante un 403 de pérdida de permiso en una mutación, vuelve a leer /api/me y la pantalla sin mostrar error en el formulario (290)", async () => {
    clearAccessError();
    const client = createQueryClient({ queries: { retry: false } });
    const meReads = vi.fn().mockResolvedValue({ id: "u1" });
    const screenReads = vi.fn().mockResolvedValue({ name: "Grupo Delta" });
    const meObserver = new (await import("@tanstack/react-query")).QueryObserver(client, { queryKey: ["current-user"], queryFn: meReads });
    const screenObserver = new (await import("@tanstack/react-query")).QueryObserver(client, { queryKey: ["settings"], queryFn: screenReads, meta: { silent: true, blocksView: true } });
    const stopMe = meObserver.subscribe(() => {});
    const stopScreen = screenObserver.subscribe(() => {});
    try {
      await vi.waitFor(() => expect(meReads).toHaveBeenCalledTimes(1));
      await vi.waitFor(() => expect(screenReads).toHaveBeenCalledTimes(1));

      const error = new ApiError(403, { code: "Http.Forbidden", detail: "No autorizado." });
      await new MutationObserver(client, { mutationFn: () => Promise.reject(error) }).mutate().catch(() => undefined);

      expect(getAccessError()).toBeNull();
      expect(actionErrorMessage(error, i18n.t)).toBeNull();
      await vi.waitFor(() => expect(meReads).toHaveBeenCalledTimes(2));
      await vi.waitFor(() => expect(screenReads).toHaveBeenCalledTimes(2));
    } finally {
      stopMe();
      stopScreen();
    }
  });

  it("ante un 403 de pérdida de permiso al probar una vista previa, relee /api/me y la pantalla sin reintentar en bucle la vista previa (290)", async () => {
    clearAccessError();
    const client = createQueryClient({ queries: { retry: false } });
    const meReads = vi.fn().mockResolvedValue({ id: "u1" });
    const screenReads = vi.fn().mockResolvedValue({ id: "c-1" });
    const previewReads = vi.fn().mockRejectedValue(new ApiError(403, { code: "Http.Forbidden" }));
    const { QueryObserver } = await import("@tanstack/react-query");
    const stopMe = new QueryObserver(client, { queryKey: ["current-user"], queryFn: meReads }).subscribe(() => {});
    const stopScreen = new QueryObserver(client, { queryKey: ["catalog", "c-1"], queryFn: screenReads, meta: { silent: true, blocksView: true } }).subscribe(() => {});
    try {
      await vi.waitFor(() => expect(meReads).toHaveBeenCalledTimes(1));
      await vi.waitFor(() => expect(screenReads).toHaveBeenCalledTimes(1));

      await client.fetchQuery({ queryKey: ["preview"], queryFn: previewReads, meta: { silent: true, refreshesScreenOnForbidden: true } }).catch(() => undefined);

      await vi.waitFor(() => expect(meReads).toHaveBeenCalledTimes(2));
      await vi.waitFor(() => expect(screenReads).toHaveBeenCalledTimes(2));
      expect(previewReads).toHaveBeenCalledTimes(1);
    } finally {
      stopMe();
      stopScreen();
    }
  });

  it("limpia el bloqueo de organización no disponible cuando /api/me confirma que volvió a estar activa, y lo mantiene si sigue suspendida", async () => {
    clearAccessError();
    const client = createQueryClient({ queries: { retry: false } });
    let status: "Suspended" | "Active" = "Suspended";
    const meReads = vi.fn().mockImplementation(async () => ({
      id: "u1",
      activeTenantId: "beta",
      organizations: [{ id: "beta", name: "Beta S.R.L.", roleName: null, status, memberStatus: "Active", isSelectable: status === "Active" }],
    }));
    const { QueryObserver } = await import("@tanstack/react-query");
    const stopMe = new QueryObserver(client, { queryKey: ["current-user"], queryFn: meReads }).subscribe(() => {});
    try {
      await vi.waitFor(() => expect(meReads).toHaveBeenCalledTimes(1));

      const suspendedError = new ApiError(403, { code: "Tenancy.Tenant.Suspended", organizationName: "Beta S.R.L.", tenantId: "beta" });
      await new MutationObserver(client, { mutationFn: () => Promise.reject(suspendedError) }).mutate().catch(() => undefined);

      await vi.waitFor(() => expect(meReads).toHaveBeenCalledTimes(2));
      expect(getAccessError()).toBe(suspendedError);

      status = "Active";
      await client.invalidateQueries({ queryKey: ["current-user"] });
      await vi.waitFor(() => expect(meReads).toHaveBeenCalledTimes(3));
      expect(getAccessError()).toBeNull();
    } finally {
      stopMe();
    }
  });

  it("no publica la organización no disponible de un guardado viejo después de cambiar de organización", async () => {
    clearAccessError();
    const client = createQueryClient({ queries: { retry: false } });
    let rejectLateSave!: (reason?: unknown) => void;
    const promise = new Promise<never>((_, reject) => { rejectLateSave = reject; });
    const mutation = client.getMutationCache().build(client, { mutationFn: () => promise });
    const lateSave = mutation.execute(undefined).catch(() => undefined);

    client.clear();
    client.setQueryData(["current-user"], {
      id: "u1",
      activeTenantId: "gamma",
      organizations: [{ id: "gamma", name: "Gamma S.A.", roleName: "Dueño", status: "Active", memberStatus: "Active", isSelectable: true }],
    });

    rejectLateSave(new ApiError(403, { code: "Tenancy.Tenant.Suspended", organizationName: "Beta S.R.L.", tenantId: "beta" }));
    await lateSave;

    expect(getAccessError()).toBeNull();
  });
});

describe("sesión de los avisos de una mutación", () => {
  const origin = { id: "ana", access: "business", activeTenantId: "empresa-a" };
  const serverError = new ApiError(500, { code: "General.Unexpected", traceId: "trace-a" });

  it.each([
    { change: "organización", next: { ...origin, activeTenantId: "empresa-b" } },
    { change: "cuenta", next: { ...origin, id: "bea" } },
  ])("no ofrece copiar ni reenviar si la respuesta llega tras cambiar de $change", async ({ next }) => {
    const show = vi.spyOn(toast, "error");
    queryClient.setQueryData(currentUserQueryKey, origin);
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const save = vi.fn(async (error: ApiError) => { await gate; throw error; });
    const pending = [serverError, ApiError.network()].map(error =>
      new MutationObserver(queryClient, { mutationFn: save }).mutate(error).catch((failure: unknown) => failure));
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    queryClient.clear();
    queryClient.setQueryData(currentUserQueryKey, next);
    release();
    expect(await Promise.all(pending)).toEqual([serverError, expect.objectContaining({ isNetworkError: true })]);
    expect(show).not.toHaveBeenCalled();
  });

  it.each([false, true])("las acciones retenidas sobreviven al vencimiento solo en la sesión original (reinicio %s)", async reset => {
    const show = vi.spyOn(toast, "error");
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    queryClient.setQueryData(currentUserQueryKey, origin);
    const save = vi.fn().mockRejectedValueOnce(serverError).mockRejectedValueOnce(ApiError.network()).mockResolvedValue("ok");
    for (const value of ["uno", "dos"]) {
      const mutation = queryClient.getMutationCache().build(queryClient, { mutationFn: save, gcTime: 0 });
      await mutation.execute(value).catch(() => undefined);
    }
    await vi.waitFor(() => expect(queryClient.getMutationCache().getAll()).toHaveLength(0));
    const [copy, retry] = show.mock.calls.map(([, options]) => options?.action);
    expect(copy).toMatchObject({ label: "Copiar código" });
    expect(retry).toMatchObject({ label: "Reintentar" });
    if (reset) {
      queryClient.clear();
      queryClient.setQueryData(currentUserQueryKey, origin);
    }
    for (const action of [copy, retry]) {
      if (!action || typeof action !== "object" || !("onClick" in action)) throw new Error("Falta la acción del aviso.");
      await Reflect.apply(action.onClick, undefined, []);
    }
    if (reset) {
      expect(writeText).not.toHaveBeenCalled();
      expect(save).toHaveBeenCalledTimes(2);
    } else {
      expect(writeText).toHaveBeenCalledWith("trace-a");
      await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(3));
      expect(save.mock.calls[2]?.[0]).toBe("dos");
    }
  });
});

// F2: las mutaciones avisan red, 5xx y 429 en un solo lugar, salvo las que lo muestran en su pantalla.
describe("avisos de las mutaciones", () => {
  function observe<T>(mutationFn: () => Promise<T>, meta?: { handlesError?: boolean; handlesRateLimit?: boolean }) {
    return new MutationObserver(createQueryClient(), { mutationFn, meta });
  }

  it("sin conexión: «No pudimos conectarnos» con «Reintentar», que vuelve a enviar lo mismo", async () => {
    const toastError = vi.spyOn(toast, "error");
    const sent = vi.fn().mockRejectedValueOnce(ApiError.network()).mockResolvedValueOnce("ok");
    const observer = observe(sent);
    await observer.mutate().catch(() => undefined);

    expect(toastError).toHaveBeenCalledWith("No pudimos conectarnos. Revisá tu conexión.", expect.objectContaining({
      action: expect.objectContaining({ label: "Reintentar" }),
      duration: Number.POSITIVE_INFINITY,
      closeButton: true,
    }));
    const options = toastError.mock.calls[0]?.[1] as unknown as { action: { onClick: () => void } };
    options.action.onClick();
    await vi.waitFor(() => expect(observer.getCurrentResult().status).toBe("success"));
    expect(sent).toHaveBeenCalledTimes(2);
  });

  it("un 5xx ofrece copiar el código de seguimiento sin mostrarlo", async () => {
    const toastError = vi.spyOn(toast, "error");
    await observe(() => Promise.reject(new ApiError(500, { code: "General.Unexpected", detail: "Detalle interno", traceId: "trace-mutation" })))
      .mutate().catch(() => undefined);

    expect(toastError).toHaveBeenCalledWith("Algo salió mal. Probá de nuevo en un rato.", expect.objectContaining({
      action: expect.objectContaining({ label: "Copiar código" }),
      // Tablero Avisos, «Error del servidor»: en la compu, el botón va debajo del texto (sonner.tsx, `toastErrorWithCode`).
      className: "aviso-codigo",
    }));
  });

  it("la base de la organización que no responde se avisa con su texto, sin volver a enviar", async () => {
    const toastError = vi.spyOn(toast, "error");
    const sent = vi.fn().mockRejectedValue(new ApiError(503, organizationProblem("Tenancy.Tenant.DataUnavailable")));
    await observe(sent).mutate().catch(() => undefined);

    expect(sent).toHaveBeenCalledTimes(1);
    expect(toastError).toHaveBeenCalledExactlyOnceWith(
      "No pudimos acceder a los datos de la organización. Probá de nuevo en unos minutos. Si era un cambio, fijate antes si quedó guardado.",
      expect.objectContaining({ action: expect.objectContaining({ label: "Copiar código" }) }));
  });

  it("un 429 avisa sin reintentar solo", async () => {
    const toastError = vi.spyOn(toast, "error");
    const sent = vi.fn().mockRejectedValue(new ApiError(429, { code: "Http.TooManyRequests", retryAfter: 30 }));
    await observe(sent).mutate().catch(() => undefined);

    expect(sent).toHaveBeenCalledTimes(1);
    expect(toastError).toHaveBeenCalledWith("Hiciste muchos pedidos seguidos. Probá de nuevo en unos segundos.", expect.anything());
  });

  // 0063: el tope diario del correo no es «muchos pedidos seguidos». El reenvío de una invitación, que no tiene un botón
  // que cuente, lo avisa abajo con el texto del back y la espera en horas y minutos (§7), sin reintentar solo.
  it("el tope diario del correo avisa con su texto y la espera", async () => {
    const toastError = vi.spyOn(toast, "error");
    const detail = "Por ahora no se pueden mandar más correos, y no se guardó nada. Probá de nuevo más tarde.";
    const sent = vi.fn().mockRejectedValue(new ApiError(429, { code: "Messaging.Email.DailyLimit", detail, retryAfter: 82345 }));
    await observe(sent).mutate().catch(() => undefined);

    expect(sent).toHaveBeenCalledTimes(1);
    expect(toastError).toHaveBeenCalledWith(`${detail} Reintentá en 22 h 53 min`, expect.anything());
  });

  // B9: reenviar desde Usuarios o desde una empresa una invitación por WhatsApp pasa por su tope diario, que tampoco es
  // «muchos pedidos seguidos»: el aviso de abajo dice su texto y la espera, como el del correo.
  it("el tope diario de las invitaciones por WhatsApp avisa con su texto y la espera", async () => {
    const toastError = vi.spyOn(toast, "error");
    const detail = "Por ahora no se pueden mandar más invitaciones por WhatsApp, y no se guardó nada. Probá de nuevo más tarde.";
    const sent = vi.fn().mockRejectedValue(new ApiError(429, { code: "WhatsApp.PhoneImport.DailyLimit", detail, retryAfter: 82345 }));
    await observe(sent).mutate().catch(() => undefined);

    expect(sent).toHaveBeenCalledTimes(1);
    expect(toastError).toHaveBeenCalledWith(`${detail} Reintentá en 22 h 53 min`, expect.anything());
  });

  it("el tope diario del correo sin espera dice solo su texto", async () => {
    const toastError = vi.spyOn(toast, "error");
    const detail = "Por ahora no se pueden mandar más correos, y no se guardó nada. Probá de nuevo más tarde.";
    await observe(() => Promise.reject(new ApiError(429, { code: "Messaging.Email.DailyLimit", detail }))).mutate().catch(() => undefined);

    expect(toastError).toHaveBeenCalledWith(detail, expect.anything());
  });

  // Mi cuenta (P2): la pantalla que dice el límite en el lugar de la acción, con su cuenta, no repite el aviso abajo.
  it("el tope diario del correo de una pantalla que lo dice en su lugar no avisa abajo", async () => {
    const toastError = vi.spyOn(toast, "error");
    const error = new ApiError(429, { code: "Messaging.Email.DailyLimit", detail: "Por ahora no se pueden mandar más correos.", retryAfter: 82345 });
    await observe(() => Promise.reject(error), { handlesRateLimit: true }).mutate().catch(() => undefined);

    expect(toastError).not.toHaveBeenCalled();
  });

  // 0061: un 403 nuevo de quien da lo que no tiene es de negocio. Va en la pantalla de la acción, con el texto del back:
  // ni un aviso abajo ni «No tenés permiso» en lugar de la pantalla.
  it.each([
    "Roles.Role.PermissionsNotHeld", "Tenancy.Member.RolesNotHeld", "Tenancy.Member.HasMorePermissions",
    "Companies.Membership.RolesNotHeld", "Companies.Membership.HasMorePermissions",
    "Platform.Operator.PermissionsNotHeld", "Platform.Operator.HasMorePermissions",
  ])("el 403 %s queda para su pantalla", async (code) => {
    const toastError = vi.spyOn(toast, "error");
    clearAccessError();
    const error = new ApiError(403, { code, detail: "No podés dar ni quitar permisos que no tenés." });
    await observe(() => Promise.reject(error)).mutate().catch(() => undefined);

    expect(toastError).not.toHaveBeenCalled();
    expect(getAccessError()).toBeNull();
    expect(actionErrorMessage(error, i18n.t)).toBe("No podés dar ni quitar permisos que no tenés.");
  });

  it("deja los errores de negocio a su pantalla y respeta meta.handlesError", async () => {
    const toastError = vi.spyOn(toast, "error");
    await observe(() => Promise.reject(new ApiError(409, { code: "Roles.Role.AlreadyExists", detail: "Ya existe." }))).mutate().catch(() => undefined);
    await observe(() => Promise.reject(ApiError.network()), { handlesError: true }).mutate().catch(() => undefined);

    expect(toastError).not.toHaveBeenCalled();
  });
});
