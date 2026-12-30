// V3F-Resolucion y V3F-Borrar. La decisión corresponde al pedido y al episodio que la persona vio.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { expect, it, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { businessUser } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { ConversationDetail } from "../api/conversation";
import { RequestResolution } from "./RequestResolution";

const id = "00000000-0000-4000-8000-000000000279";
const url = "/api/organization/helpdesk/requests/" + id;
const resolution = "00000000-0000-4000-8000-000000000001";
const requestRow = {
  id, title: "No abre el PDF", number: "SOP-279", status: "Resolved", isPrivate: true, type: "Problem", unseen: false,
  createdAtUtc: "2026-12-14T13:30:00Z", statusChangedAtUtc: "2026-12-16T13:30:00Z",
} as const;
const detail: ConversationDetail = {
  request: requestRow,
  origin: "Web", description: "Queda en blanco.", captures: [], version: 6, resolution,
  confirmUntilUtc: "2099-12-22T01:00:00Z", can: { viewCaptures: false, confirm: true, delete: false },
};
const closed: ConversationDetail = { ...detail, can: { viewCaptures: false, confirm: false, delete: true } };
const permissions = ["helpdesk.request", "helpdesk.readall", "helpdesk.delete"];
const me = { ...businessUser, features: ["helpdesk"], permissions,
  effectivePermissions: { ...businessUser.effectivePermissions, organization: permissions } };

function show(initial = detail) {
  const actions = { onClose: vi.fn(), onLost: vi.fn(), onRefresh: vi.fn(async () => {}) };
  const view = (next: ConversationDetail) => <RequestResolution detail={next} {...actions} />;
  const { queryClient, rerender } = renderWithProviders(view(initial), { as: "business-admin", me });
  return { ...actions, queryClient, user: userEvent.setup(), update: (next: ConversationDetail) => rerender(view(next)) };
}

const button = (name: string) => screen.findByRole("button", { name });
const reason = () => screen.findByRole("textbox", { name: /Qué sigue pasando/ });

it("muestra el plazo local y envía una sola decisión con su episodio y su clave aunque haya doble toque", async () => {
  const bodies: unknown[] = [];
  server.use(http.post(url + "/confirmation", async ({ request }) => {
    bodies.push({ body: await request.json(), key: request.headers.get("Idempotency-Key") });
    return new HttpResponse(null, { status: 202 });
  }));
  const { onRefresh } = show();
  expect(await screen.findByText(/Hasta el 21\/12\/2099/)).toBeVisible();
  const fixed = await button("Se arregló");
  act(() => { fixed.click(); fixed.click(); });
  await waitFor(() => expect(onRefresh).toHaveBeenCalledOnce());
  expect(bodies).toEqual([{ body: { fixed: true, resolution }, key: expect.stringMatching(/\S+/) }]);
});

it("exige explicar la reapertura y descarta el texto al cancelar", async () => {
  const received = vi.fn();
  server.use(http.post(url + "/confirmation", async ({ request }) => {
    received(await request.json());
    return new HttpResponse(null, { status: 202 });
  }));
  const { user, onRefresh, queryClient } = show();
  await user.click(await button("Sigue pasando"));
  const field = await reason();
  expect(field).toHaveAttribute("maxlength", "3985");
  fireEvent.change(field, { target: { value: "   " } });
  expect(await button("Reabrir")).toBeDisabled();
  fireEvent.change(field, { target: { value: "Borrador" } });
  await user.click(await button("Cancelar"));
  await user.click(await button("Sigue pasando"));
  expect(await reason()).toHaveValue("");
  fireEvent.change(await reason(), { target: { value: "Sigue en blanco." } });
  await user.click(await button("Reabrir"));
  await waitFor(() => expect(onRefresh).toHaveBeenCalledOnce());
  expect(received).toHaveBeenCalledWith({ fixed: false, resolution, text: "Sigue en blanco." });
  await waitFor(() => expect(queryClient.getMutationCache().getAll()).toHaveLength(0));
});

it("no traslada el borrador a una nueva resolución, a otra versión ni a otra organización", async () => {
  const { user, update, queryClient } = show();
  const next = { ...detail, resolution: "00000000-0000-4000-8000-000000000002" };
  for (const changed of [next, { ...next, version: 7 }]) {
    await user.click(await button("Sigue pasando"));
    fireEvent.change(await reason(), { target: { value: "Texto anterior" } });
    update(changed);
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  }
  await user.click(await button("Sigue pasando"));
  expect(await reason()).toHaveValue("");
  fireEvent.change(await reason(), { target: { value: "Privado" } });
  act(() => { queryClient.setQueryData(currentUserQueryKey, { ...me, activeTenantId: "otra" }); });
  await waitFor(() => expect(screen.queryByDisplayValue("Privado")).not.toBeInTheDocument());
});

it("aborta una confirmación en vuelo al cambiar de episodio y descarta la respuesta tardía", async () => {
  let received: AbortSignal | undefined;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  server.use(http.post(url + "/confirmation", async ({ request }) => {
    received = request.signal;
    await pending;
    return new HttpResponse(null, { status: 202 });
  }));
  const { user, onRefresh, update, onLost } = show();
  await user.click(await button("Se arregló"));
  await waitFor(() => expect(received?.aborted).toBe(false));
  update({ ...detail, resolution: "00000000-0000-4000-8000-000000000004", version: 7 });
  await act(async () => { release(); });
  expect(received?.aborted).toBe(true);
  expect(await button("Se arregló")).toBeEnabled();
  expect(onRefresh).not.toHaveBeenCalled();
  expect(onLost).not.toHaveBeenCalled();
});

it("al recibir un 409 de un episodio anterior relee sin aplicar la decisión al nuevo", async () => {
  const send = vi.fn(() => HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 }));
  server.use(http.post(url + "/confirmation", send));
  const { user, onRefresh, update } = show();
  await user.click(await button("Se arregló"));
  await waitFor(() => expect(onRefresh).toHaveBeenCalledOnce());
  update({ ...detail, resolution: "00000000-0000-4000-8000-000000000003", version: 7 });
  expect(await button("Se arregló")).toBeEnabled();
  expect(send).toHaveBeenCalledOnce();
});

it("un límite temporal conserva el texto, muestra la espera y no reintenta solo", async () => {
  const send = vi.fn(() => HttpResponse.json({ code: "Security.RateLimit.Exceeded", retryAfter: 60 }, { status: 429 }));
  server.use(http.post(url + "/confirmation", send));
  const { user } = show();
  await user.click(await button("Sigue pasando"));
  fireEvent.change(await reason(), { target: { value: "Aún falla" } });
  await user.click(await button("Reabrir"));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/\d:\d\d/));
  expect(await button("Reabrir")).toBeDisabled();
  expect(await reason()).toHaveValue("Aún falla");
  expect(send).toHaveBeenCalledOnce();
});

it("no permite confirmar vencido, sin episodio o como seguidor, ni borrar sin versión", async () => {
  const { update } = show({ ...detail, confirmUntilUtc: "2020-01-01T00:00:00Z" });
  expect(await screen.findByText(/Venció el plazo/)).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  update({ ...detail, resolution: null });
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  update({ ...detail, can: { viewCaptures: false } });
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  update({ ...closed, version: undefined });
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("confirma alcance, organización, referencia y título para borrar solo la versión actual", async () => {
  const versions: (string | null)[] = [];
  server.use(http.delete(url, ({ request }) => {
    versions.push(new URL(request.url).searchParams.get("version"));
    return new HttpResponse(null, { status: 204 });
  }));
  const { user, update, onClose } = show(closed);
  await user.click(await button("Borrar pedido"));
  const dialog = within(await screen.findByRole("dialog", { name: "¿Borrar este pedido?" }));
  expect(dialog.getByText(/Empresa A.*Jira se conserva/)).toBeVisible();
  expect(dialog.getByText("SOP-279")).toBeVisible();
  expect(dialog.getByText("No abre el PDF")).toBeVisible();
  update({ ...closed, version: 8 });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await user.click(await button("Borrar pedido"));
  const remove = within(await screen.findByRole("dialog")).getByRole("button", { name: "Borrar pedido" });
  act(() => { remove.click(); remove.click(); });
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(versions).toEqual(["8"]);
});

it("retira el pedido al perder acceso durante el borrado, sin dejar el título ni informar éxito", async () => {
  server.use(http.delete(url, () => HttpResponse.json({ code: "Helpdesk.Request.NotFound" }, { status: 404 })));
  const { user, onLost, onClose } = show(closed);
  await user.click(await button("Borrar pedido"));
  await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Borrar pedido" }));
  await waitFor(() => expect(onLost).toHaveBeenCalledOnce());
  expect(screen.queryByText("No abre el PDF")).not.toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
});
