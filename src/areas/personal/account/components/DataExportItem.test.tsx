import { act, screen, waitFor, within } from "@testing-library/react";
import { onlineManager } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { accountMethodsQueryKey } from "@/shared/account/api/loginMethods";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { saveBlobAs } from "@/shared/lib/saveFile";
import { consumerWithoutOrganizations } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

vi.mock("@/shared/lib/saveFile", async (original) => ({
  ...await original<typeof import("@/shared/lib/saveFile")>(), saveBlobAs: vi.fn(),
}));

const id = "e195bd31-fc48-4541-9244-7098aeab2951";
const path = "/api/me/data-export";
const download = `${path}/${id}/download`;
const link = `/cuenta?dataExport=${id}`;
const email = "destino@acme.example";
const accepted = () => HttpResponse.json({ id, state: "Queued", requestedAtUtc: "2026-12-28T13:00:00Z" }, { status: 202 });

function pauseResponse() {
  let resolve!: () => void;
  const promise = new Promise<void>((release) => { resolve = release; });
  return { promise, resolve };
}

function methods(dataExportEmail: string | null) {
  return HttpResponse.json({ dataExportEmail, methods: [], canLinkGoogle: false, needsPersonalLoginMethod: false,
    accountDeletionGraceDays: 30, soleOwnerOrganizations: [] });
}

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  vi.mocked(saveBlobAs).mockClear();
  server.use(http.get("/api/me/login-methods", () => methods(email)));
});

async function openRequest() {
  const user = userEvent.setup();
  const button = await screen.findByRole("button", { name: "Exportar" });
  await waitFor(() => expect(button).toBeEnabled());
  await user.click(button);
  return { button, user };
}

it("solo el titular confirma el destino del servidor, un doble clic registra un pedido y vuelve al botón", async () => {
  const pending = pauseResponse();
  const requests: Request[] = [];
  server.use(http.post(path, async ({ request }) => {
    requests.push(request);
    await pending.promise;
    return accepted();
  }));
  renderRouteWithProviders("/cuenta", { as: "business-no-permissions" });
  const { user, button } = await openRequest();
  const dialog = await screen.findByRole("dialog", { name: "Exportar mis datos" });
  expect(dialog).toHaveTextContent(email);
  expect(requests).toHaveLength(0);
  expect(await axe(dialog)).toHaveNoViolations();
  await user.dblClick(within(dialog).getByRole("button", { name: "Pedir copia" }));
  expect(await within(dialog).findByRole("button", { name: "Pidiendo…" })).toBeDisabled();
  pending.resolve();
  await screen.findByText(/Recibimos tu pedido/);
  expect(requests).toHaveLength(1);
  expect(requests[0]?.headers.get("Idempotency-Key")).toBeTruthy();
  expect(await requests[0]?.json()).toEqual({ confirmedEmail: email });
  expect(saveBlobAs).not.toHaveBeenCalled();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(button).toHaveFocus());
});

it("mientras el pedido sigue en curso no se puede cancelar ni cerrar con Escape", async () => {
  const pending = pauseResponse();
  server.use(http.post(path, async () => { await pending.promise; return accepted(); }));
  renderRouteWithProviders("/cuenta", { as: "consumer-empty" });
  const { user } = await openRequest();
  const dialog = screen.getByRole("dialog");
  try {
    await user.click(within(dialog).getByRole("button", { name: "Pedir copia" }));
    await within(dialog).findByRole("button", { name: "Pidiendo…" });
    await user.keyboard("{Escape}");
    expect(dialog).toBeVisible();
    expect(within(dialog).getByRole("button", { name: "Cancelar" })).toBeDisabled();
    expect(within(dialog).queryByRole("button", { name: "Cerrar" })).not.toBeInTheDocument();
  } finally { pending.resolve(); }
  await screen.findByText(/Recibimos tu pedido/);
});

it("conserva la dirección presentada y el recibo aunque cambie el principal antes y durante el pedido", async () => {
  const pending = pauseResponse();
  const requests: Request[] = [];
  server.use(http.post(path, async ({ request }) => {
    requests.push(request);
    await pending.promise;
    return accepted();
  }));
  const { queryClient } = renderRouteWithProviders("/cuenta", { as: "consumer-empty" });
  const { user } = await openRequest();
  async function changePrimary(address: string) {
    server.use(http.get("/api/me/login-methods", () => methods(address)));
    await act(async () => { await queryClient.invalidateQueries({ queryKey: accountMethodsQueryKey }); });
  }
  try {
    await changePrimary("otro@acme.example");
    expect(screen.getByRole("dialog")).toHaveTextContent(email);
    await user.click(screen.getByRole("button", { name: "Pedir copia" }));
    await waitFor(() => expect(requests).toHaveLength(1));
    await changePrimary("nuevo@acme.example");
    expect(screen.getByRole("button", { name: "Pidiendo…" })).toBeDisabled();
    expect(await requests[0]?.json()).toEqual({ confirmedEmail: email });
  } finally { pending.resolve(); }
  await screen.findByText(/Recibimos tu pedido/);
  expect(screen.getByRole("dialog")).toHaveTextContent(email);
  expect(requests).toHaveLength(1);
});

it("al rechazar el destino desactualizado relee los métodos y exige confirmar otra vez con nueva clave", async () => {
  const reread = pauseResponse();
  const requests: Request[] = [];
  const replacement = "otro@acme.example";
  server.use(
    http.get("/api/me/login-methods", async () => {
      if (!requests.length) return methods(email);
      await reread.promise;
      return methods(replacement);
    }),
    http.post(path, ({ request }) => {
      requests.push(request);
      return requests.length === 1
        ? HttpResponse.json({ code: "Identity.DataExport.EmailChanged" }, { status: 409 })
        : accepted();
    }),
  );
  renderRouteWithProviders("/cuenta", { as: "consumer-empty" });
  const { button, user } = await openRequest();
  try {
    await user.click(screen.getByRole("button", { name: "Pedir copia" }));
    await screen.findByText(/El correo de destino cambió/);
    const dialog = screen.getByRole("dialog");
    expect(dialog).not.toHaveTextContent(email);
    expect(within(dialog).queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Volver a Mi cuenta" }));
    expect(button).toBeDisabled();
  } finally { reread.resolve(); }
  await waitFor(() => expect(button).toBeEnabled());
  await user.click(button);
  expect(screen.getByRole("dialog")).toHaveTextContent(replacement);
  expect(requests).toHaveLength(1);
  await user.click(screen.getByRole("button", { name: "Pedir copia" }));
  await screen.findByText(/Recibimos tu pedido/);
  expect(screen.getByRole("dialog")).toHaveTextContent(replacement);
  expect(await Promise.all(requests.map((request) => request.json()))).toEqual([
    { confirmedEmail: email }, { confirmedEmail: replacement },
  ]);
  const keys = requests.map((request) => request.headers.get("Idempotency-Key"));
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBeTruthy();
  expect(keys[1]).not.toBe(keys[0]);
});

it("sin correo, ni el botón con teclado ni la ayuda en teléfono confirman un envío", async () => {
  const restore = asPhone();
  const pending = pauseResponse();
  server.use(http.get("/api/me/login-methods", async () => { await pending.promise; return methods(null); }));
  try {
    const user = userEvent.setup();
    renderRouteWithProviders("/cuenta", { as: "consumer-empty" });
    const button = await screen.findByRole("button", { name: "Exportar" });
    expect(button).toBeDisabled();
    pending.resolve();
    const info = await screen.findByRole("button", { name: "Por qué no podés exportar tus datos" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    button.focus();
    await user.keyboard("{Enter}");
    const title = "No podemos mandarte tus datos";
    expect(await screen.findByRole("dialog", { name: title })).toHaveTextContent(/verificá/i);
    expect(screen.queryByRole("button", { name: "Pedir copia" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(button).toHaveFocus());
    await user.click(info);
    const notice = await screen.findByRole("dialog", { name: title });
    await user.click(within(notice).getByRole("button", { name: "Agregar correo" }));
    expect(await screen.findByRole("textbox", { name: "Correo" })).toBeVisible();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  } finally { restore(); }
});

it("reintenta la misma solicitud después de un error de red", async () => {
  const keys: (string | null)[] = [];
  server.use(http.post(path, ({ request }) => {
    keys.push(request.headers.get("Idempotency-Key"));
    return keys.length === 1 ? HttpResponse.error() : accepted();
  }));
  renderRouteWithProviders("/cuenta", { as: "consumer-empty" });
  const { user } = await openRequest();
  await user.click(screen.getByRole("button", { name: "Pedir copia" }));
  await screen.findByText(/No pudimos conectarnos/);
  await user.click(screen.getByRole("button", { name: "Reintentar" }));
  await screen.findByText(/Recibimos tu pedido/);
  expect(keys[0]).toBeTruthy();
  expect(keys).toEqual([keys[0], keys[0]]);
});

it("si ya está sin conexión, recuperar la red no confirma un envío por sí solo", async () => {
  let calls = 0;
  server.use(http.post(path, () => { calls++; return accepted(); }));
  const { queryClient } = renderRouteWithProviders("/cuenta", { as: "consumer-empty" });
  const { user } = await openRequest();
  const wasOnline = onlineManager.isOnline();
  try {
    onlineManager.setOnline(false);
    await user.click(screen.getByRole("button", { name: "Pedir copia" }));
    await screen.findByText(/No pudimos conectarnos/);
    expect(queryClient.isMutating()).toBe(0);
    act(() => onlineManager.setOnline(true));
    expect(calls).toBe(0);
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    await screen.findByText(/Recibimos tu pedido/);
    expect(calls).toBe(1);
  } finally { onlineManager.setOnline(wasOnline); }
});

it("el 429 informa la espera y no permite repetir el pedido", async () => {
  server.use(http.post(path, () => HttpResponse.json({ code: "Security.RateLimit.Exceeded" },
    { status: 429, headers: { "Retry-After": "89" } })));
  renderRouteWithProviders("/cuenta", { as: "consumer-empty" });
  const { user } = await openRequest();
  await user.click(screen.getByRole("button", { name: "Pedir copia" }));
  await screen.findByText(/1:2\d/);
  expect(screen.getByRole("button", { name: "Reintentar" })).toBeDisabled();
});

it("si el correo se quitó en otra sesión al confirmar, explica cómo agregar uno", async () => {
  server.use(http.post(path, () => HttpResponse.json({ code: "Identity.DataExport.EmailRequired" }, { status: 400 })));
  renderRouteWithProviders("/cuenta", { as: "consumer-empty" });
  const { user } = await openRequest();
  await user.click(screen.getByRole("button", { name: "Pedir copia" }));
  expect(await screen.findByRole("dialog", { name: "No podemos mandarte tus datos" })).toBeVisible();
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
});

it("si la cuenta ya no está disponible, muestra la respuesta sin acusar recibo", async () => {
  server.use(http.post(path, () => HttpResponse.json({
    code: "Identity.DataExport.AccountUnavailable", detail: "No podés pedir tus datos desde esta cuenta.",
  }, { status: 409 })));
  renderRouteWithProviders("/cuenta", { as: "consumer-empty" });
  const { user } = await openRequest();
  await user.click(screen.getByRole("button", { name: "Pedir copia" }));
  await screen.findByText("No podés pedir tus datos desde esta cuenta.");
  expect(screen.queryByText(/Recibimos tu pedido/)).not.toBeInTheDocument();
});

it("sin sesión conserva el enlace hasta entrar", async () => {
  const { router } = renderRouteWithProviders(link);
  await waitFor(() => expect(new URLSearchParams(router.state.location.search).get("returnUrl")).toBe(link));
  expect(saveBlobAs).not.toHaveBeenCalled();
});

it("Plataforma no ofrece exportar ni consume el enlace", async () => {
  let calls = 0;
  server.use(http.get(download, () => { calls++; return HttpResponse.json({}); }));
  const { router } = renderRouteWithProviders(link, { as: "platform-operator" });
  await screen.findByRole("region", { name: "Privacidad" });
  await waitFor(() => expect(router.state.location.search).toBe(""));
  expect(screen.queryByRole("button", { name: "Exportar" })).not.toBeInTheDocument();
  expect(calls).toBe(0);
});

it("un valor que no es identificador no se interpola en la ruta de descarga", async () => {
  let calls = 0;
  server.use(http.get("/api/me/data-export/*", () => { calls++; return HttpResponse.json({}); }));
  const { router } = renderRouteWithProviders("/cuenta?dataExport=archivo%2Fexterno", { as: "consumer-empty" });
  await screen.findByText(/No encontramos esos datos en tu cuenta/);
  expect(router.state.location.search).toBe("");
  expect(calls).toBe(0);
  expect(saveBlobAs).not.toHaveBeenCalled();
});

it("quita solo el parámetro, espera y guarda un único archivo privado sin cachearlo", async () => {
  const pending = pauseResponse();
  let calls = 0;
  server.use(http.get(download, async () => { calls++; await pending.promise; return HttpResponse.json({ schemaVersion: 1 }); }));
  const { router, queryClient } = renderRouteWithProviders(link + "&otra=si", { as: "consumer-empty" });
  await screen.findByText("Descargando tus datos…");
  await waitFor(() => expect(router.state.location.search).toBe("?otra=si"));
  expect(saveBlobAs).not.toHaveBeenCalled();
  pending.resolve();
  await screen.findByText("Descargamos tus datos.");
  expect(calls).toBe(1);
  expect(saveBlobAs).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type: "application/json" }), "mis-datos.json", expect.objectContaining({ signal: expect.anything() }));
  expect(queryClient.getMutationCache().getAll().map((entry) => entry.state.data)).not.toContain(vi.mocked(saveBlobAs).mock.calls[0]?.[0]);
});

it.each([
  ["NotFound", "No encontramos esos datos en tu cuenta. Si los pediste con otra, entrá con esa."],
  ["Expired", "Este enlace venció. Volvé a pedir tus datos."],
])("el enlace con %s se retira sin iniciar otro pedido", async (code, message) => {
  server.use(http.get(download, () => HttpResponse.json({ code: "Identity.DataExport." + code, detail: "detalle ajeno" }, { status: 404 })));
  const { router } = renderRouteWithProviders(link, { as: "business-admin" });
  await screen.findByText(message);
  expect(router.state.location.search).toBe("");
  expect(screen.queryByText(/detalle ajeno/)).not.toBeInTheDocument();
  expect(saveBlobAs).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  if (code === "Expired") {
    await userEvent.setup().click(screen.getByRole("button", { name: "Pedir otra copia" }));
    expect(screen.getByRole("button", { name: "Pedir copia" })).toBeVisible();
  }
});

it.each(["StorageUnavailable", "NotReady", "Failed", "HTML"])("si falla por %s reintenta la descarga, nunca el pedido", async (code) => {
  let calls = 0;
  server.use(http.get(download, () => {
    if (++calls > 1) return HttpResponse.json({ schemaVersion: 1 });
    return code === "HTML" ? HttpResponse.html("<p>Sesión vencida</p>") :
      HttpResponse.json({ code: "Identity.DataExport." + code }, { status: code === "StorageUnavailable" ? 503 : 409 });
  }));
  renderRouteWithProviders(link, { as: "consumer-empty" });
  await screen.findByText("No pudimos descargar tus datos. Probá de nuevo.");
  expect(saveBlobAs).not.toHaveBeenCalled();
  await userEvent.setup().dblClick(screen.getByRole("button", { name: "Reintentar" }));
  await screen.findByText("Descargamos tus datos.");
  expect(calls).toBe(2);
  expect(saveBlobAs).toHaveBeenCalledTimes(1);
});

it("si cambia la cuenta durante la descarga, cancela la operación y no entrega el archivo", async () => {
  const pending = pauseResponse();
  let signal: AbortSignal | undefined;
  let calls = 0;
  server.use(http.get(download, async ({ request }) => {
    calls++;
    signal = request.signal;
    await pending.promise;
    return HttpResponse.json({ schemaVersion: 1 });
  }));
  const { queryClient, router } = renderRouteWithProviders(link, { as: "consumer-empty" });
  await waitFor(() => expect(signal).toBeDefined());
  expect(router.state.location.search).toBe("");
  act(() => { queryClient.setQueryData(currentUserQueryKey, { ...consumerWithoutOrganizations, id: "otra" }); });
  await waitFor(() => expect(signal?.aborted).toBe(true));
  pending.resolve();
  await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  expect(calls).toBe(1);
  expect(saveBlobAs).not.toHaveBeenCalled();
  expect(screen.queryByText("Descargamos tus datos.")).not.toBeInTheDocument();
});
