/** La conexión de Plataforma funciona sin módulos y nunca entrega la clave a un guardado posterior. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { changeCulture, configureI18n } from "@/shared/i18n";
import * as delay from "@/shared/lib/waitForDelay";
import { platformOperator } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { platformSettingsFixture } from "@/test/mocks/platformSettings";
import { server } from "@/test/mocks/server";
import { atWidth } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

const core = "/api/platform/settings";
const url = core + "/integrations/jira";
const site = "https://equipo.atlassian.net";
const email = "tecnica@example.test";
const testedAtUtc = "2026-12-30T13:00:00Z";
const testId = "00000000-0000-4000-8000-000000000001";
const ok = { site, email, success: true, testedAtUtc, testId, version: 0 };
const connected = { site, email, version: 3, configured: true, lastTestedAtUtc: testedAtUtc,
  lastTestSucceeded: true, changedAtUtc: testedAtUtc, changedBy: "Ana Ruiz" };
const manage = { ...platformOperator, moduleCapabilities: [], features: [],
  effectivePermissions: { ...platformOperator.effectivePermissions, platform: ["platform.settings.manage"] } };
const read = { ...manage, effectivePermissions: { ...manage.effectivePermissions, platform: ["platform.settings.read"] } };
const open = (me: typeof platformOperator = manage) => renderRouteWithProviders("/plataforma/configuracion", { as: "platform-operator", me });
const button = (name: string) => screen.findByRole("button", { name });
const fill = (name: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
const secret = "solo-simulador";
const reason = "Renovar conexión de prueba";
const code = "301206";
const requests = vi.fn();
const saves = vi.fn();
const globalSave = vi.fn();
const proofPath = "/api/platform/reauthentication";
const challenge = () => HttpResponse.json({ code: "Auth.Platform.ReauthenticationRequired" }, { status: 403 });
let recent = false;

beforeEach(async () => {
  vi.clearAllMocks();
  recent = false;
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(
    http.get(core, () => HttpResponse.json(platformSettingsFixture)),
    http.put(core, () => { globalSave(); return HttpResponse.json({ version: 2 }); }),
    http.get(url, () => HttpResponse.json({ configured: false, version: 0 })),
    http.post(url + "/test", async ({ request }) => {
      requests(await request.json(), request.headers.get("Idempotency-Key"));
      return HttpResponse.json(ok);
    }),
    http.post(proofPath, async ({ request }) => {
      expect(await request.json()).toEqual({ method: "authenticator", code });
      recent = true;
      return HttpResponse.json({});
    }),
    http.put(url, async ({ request }) => {
      if (!recent) return challenge();
      saves(await request.json());
      return HttpResponse.json(connected);
    }),
  );
});

async function prepare() {
  fireEvent.click(await button("Configurar conexión"));
  fill(/Sitio de Jira/, site);
  fill(/Correo de la cuenta técnica/, email);
  fill(/Clave de API/, secret);
}

async function verify() {
  await screen.findByText("Prueba correcta");
  fill(/^Motivo/, reason);
  fireEvent.click(await button("Revisar y guardar"));
  await screen.findByRole("dialog", { name: "Confirmá que sos vos" });
  fill("Código 1", code);
}

it.each([390, 1440])("alta sin Soporte a %i px, sin proyecto, reexposición ni escritura de los demás ajustes", async width => {
  const restore = atWidth(width);
  try {
    const { queryClient } = open();
    await prepare();
    expect(screen.queryByLabelText("Proyecto")).toBeNull();
    const test = await button("Probar conexión");
    fireEvent.click(test);
    fireEvent.click(test);
    await verify();
    expect(requests.mock.calls).toEqual([[{ site, email, apiKey: secret, version: 0 }, expect.any(String)]]);
    expect(screen.queryByDisplayValue(secret)).toBeNull();
    expect(saves).not.toHaveBeenCalled();
    const confirm = await button("Confirmar");
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await screen.findByText("Conectada");
    expect(saves).toHaveBeenCalledExactlyOnceWith({ version: 0, testId, reason });
    expect(globalSave).not.toHaveBeenCalled();
    expect(screen.getByText(/Ana Ruiz/)).toBeVisible();
    const cache = JSON.stringify([queryClient.getQueryCache().getAll().map(q => q.state),
      queryClient.getMutationCache().getAll().map(m => m.state)]);
    for (const privateValue of [secret, testId, code]) expect(cache).not.toContain(privateValue);
  } finally { restore(); }
});

it("no ofrece gestión ni pide el estado con permiso de lectura", async () => {
  const get = vi.fn();
  server.use(http.get(url, () => { get(); return HttpResponse.json(connected); }));
  open(read);
  await screen.findByText("Solo lectura");
  expect(screen.queryByRole("button", { name: "Integraciones" })).toBeNull();
  expect(screen.queryByText("Conexión con Jira")).toBeNull();
  expect(get).not.toHaveBeenCalled();
});

it.each([true, false])("renueva sin releer con la versión de la prueba vigente (éxito %s)", async success => {
  const get = vi.fn();
  server.use(http.get(url, () => { get(); return HttpResponse.json(connected); }),
    http.post(url + "/test", async ({ request }) => {
      requests(await request.json(), request.headers.get("Idempotency-Key"));
      return HttpResponse.json(requests.mock.calls.length === 1
        ? { ...ok, success, testId: null, version: 9 } : { ...ok, version: 9 });
    }));
  open();
  fireEvent.click(await button("Probar conexión"));
  await waitFor(() => expect(requests).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole("button", { name: "Revisar y guardar" })).toBeNull();
  const edit = success ? "Renovar clave" : "Revisar conexión";
  await waitFor(() => expect(screen.getByRole("button", { name: edit })).toBeEnabled());
  fireEvent.click(await button(edit));
  fill(/Nueva clave de API/, secret);
  fill(/^Motivo/, reason);
  fireEvent.click(await button("Probar nueva clave"));
  await verify();
  fireEvent.click(await button("Confirmar"));
  await waitFor(() => expect(saves).toHaveBeenCalledExactlyOnceWith({ version: 9, testId, reason }));
  expect(requests.mock.calls.map(call => call[0])).toEqual([{ version: 3 }, { version: 9, apiKey: secret }]);
  expect(get).toHaveBeenCalledTimes(1);
  expect(requests.mock.calls[0][1]).not.toBe(requests.mock.calls[1][1]);
});

it("rechazo al renovar mantiene la configuración anterior y obliga a indicar otra clave", async () => {
  server.use(http.get(url, () => HttpResponse.json(connected)),
    http.post(url + "/test", () => HttpResponse.json({ ...ok, success: false, testId: null, version: 3 })));
  open();
  fireEvent.click(await button("Renovar clave"));
  fill(/Nueva clave de API/, secret);
  fill(/^Motivo/, reason);
  fireEvent.click(await button("Probar nueva clave"));
  await screen.findByText(/No pudimos verificar el acceso/);
  expect(screen.queryByDisplayValue(secret)).toBeNull();
  expect(screen.getByText(new RegExp(email))).toBeVisible();
  fireEvent.click(await button("Revisar conexión"));
  expect(screen.getByLabelText(/Nueva clave de API/)).toHaveValue("");
  fireEvent.click(await button("Cancelar"));
  expect(screen.getByText("Conectada")).toBeVisible();
  expect(saves).not.toHaveBeenCalled();
});

it("mantiene Revisar acceso si se cancela la renovación de la vigente con prueba fallida", async () => {
  server.use(http.get(url, () => HttpResponse.json({ ...connected, lastTestSucceeded: false })));
  open();
  fireEvent.click(await button("Revisar conexión"));
  expect(screen.getByText("Revisar acceso")).toBeVisible();
  const general = screen.getByRole("form", { name: /Configuración/ });
  const reset = vi.fn();
  general.addEventListener("reset", reset);
  fireEvent.click(await button("Cancelar"));
  expect(reset).not.toHaveBeenCalled();
  expect(screen.getByText("Revisar acceso")).toBeVisible();
  expect(screen.queryByText("Conectada")).toBeNull();
  expect(await button("Volver a probar")).toBeEnabled();
  expect(requests).not.toHaveBeenCalled();
});

it("seguir editando conserva los campos de Jira y retira clave y prueba hasta la salida efectiva", async () => {
  const { router } = open();
  async function leave(choice: string) {
    await act(async () => { await router.navigate("/plataforma"); });
    const dialog = await screen.findByRole("dialog", { name: "¿Salir sin guardar?" });
    fireEvent.click(within(dialog).getByRole("button", { name: choice }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "¿Salir sin guardar?" })).toBeNull());
  }
  await prepare();
  await leave("Seguir editando");
  expect(screen.getByLabelText(/Sitio de Jira/)).toHaveValue(site);
  expect(screen.getByLabelText(/Correo de la cuenta técnica/)).toHaveValue(email);
  expect(screen.getByLabelText(/Clave de API/)).toHaveValue("");
  fill(/Clave de API/, secret);
  fireEvent.click(await button("Probar conexión"));
  await screen.findByText("Prueba correcta");
  fill(/^Motivo/, reason);
  await leave("Seguir editando");
  expect(screen.queryByRole("button", { name: "Revisar y guardar" })).toBeNull();
  expect(screen.getByLabelText(/Clave de API/)).toHaveValue("");
  fill(/Clave de API/, secret);
  fireEvent.click(await button("Probar conexión"));
  await screen.findByText("Prueba correcta");
  expect(screen.getByLabelText(/^Motivo/)).toHaveValue(reason);
  await leave("Salir sin guardar");
  await waitFor(() => expect(router.state.location.pathname).not.toBe("/plataforma/configuracion"));
  expect(saves).not.toHaveBeenCalled();
});

it("respeta la demora y la misma clave al reintentar una prueba de la vigente tras 503", async () => {
  const pause = vi.spyOn(delay, "waitForDelay").mockResolvedValue(undefined);
  try {
    server.use(http.get(url, () => HttpResponse.json(connected)),
      http.post(url + "/test", async ({ request }) => {
        requests(await request.json(), request.headers.get("Idempotency-Key"));
        if (requests.mock.calls.length === 1) return HttpResponse.json({ code: "Request.InProgress", retryAfter: 8 }, { status: 409 });
        if (requests.mock.calls.length === 2) return new HttpResponse(null, { status: 503 });
        return HttpResponse.json({ ...ok, testId: null, version: 4 });
      }));
    open();
    fireEvent.click(await button("Probar conexión"));
    await screen.findByRole("alert");
    fireEvent.click(await button("Probar conexión"));
    await waitFor(() => expect(requests).toHaveBeenCalledTimes(3));
    expect.soft(pause).toHaveBeenCalledWith(8, expect.anything());
    expect(requests.mock.calls[0]).toEqual([{ version: 3 }, expect.any(String)]);
    expect(requests.mock.calls[1]).toEqual(requests.mock.calls[0]);
    expect(requests.mock.calls[2]).toEqual(requests.mock.calls[0]);
  } finally { pause.mockRestore(); }
});

it.each(["http://equipo.atlassian.net", site + "/otro", site + "?a=1", site + ":8080", "https://otro.example.test",
  "https://equipo-.atlassian.net", "https://" + "a".repeat(64) + ".atlassian.net",
  "https://persona@equipo.atlassian.net"])("rechaza un sitio que no es el origen admisible %s", async value => {
  open();
  await prepare();
  fill(/Sitio de Jira/, value);
  fireEvent.click(await button("Probar conexión"));
  await screen.findByText(/Ingresá solo la dirección/);
  expect(requests).not.toHaveBeenCalled();
});

it("descarta el comprobante de una candidata emitido para otra versión", async () => {
  server.use(http.post(url + "/test", () => HttpResponse.json({ ...ok, version: 1 })));
  open();
  await prepare();
  fireEvent.click(await button("Probar conexión"));
  expect(await button("Volver a leer")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Revisar y guardar" })).toBeNull();
  expect(saves).not.toHaveBeenCalled();
});

it.each([undefined, -1, 1.5, 4_294_967_296])("descarta la prueba con versión ausente o inválida (%s)", async version => {
  server.use(http.post(url + "/test", () => HttpResponse.json({ ...ok, version })));
  open();
  await prepare();
  fireEvent.click(await button("Probar conexión"));
  await screen.findByRole("alert");
  expect(screen.queryByDisplayValue(secret)).toBeNull();
  expect(screen.queryByRole("button", { name: "Revisar y guardar" })).toBeNull();
  expect(saves).not.toHaveBeenCalled();
});

it("no admite guardar una prueba sin comprobante", async () => {
  server.use(http.post(url + "/test", () => HttpResponse.json({ ...ok, testId: null })));
  open();
  await prepare();
  fireEvent.click(await button("Probar conexión"));
  await screen.findByText(/No pudimos verificar el acceso/);
  expect(screen.queryByRole("button", { name: "Revisar y guardar" })).toBeNull();
});

it("no usa el código ni el comprobante de una prueba obsoleta tras 409", async () => {
  server.use(http.put(url, () => {
    if (!recent) return challenge();
    saves();
    return new HttpResponse(null, { status: 409 });
  }));
  open();
  await prepare();
  fireEvent.click(await button("Probar conexión"));
  await verify();
  fireEvent.click(await button("Confirmar"));
  const reload = await button("Volver a leer");
  server.use(http.get(url, () => HttpResponse.json(connected)));
  fireEvent.click(reload);
  await screen.findByText("Conectada");
  expect(screen.queryByLabelText("Código 1")).toBeNull();
  expect(saves).toHaveBeenCalledTimes(1);
});

it("una confirmación abierta pierde autoridad al retirar gestión, incluso antes del siguiente render", async () => {
  const { queryClient } = open();
  await prepare();
  fireEvent.click(await button("Probar conexión"));
  await verify();
  const confirm = await button("Confirmar");
  act(() => { queryClient.setQueryData(currentUserQueryKey, read); confirm.click(); });
  await screen.findByText("Solo lectura");
  await waitFor(() => expect(screen.queryByLabelText("Código 1")).toBeNull());
  expect(saves).not.toHaveBeenCalled();
});

it("al volver a editar exige otra prueba aunque el sitio sea el mismo", async () => {
  open();
  await prepare();
  fireEvent.click(await button("Probar conexión"));
  fireEvent.click(await button("Volver a editar"));
  expect(screen.getByLabelText(/Clave de API/)).toHaveValue("");
  expect(screen.queryByRole("button", { name: "Confirmar" })).toBeNull();
  expect(within(screen.getByRole("form", { name: /Configuración/ })).queryByDisplayValue(secret)).toBeNull();
});

it("la relectura vuelve a habilitar una prueba vencida aun si la versión sigue en cero", async () => {
  server.use(http.put(url, () => recent ? new HttpResponse(null, { status: 410 }) : challenge()));
  open();
  await prepare();
  fireEvent.click(await button("Probar conexión"));
  await verify();
  fireEvent.click(await button("Confirmar"));
  fireEvent.click(await button("Volver a leer"));
  expect(await button("Configurar conexión")).toBeEnabled();
});

it("no deja el secreto del operador en mensajes, caché ni campos ante error de prueba", async () => {
  server.use(http.post(url + "/test", () => HttpResponse.json({ detail: secret, retryAfter: 30 }, { status: 429 })));
  const { queryClient } = open();
  await prepare();
  fireEvent.click(await button("Probar conexión"));
  await screen.findByRole("alert");
  expect(screen.queryByText(new RegExp(secret))).toBeNull();
  expect(screen.getByLabelText(/Clave de API/)).toHaveValue("");
  expect(await button("Probar conexión")).toBeDisabled();
  expect(JSON.stringify(queryClient.getMutationCache().getAll().map(item => item.state))).not.toContain(secret);
});

it("rechaza guardar sin motivo o con código incompleto", async () => {
  open();
  await prepare();
  fireEvent.click(await button("Probar conexión"));
  fireEvent.click(await button("Revisar y guardar"));
  expect(await screen.findByText("Completá este campo.")).toBeVisible();
  fill(/^Motivo/, reason);
  fireEvent.click(await button("Revisar y guardar"));
  await screen.findByRole("dialog", { name: "Confirmá que sos vos" });
  fill("Código 1", "123");
  fireEvent.click(await button("Confirmar"));
  expect(await screen.findByRole("dialog", { name: "Confirmá que sos vos" })).toBeVisible();
  expect(recent).toBe(false);
  expect(saves).not.toHaveBeenCalled();
});

it("retira una prueba en vuelo al cambiar de operador y no recupera su comprobante", async () => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  let signal: AbortSignal | undefined;
  server.use(http.post(url + "/test", async ({ request }) => {
    signal = request.signal;
    await pending;
    return HttpResponse.json(ok);
  }));
  const { queryClient } = open();
  try {
    await prepare();
    fireEvent.click(await button("Probar conexión"));
    await waitFor(() => expect(signal).toBeDefined());
    act(() => { queryClient.setQueryData(currentUserQueryKey, { ...manage, id: "otra" }); });
    await waitFor(() => expect(signal?.aborted).toBe(true));
  } finally { release(); }
  expect(await button("Configurar conexión")).toBeVisible();
  expect(screen.queryByText("Prueba correcta")).toBeNull();
  expect(screen.queryByDisplayValue(secret)).toBeNull();
});

it("pide prueba reciente también en la prueba de la cuenta y repite solo el mismo pedido", async () => {
  server.use(http.post(url + "/test", async ({ request }) => {
    requests(await request.json(), request.headers.get("Idempotency-Key"));
    return recent ? HttpResponse.json(ok) : challenge();
  }));
  open();
  await prepare();
  fireEvent.click(await button("Probar conexión"));
  const dialog = await screen.findByRole("dialog", { name: "Confirmá que sos vos" });
  fill("Código 1", code);
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar" }));
  await screen.findByText("Prueba correcta");
  expect(requests.mock.calls).toHaveLength(2);
  expect(requests.mock.calls[0]).toEqual(requests.mock.calls[1]);
  expect(requests.mock.calls[1][0]).toEqual({ version: 0, site, email, apiKey: secret });
});
