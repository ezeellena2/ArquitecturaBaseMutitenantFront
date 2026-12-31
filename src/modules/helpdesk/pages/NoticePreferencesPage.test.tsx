/** V3F-Preferencias. Las elecciones corresponden al acceso vigente y nunca conceden acceso a un teléfono. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { toast } from "sonner";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { businessUser } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { atWidth } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { noticePreferencesRoot } from "../api/noticePreferences";

const path = "/org/avisos/preferencias";
const url = "/api/organization/helpdesk/notice-preferences";
const me = { ...businessUser, features: ["helpdesk"],
  effectivePermissions: { ...businessUser.effectivePermissions, organization: ["helpdesk.request"] } };
const original = { reply: true, resolution: true, reopening: false, version: 0, phoneVerified: true,
  whatsappAvailable: true, templateAvailable: true, windowOpen: true, muteVersion: null, mutedUntilUtc: null };
const render = () => renderRouteWithProviders(path, { as: "business-admin", me });
const reply = () => screen.findByRole("switch", { name: "Nueva respuesta pública" });
const save = () => screen.getByRole("button", { name: "Guardar cambios" });

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(http.get(url, () => HttpResponse.json(original)));
});

it("guarda solo los tres motivos y la versión y usa la nueva en el siguiente cambio", async () => {
  const writes = vi.fn();
  server.use(http.put(url, async ({ request }) => {
    const body = await request.json() as typeof original;
    writes(body);
    return HttpResponse.json({ ...original, ...body, version: body.version + 1 });
  }));
  render();
  const toggle = await reply();
  expect(toggle).toBeChecked();
  expect(screen.getAllByRole("switch")).toHaveLength(3);
  expect(save()).toBeDisabled();
  fireEvent.click(toggle);
  fireEvent.click(save());
  await waitFor(() => expect(writes).toHaveBeenCalledExactlyOnceWith({ reply: false, resolution: true, reopening: false, version: 0 }));
  await waitFor(() => expect(save()).toBeDisabled());
  fireEvent.click(await screen.findByRole("switch", { name: "Reapertura" }));
  fireEvent.click(save());
  await waitFor(() => expect(writes).toHaveBeenLastCalledWith({ reply: false, resolution: true, reopening: true, version: 1 }));
});

it("404 al guardar retira preferencias y borrador sin repetir la lectura", async () => {
  const read = vi.fn(() => HttpResponse.json(original));
  const put = vi.fn(() => new HttpResponse(null, { status: 404 }));
  server.use(http.get(url, read), http.put(url, put));
  render();
  fireEvent.click(await reply());
  fireEvent.click(save());
  expect(await screen.findByText("No encontramos esta página")).toBeVisible();
  expect(screen.queryAllByRole("switch")).toHaveLength(0);
  expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull();
  expect(put).toHaveBeenCalledOnce();
  expect(read).toHaveBeenCalledOnce();
});

it("404 al guardar que llega tarde no retira las preferencias de otra organización", async () => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const put = vi.fn(async () => { await pending; return new HttpResponse(null, { status: 404 }); });
  server.use(http.put(url, put));
  const { queryClient } = render();
  fireEvent.click(await reply());
  fireEvent.click(save());
  await waitFor(() => expect(put).toHaveBeenCalledOnce());
  server.use(http.get(url, () => HttpResponse.json({ ...original, reopening: true, version: 2 })));
  act(() => { queryClient.setQueryData(currentUserQueryKey, { ...me, activeTenantId: "otra" }); });
  await waitFor(() => expect(screen.getByRole("switch", { name: "Reapertura" })).toBeChecked());
  fireEvent.click(await reply());
  release();
  await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  expect(screen.queryByText("No encontramos esta página")).toBeNull();
  expect(await reply()).not.toBeChecked();
  expect(save()).toBeEnabled();
});

it.each([
  "sin canal", "sin canal en la base", "versión posterior", "otra organización",
  "relectura fallida por red", "relectura fallida por 503",
])("éxito demorado tras releer %s", async scenario => {
  const success = vi.spyOn(toast, "success");
  onTestFinished(() => { success.mockRestore(); });
  const saved = { ...original, reopening: true, version: 1 };
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const writes = vi.fn();
  server.use(http.put(url, async ({ request }) => {
    writes(await request.json());
    await pending;
    return HttpResponse.json(saved);
  }));
  const { queryClient } = render();
  fireEvent.click(await screen.findByRole("switch", { name: "Reapertura" }));
  fireEvent.click(save());
  await waitFor(() => expect(writes).toHaveBeenCalledExactlyOnceWith({
    reply: true, resolution: true, reopening: true, version: 0,
  }));

  const another = scenario === "otra organización";
  const fresh = scenario.startsWith("sin canal") ? { ...saved, whatsappAvailable: false }
    : { ...original, resolution: false, version: 2 };
  const failed = scenario.startsWith("relectura fallida");
  let attempts = 0;
  const read = vi.fn(() => {
    if (++attempts === 2 && failed)
      return scenario.endsWith("503") ? new HttpResponse(null, { status: 503 }) : HttpResponse.error();
    return HttpResponse.json(scenario === "sin canal en la base" ? { ...original, whatsappAvailable: false } : fresh);
  });
  server.use(http.get(url, read));
  if (another) {
    act(() => { queryClient.setQueryData(currentUserQueryKey, { ...me, activeTenantId: "otra" }); });
    await waitFor(() => expect(screen.getByRole("switch", { name: "Resolución" })).not.toBeChecked());
    fireEvent.click(await reply());
  } else {
    await act(async () => { await queryClient.refetchQueries({ queryKey: noticePreferencesRoot }); });
    if (!fresh.whatsappAvailable) await screen.findByText(/WhatsApp no está disponible/);
  }
  release();
  await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  expect(writes).toHaveBeenCalledOnce();
  expect(read).toHaveBeenCalledTimes(scenario === "versión posterior" || failed ? 2 : 1);
  expect(queryClient.getQueryData([...noticePreferencesRoot, "own", me.id, another ? "otra" : me.activeTenantId])).toEqual(fresh);
  expect(screen.getByRole("switch", { name: "Reapertura" })).toHaveAttribute("aria-checked", String(fresh.reopening));
  expect(screen.getByRole("switch", { name: "Resolución" })).toHaveAttribute("aria-checked", String(fresh.resolution));
  if (!fresh.whatsappAvailable) {
    expect(screen.getByText(/WhatsApp no está disponible/)).toBeVisible();
    expect(screen.getByText("Solo podés desactivar avisos.")).toBeVisible();
  }
  if (failed) {
    expect(success).not.toHaveBeenCalled();
    expect(await reply()).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ver lo nuevo" }));
    await waitFor(() => expect(screen.getByRole("switch", { name: "Resolución" })).toBeEnabled());
    expect(read).toHaveBeenCalledTimes(3);
    expect(writes).toHaveBeenCalledOnce();
    expect(success).not.toHaveBeenCalled();
    expect(save()).toBeDisabled();
  } else if (another) {
    expect(await reply()).not.toBeChecked();
    expect(save()).toBeEnabled();
  } else expect(save()).toBeDisabled();
});

it.each(["404", "409", "red"])("corte durante el envío con fallo posterior de %s en la misma organización", async failure => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const writes = vi.fn();
  server.use(http.put(url, async ({ request }) => {
    writes(await request.json());
    await pending;
    if (failure === "409") return HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 });
    return failure === "404" ? new HttpResponse(null, { status: 404 }) : HttpResponse.error();
  }));
  const { queryClient } = render();
  fireEvent.click(await reply());
  const reopening = screen.getByRole("switch", { name: "Reapertura" });
  fireEvent.click(reopening);
  fireEvent.click(save());
  await waitFor(() => expect(writes).toHaveBeenCalledExactlyOnceWith({
    reply: false, resolution: true, reopening: true, version: 0,
  }));
  server.use(http.get(url, () => HttpResponse.json({ ...original, whatsappAvailable: false })));
  await act(async () => { await queryClient.refetchQueries({ queryKey: ["helpdesk"] }); });
  await waitFor(() => expect(reopening).not.toBeChecked());
  expect(await reply()).not.toBeChecked();
  const mutation = queryClient.getMutationCache().getAll().at(-1)!;
  release();
  if (failure === "404") {
    expect(await screen.findByText("No encontramos esta página")).toBeVisible();
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull();
  } else if (failure === "409") {
    await waitFor(() => expect(queryClient.isMutating()).toBe(0));
    expect(screen.getByRole("button", { name: "Ver lo nuevo" })).toBeVisible();
    expect(await reply()).not.toBeChecked();
    expect(await reply()).toBeDisabled();
    expect(reopening).not.toBeChecked();
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull();
  } else {
    await waitFor(() => expect(mutation.state.status).toBe("error"));
    await act(async () => { await expect(mutation.execute(mutation.state.variables)).rejects.toMatchObject({ name: "AbortError" }); });
    expect(save()).toBeEnabled();
    expect(await reply()).not.toBeChecked();
    expect(reopening).not.toBeChecked();
  }
  expect(writes).toHaveBeenCalledOnce();
});

it("caída del canal invalida el reintento de alta y conserva el motivo que se apagó", async () => {
  const writes = vi.fn();
  server.use(http.put(url, async ({ request }) => {
    writes(await request.json());
    return writes.mock.calls.length === 1 ? HttpResponse.error() :
      HttpResponse.json({ ...original, reply: false, whatsappAvailable: false, version: 1 });
  }));
  const { queryClient } = render();
  fireEvent.click(await reply());
  const reopening = screen.getByRole("switch", { name: "Reapertura" });
  fireEvent.click(reopening);
  fireEvent.click(save());
  const cache = queryClient.getMutationCache();
  await waitFor(() => expect(cache.getAll().at(-1)?.state.status).toBe("error"));
  const mutation = cache.getAll().at(-1)!;
  server.use(http.get(url, () => HttpResponse.json({ ...original, whatsappAvailable: false })));
  await act(async () => { await queryClient.refetchQueries({ queryKey: ["helpdesk"] }); });
  await screen.findByText(/WhatsApp no está disponible/);
  await act(async () => { await mutation.execute(mutation.state.variables).catch(() => undefined); });
  expect(writes).toHaveBeenCalledOnce();
  expect(reopening).not.toBeChecked();
  expect(reopening).toBeDisabled();
  expect(await reply()).not.toBeChecked();
  expect(save()).toBeEnabled();
  fireEvent.click(save());
  await waitFor(() => expect(writes).toHaveBeenLastCalledWith({ reply: false, resolution: true, reopening: false, version: 0 }));
});

it("preferencias protegidas con controles accesibles", async () => {
  const { container } = render();
  await reply();
  expect(await axe(container)).toHaveNoViolations();
});

it.each([403, 404])("preferencias protegidas al perder el acceso en la relectura (%s)", async status => {
  const { queryClient } = render();
  fireEvent.click(await reply());
  server.use(http.get(url, () => HttpResponse.json({ code: "Helpdesk.Access.Unavailable" }, { status })));
  await act(async () => { await queryClient.refetchQueries({ queryKey: ["helpdesk"] }); });
  await waitFor(() => expect(screen.queryAllByRole("switch")).toHaveLength(0));
  expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull();
});

it.each(["editar", "revocar", "salir", "conservar"])("preferencias protegidas en el reintento de red tras %s", async scenario => {
  const writes = vi.fn();
  server.use(http.put(url, async ({ request }) => {
    writes(await request.json());
    return writes.mock.calls.length === 1 ? HttpResponse.error() : HttpResponse.json({ ...original, reply: false, version: 1 });
  }));
  const { queryClient, unmount } = render();
  fireEvent.click(await reply());
  fireEvent.click(save());
  const cache = queryClient.getMutationCache();
  await waitFor(() => expect(cache.getAll().at(-1)?.state.status).toBe("error"));
  // El aviso común conserva esta operación aun después de que la pantalla se cierre.
  const mutation = cache.getAll().at(-1)!;
  await waitFor(() => expect(save()).toBeEnabled());
  if (scenario === "editar") fireEvent.click(screen.getByRole("switch", { name: "Reapertura" }));
  if (scenario === "revocar") act(() => {
    queryClient.setQueryData(currentUserQueryKey, { ...me, effectivePermissions: { ...me.effectivePermissions, organization: [] } });
  });
  if (scenario === "salir") unmount();

  await act(async () => { await mutation.execute(mutation.state.variables).catch(() => undefined); });
  const sent = { reply: false, resolution: true, reopening: false, version: 0 };
  if (scenario === "conservar") {
    expect(writes.mock.calls).toEqual([[sent], [sent]]);
    expect(save()).toBeDisabled();
    expect(await reply()).not.toBeChecked();
  } else {
    expect(writes).toHaveBeenCalledExactlyOnceWith(sent);
    if (scenario === "editar") expect(screen.getByRole("switch", { name: "Reapertura" })).toBeChecked();
  }
});

it.each(["phoneVerified", "whatsappAvailable"])("con %s en falso permite apagar pero no encender un motivo nuevo", async key => {
  server.use(http.get(url, () => HttpResponse.json({ ...original, [key]: false })));
  render();
  const toggle = await reply();
  expect(screen.getByText(key === "phoneVerified" ? "Falta verificar el número." : /WhatsApp no está disponible/)).toBeVisible();
  expect(screen.getByRole("switch", { name: "Reapertura" })).toBeDisabled();
  fireEvent.click(toggle);
  expect(save()).toBeEnabled();
});

it("otra sesión cambia la versión y solo Ver lo nuevo permite retomar el guardado", async () => {
  const writes = vi.fn();
  server.use(http.put(url, async ({ request }) => {
    writes(await request.json());
    return HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 });
  }));
  const { queryClient } = render();
  fireEvent.click(await reply());
  server.use(http.get(url, () => HttpResponse.json({ ...original, version: 7, resolution: false })));
  await act(async () => { await queryClient.refetchQueries({ queryKey: ["helpdesk"] }); });
  expect(await reply()).not.toBeChecked();
  fireEvent.click(save());
  const reload = await screen.findByRole("button", { name: "Ver lo nuevo" });
  expect(writes).toHaveBeenCalledExactlyOnceWith({ reply: false, resolution: true, reopening: false, version: 0 });
  expect(await reply()).toBeDisabled();
  fireEvent.click(reload);
  const discard = within(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" }));
  fireEvent.click(discard.getByRole("button", { name: "Salir sin guardar" }));
  await waitFor(() => expect(screen.getByRole("switch", { name: "Resolución" })).not.toBeChecked());
  expect(await reply()).toBeChecked();
  expect(save()).toBeDisabled();
});

it("descarta el borrador al cambiar de organización y relee con su propio acceso", async () => {
  const { queryClient } = render();
  fireEvent.click(await reply());
  server.use(http.get(url, () => HttpResponse.json({ ...original, version: 4, reopening: true })));
  act(() => { queryClient.setQueryData(currentUserQueryKey, { ...me, activeTenantId: "otra" }); });
  await waitFor(() => expect(screen.getByRole("switch", { name: "Reapertura" })).toBeChecked());
  expect(await reply()).toBeChecked();
  expect(save()).toBeDisabled();
});

it("sin plantilla fuera de ventana mantiene los tres motivos y avisa que queda la campana", async () => {
  const restore = atWidth(390);
  try {
    server.use(http.get(url, () => HttpResponse.json({ ...original, windowOpen: false, templateAvailable: false })));
    render();
    expect(await reply()).toBeEnabled();
    expect(screen.getByText(/Falta una plantilla aprobada/)).toHaveTextContent(/campana/);
  } finally { restore(); }
});

it("desde la campana de una organización permite abrir Preferencias aunque no haya novedades", async () => {
  const { router } = renderRouteWithProviders("/", { as: "business-admin", me });
  fireEvent.click(await screen.findByRole("button", { name: /^Avisos/ }));
  fireEvent.click(await screen.findByRole("link", { name: "Preferencias de avisos" }));
  expect(await reply()).toBeVisible();
  expect(router.state.location.pathname).toBe(path);
});

it("un lector general sin permiso de pedir ayuda no consulta preferencias", async () => {
  const read = vi.fn();
  server.use(http.get(url, () => { read(); return HttpResponse.json(original); }));
  renderRouteWithProviders(path, { as: "business-admin", me: { ...me,
    effectivePermissions: { ...me.effectivePermissions, organization: ["helpdesk.readall"] } } });
  await screen.findByText(/No tenés permiso|Sin permiso|Acceso denegado/);
  expect(read).not.toHaveBeenCalled();
});

// El enlace al contestar el aviso solo identifica el pedido. La participación se relee en cada vista.
it.each([true, false])("un compartido resuelto desde el enlace del aviso conserva solo el silencio propio (participa: %s)", async participates => {
  const id = "00000000-0000-4000-8000-000000000279";
  const root = "/api/organization/helpdesk";
  const detail = root + "/requests/" + id;
  const date = "2026-12-21T13:00:00Z";
  const row = { id, title: "Informe compartido", type: "Problem", status: "Resolved", isPrivate: false,
    number: "SOP-279", createdAtUtc: date, statusChangedAtUtc: date, unseen: false };
  const account = participates ? me : { ...me,
    effectivePermissions: { ...me.effectivePermissions, organization: ["helpdesk.request", "helpdesk.readall"] } };
  const saveMute = vi.fn();
  const lookup = vi.fn();
  server.use(
    http.get(root + "/own-requests", () => HttpResponse.json({ items: [], totalCount: 0, totalCapped: false, hasMore: false, unseen: 0 })),
    http.get(detail, () => HttpResponse.json({ request: row, description: "Se recuperó el informe.", version: 8, origin: "Web", captures: [],
      can: { viewCaptures: true, join: false, reply: participates, confirm: false, delete: false, refresh: false } })),
    http.get(detail + "/messages", () => HttpResponse.json({ items: [], hasMore: false })),
    http.get(url, ({ request }) => {
      const requestId = new URL(request.url).searchParams.get("requestId");
      if (requestId === null) return HttpResponse.json(original);
      lookup(requestId);
      if (requestId !== id || !participates) return new HttpResponse(null, { status: 404 });
      return HttpResponse.json({ ...original, muteVersion: saveMute.mock.calls.length ? 4 : 3,
        mutedUntilUtc: saveMute.mock.calls.length ? null : "2099-09-28T17:35:00Z" });
    }),
    http.put(detail + "/mute", async ({ request }) => {
      saveMute(await request.json());
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { queryClient } = renderRouteWithProviders("/org/soporte/" + id, { as: "business-admin", me: account });
  await screen.findByText("Se recuperó el informe.");
  await waitFor(() => expect(lookup).toHaveBeenCalledWith(id));
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  if (!participates) {
    expect(screen.queryByRole("button", { name: "Avisos del pedido" })).toBeNull();
    expect(screen.queryByRole("button", { name: "WhatsApp silenciado" })).toBeNull();
    expect(saveMute).not.toHaveBeenCalled();
    return;
  }
  fireEvent.click(await screen.findByRole("button", { name: "WhatsApp silenciado" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Avisos del pedido" }));
  fireEvent.click(dialog.getByRole("button", { name: "Restablecer" }));
  expect(await screen.findByRole("button", { name: "Avisos del pedido" })).toBeVisible();
  expect(saveMute).toHaveBeenCalledExactlyOnceWith({ version: 3, untilUtc: null });
  expect(screen.queryByRole("button", { name: "Se arregló" })).toBeNull();
});
