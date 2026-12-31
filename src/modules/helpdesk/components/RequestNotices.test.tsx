/** V3F-Detalle y Preferencias. Solo el participante modifica el silencio del pedido actual. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { businessUser } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { RequestNotices } from "./RequestNotices";

const id = "00000000-0000-4000-8000-000000000279";
const number = "SOP-279";
const root = "/api/organization/helpdesk";
const read = root + "/notice-preferences";
const write = root + "/requests/" + id + "/mute";
const me = { ...businessUser, features: ["helpdesk"],
  effectivePermissions: { ...businessUser.effectivePermissions, organization: ["helpdesk.request"] } };
const initial = { version: 15, reply: true, resolution: true, reopening: false, phoneVerified: true,
  whatsappAvailable: true, windowOpen: true, templateAvailable: true, muteVersion: 3, mutedUntilUtc: null };
const until = "2099-09-28T17:35:00Z";
const muted = { ...initial, muteVersion: 4, mutedUntilUtc: until };

function show(preferences = false) {
  return renderWithProviders(<RequestNotices id={id} number={number} status="InProgress" variant={preferences ? "preferences" : undefined} />,
    { as: "business-admin", me });
}

const button = (name: string) => screen.findByRole("button", { name });
async function open() {
  fireEvent.click(await button("Avisos del pedido"));
  return within(await screen.findByRole("dialog", { name: "Avisos del pedido" }));
}

it.each([
  { status: "Received", requestNumber: null },
  { status: "Deleted", requestNumber: number },
] as const)("V3F acceso sin número o al borrar el pedido ($status) no consulta el silencio", async ({ status, requestNumber }) => {
  const get = vi.fn(() => HttpResponse.json(initial));
  server.use(http.get(read, get));
  const { queryClient } = renderWithProviders(<RequestNotices id={id} number={requestNumber} status={status} />, { as: "business-admin", me });
  await waitFor(() => expect(queryClient.getQueryData(currentUserQueryKey)).toBeDefined());
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(get).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Avisos del pedido" })).toBeNull();
});

it("V3F acceso con teclado de texto, silencia solo este pedido en la zona de la cuenta, con la versión del silencio y sin duplicar", async () => {
  const save = vi.fn();
  server.use(http.get(read, ({ request }) =>
    new URL(request.url).searchParams.get("requestId") === id
      ? HttpResponse.json(save.mock.calls.length ? muted : initial) : new HttpResponse(null, { status: 404 })),
  http.put(write, async ({ request }) => {
    save(await request.json());
    return new HttpResponse(null, { status: 204 });
  }));
  show();
  const dialog = await open();
  expect(dialog.getByText(/Empresa A/)).toHaveTextContent(number);
  expect(dialog.getByText(/La bandeja sigue activa/)).toBeVisible();
  fireEvent.click(dialog.getByRole("checkbox", { name: "Silenciar WhatsApp" }));
  const input = dialog.getByRole("textbox", { name: /Silenciar hasta/ });
  await waitFor(() => expect(input).toBeEnabled());
  expect(input).toBeRequired();
  expect(input).toHaveAttribute("inputmode", "text");
  fireEvent.change(input, { target: { value: "28/09/2000, 14:35" } });
  const submit = dialog.getByRole("button", { name: "Guardar" });
  fireEvent.click(submit);
  expect(await dialog.findByText(/Elegí un momento posterior/)).toBeVisible();
  expect(save).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: "28/09/2099, 14:35" } });
  act(() => { submit.click(); submit.click(); });
  expect(await button("WhatsApp silenciado")).toBeVisible();
  expect(save).toHaveBeenCalledExactlyOnceWith({ version: 3, untilUtc: until });
});

it("la tarjeta de preferencias permite restablecer solo este pedido y vuelve a leer su estado", async () => {
  const save = vi.fn();
  server.use(http.get(read, () => HttpResponse.json(save.mock.calls.length ? initial : muted)),
    http.put(write, async ({ request }) => {
      save(await request.json());
      return new HttpResponse(null, { status: 204 });
    }));
  show(true);
  fireEvent.click(await button("Restablecer"));
  const dialog = within(await screen.findByRole("dialog", { name: "Avisos del pedido" }));
  expect(dialog.getByRole("checkbox", { name: "Silenciar WhatsApp" })).toBeChecked();
  expect(dialog.getByRole("textbox", { name: /Silenciar hasta/ })).toHaveValue("28/09/2099, 14:35");
  fireEvent.click(dialog.getByRole("button", { name: "Restablecer" }));
  expect(await button("Ajustar")).toBeVisible();
  expect(save).toHaveBeenCalledExactlyOnceWith({ version: 4, untilUtc: null });
});

it("ante 409 la otra sesión no impone un reenvío y se puede releer el silencio vigente", async () => {
  const put = vi.fn(() => HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 }));
  server.use(http.get(read, () => HttpResponse.json(put.mock.calls.length ? initial : muted)), http.put(write, put));
  show();
  fireEvent.click(await button("WhatsApp silenciado"));
  fireEvent.click(await button("Restablecer"));
  fireEvent.click(await button("Ver lo nuevo"));
  expect(await button("Avisos del pedido")).toBeVisible();
  expect(put).toHaveBeenCalledOnce();
});

it.each([403, 404])("al perder la participación al guardar (%s) retira el diálogo y su entrada", async status => {
  server.use(http.get(read, () => HttpResponse.json(muted)), http.put(write, () => new HttpResponse(null, { status })));
  show();
  fireEvent.click(await button("WhatsApp silenciado"));
  fireEvent.click(await button("Restablecer"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.queryByRole("button", { name: "WhatsApp silenciado" })).toBeNull();
});

it("una sesión que pierde el permiso no puede guardar desde el diálogo anterior", async () => {
  const put = vi.fn(() => new HttpResponse(null, { status: 204 }));
  server.use(http.get(read, () => HttpResponse.json(muted)), http.put(write, put));
  const { queryClient } = show();
  fireEvent.click(await button("WhatsApp silenciado"));
  const restore = await button("Restablecer");
  act(() => {
    queryClient.setQueryData(currentUserQueryKey, businessUser);
    restore.click();
  });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(put).not.toHaveBeenCalled();
});

it.each([
  { preferences: false, entry: "WhatsApp silenciado", next: "Avisos del pedido", interrupted: false },
  { preferences: true, entry: "Restablecer", next: "Ajustar", interrupted: true },
])("relectura tras 204 desde $entry impide reabrir con la versión anterior", async ({ preferences, entry, next, interrupted }) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const save = vi.fn();
  const refreshing = vi.fn();
  server.use(
    http.get(read, async () => {
      if (!save.mock.calls.length) return HttpResponse.json(muted);
      if (!refreshing.mock.calls.length) {
        refreshing();
        await pending;
        if (interrupted) return new HttpResponse(null, { status: 503 });
      }
      return HttpResponse.json({ ...initial, muteVersion: 5 });
    }),
    http.put(write, async ({ request }) => {
      save(await request.json());
      return new HttpResponse(null, { status: 204 });
    }),
  );
  show(preferences);
  fireEvent.click(await button(entry));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.click(dialog.getByRole("button", { name: "Restablecer" }));
  try {
    await waitFor(() => expect(refreshing).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const stale = await button(entry);
    act(() => { stale.click(); stale.click(); });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(stale).toBeDisabled();
  } finally { release(); }
  if (interrupted) {
    const retry = await button("Reintentar");
    expect(screen.queryByRole("button", { name: entry })).toBeNull();
    fireEvent.click(retry);
  }
  fireEvent.click(await button(next));
  const current = within(await screen.findByRole("dialog"));
  expect(current.getByRole("checkbox", { name: "Silenciar WhatsApp" })).not.toBeChecked();
  expect(save).toHaveBeenCalledExactlyOnceWith({ untilUtc: null, version: 4 });
  fireEvent.click(current.getByRole("checkbox", { name: "Silenciar WhatsApp" }));
  const input = current.getByRole("textbox", { name: /Silenciar hasta/ });
  await waitFor(() => expect(input).toBeEnabled());
  fireEvent.change(input, { target: { value: "28/09/2099, 14:35" } });
  fireEvent.click(current.getByRole("button", { name: "Guardar" }));
  await waitFor(() => expect(save).toHaveBeenNthCalledWith(2, { version: 5, untilUtc: until }));
});
