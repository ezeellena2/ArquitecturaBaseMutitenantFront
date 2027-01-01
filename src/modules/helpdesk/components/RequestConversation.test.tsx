/** Dos ventanas independientes y un servidor simulado con lectura monótona por participante. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { invalidateLiveNotices } from "@/shared/api/liveNotices";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { businessUser } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { atWidth } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import type { ConversationDetail, ConversationMessage } from "../api/conversation";

const id = "00000000-0000-4000-8000-000000000084";
const root = "/api/organization/helpdesk";
const path = root + "/requests/" + id;
const createdAtUtc = "2026-12-21T13:00:00Z";
const me = { ...businessUser, features: ["helpdesk"], permissions: ["helpdesk.request"],
  effectivePermissions: { ...businessUser.effectivePermissions, organization: ["helpdesk.request"] } };
const requestRow = {
  id, type: "Problem", title: "Pedido privado", isPrivate: true, createdAtUtc,
  status: "Received", statusChangedAtUtc: createdAtUtc, unseen: true,
} as const;
const detail: ConversationDetail = {
  request: requestRow,
  origin: "Web", description: "Detalle reservado", captures: [{ fileId: id, position: 0, isVideo: false }], version: 2,
  can: { viewCaptures: true, reply: true, refresh: true },
};
const message: ConversationMessage = { id, text: "¿Podés probar otra vez?", fromSupport: true,
  createdAtUtc, authorName: "Soporte", deliveryState: "Delivered" };
const page = { items: [message], hasMore: false, seenRevision: 1, receipt: "primero" };
const open = () => renderRouteWithProviders("/org/soporte/" + id, { as: "business-admin", me });
const seen = vi.fn();
const editor = () => screen.findByRole("textbox", { name: /Respuesta/ });

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  seen.mockClear();
  server.use(
    http.get(root + "/own-requests", () => HttpResponse.json({
      items: [{ ...detail.request, unseen: true }], hasMore: false, totalCount: 1, totalCapped: false, unseen: 1,
    })),
    http.get(path, () => HttpResponse.json(detail)),
    http.get(path + "/messages", () => HttpResponse.json(page)),
    http.put(path + "/seen", async ({ request }) => {
      seen(await request.json(), !!screen.queryByText(message.text));
      return new HttpResponse(null, { status: 204 });
    }),
  );
});
afterEach(() => { vi.restoreAllMocks(); });

it.each([390, 1440])("distingue el corte de novedades de Míos del total filtrado en %i px", async width => {
  const restore = atWidth(width);
  try {
    let unseen = 1000;
    server.use(http.get(root + "/own-requests", () => HttpResponse.json({
      items: [{ ...detail.request, unseen: true }], hasMore: false, totalCount: 1, totalCapped: false, unseen,
    })));
    const { queryClient } = renderRouteWithProviders("/org/soporte?status=Open", { as: "business-admin", me });
    await screen.findByText(/Con novedades \(1\.000\) en Míos/);
    unseen++;
    await act(async () => { await queryClient.invalidateQueries({ type: "active" }); });
    await screen.findByText(/Con novedades \(más de 1\.000\) en Míos/);
    expect(screen.queryByText(/1\.001/)).toBeNull();
    expect(seen).not.toHaveBeenCalled();
  } finally { restore(); }
});

it.each([390, 1440])("refresca la campana con la señal común y solo acusa al mostrar la conversación en %i px", async width => {
  const restore = atWidth(width);
  const notice = { id: "helpdeskUpdates:" + id.replaceAll("-", "") + ":00000000000040008000000000000002:3",
    kind: "helpdeskUpdates", params: {},
    occurredAtUtc: createdAtUtc, link: "/org/soporte/" + id, read: false };
  let visible = false;
  const read = vi.fn();
  server.use(
    http.get("/api/notifications", () => HttpResponse.json({ items: visible ? [notice] : [], unread: visible ? 1 : 0 })),
    http.post("/api/notifications/:id/read", () => { read(); return new HttpResponse(null, { status: 204 }); }),
  );
  try {
    const phone = width === 390;
    const { queryClient } = renderRouteWithProviders(phone ? "/avisos" : "/org/soporte", { as: "business-admin", me });
    if (phone) await screen.findByRole("heading", { name: "Avisos" });
    else await screen.findByRole("button", { name: "Avisos" });
    visible = true;
    await act(async () => {
      await invalidateLiveNotices(queryClient, { access: "business", tenantId: me.activeTenantId ?? null, userId: me.id }, "helpdesk");
    });
    if (!phone) await userEvent.setup().click(await screen.findByRole("button", { name: "Avisos: 1" }));
    const link = await screen.findByText("Hay novedades en un pedido de soporte.");
    expect(link.closest("a")).not.toHaveTextContent(detail.request.title);
    expect(read).not.toHaveBeenCalled();
    expect(seen).not.toHaveBeenCalled();
    await userEvent.setup().click(link);
    await screen.findByText(message.text);
    await waitFor(() => expect(seen).toHaveBeenCalledWith({ seenRevision: 1, receipt: "primero" }, true));
    expect(read).toHaveBeenCalledTimes(1);
  } finally { restore(); }
});

it("espera a mostrar el hilo, no avanza al fallar otra página y retoma su cursor", async () => {
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  let next = 0;
  server.use(http.get(path + "/messages", ({ request }) => {
    if (new URL(request.url).searchParams.get("after") !== "cursor") {
      return HttpResponse.json({ ...page, hasMore: true, nextCursor: "cursor" });
    }
    if (!next++) return new HttpResponse(null, { status: 503 });
    return HttpResponse.json({ items: [{ ...message, id: "dos", text: "Otro mensaje" }],
      hasMore: false, seenRevision: 2, receipt: "segundo" });
  }));
  const user = userEvent.setup();
  open();
  await screen.findByText(message.text);
  expect(seen).not.toHaveBeenCalled();
  visibility.mockReturnValue("visible");
  fireEvent(document, new Event("visibilitychange"));
  await waitFor(() => expect(seen).toHaveBeenCalledWith({ seenRevision: 1, receipt: "primero" }, true));
  await user.click(screen.getByRole("button", { name: /Cargar más/ }));
  await screen.findByText(/Faltan mensajes por cargar/);
  expect(screen.getByText(message.text)).toBeInTheDocument();
  expect(seen).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: /Reintentar/ }));
  await screen.findByText("Otro mensaje");
  await waitFor(() => expect(seen).toHaveBeenLastCalledWith({ seenRevision: 2, receipt: "segundo" }, true));
  expect(next).toBe(2);
});

it("no marca un pedido ajeno sin comprobante ni ofrece acciones sin permiso", async () => {
  server.use(http.get(path + "/messages", () => HttpResponse.json({ ...page, seenRevision: null, receipt: null })),
    http.get(path, () => HttpResponse.json({ ...detail, can: { viewCaptures: false } })));
  open();
  await screen.findByText(message.text);
  expect(screen.queryByRole("textbox", { name: /Respuesta/ })).toBeNull();
  expect(seen).not.toHaveBeenCalled();
});

it("relee tras 409 sin insistir con el comprobante rechazado y permite recuperarse", async () => {
  let reads = 0;
  server.use(http.get(path + "/messages", () => {
    reads++;
    const revision = Math.max(1, reads - 1);
    return HttpResponse.json({ ...page, seenRevision: revision, receipt: "r" + revision });
  }), http.put(path + "/seen", async ({ request }) => {
    const body = await request.json();
    seen(body);
    return new HttpResponse(null, { status: [1, 3].includes(seen.mock.calls.length) ? 409 : 204 });
  }));
  const { queryClient } = open();
  const retry = await screen.findByRole("button", { name: "Reintentar" });
  expect(screen.getByText(/No pudimos marcar las novedades/)).toBeVisible();
  expect(reads).toBe(2);
  expect(seen).toHaveBeenCalledTimes(1);
  await userEvent.setup().click(retry);
  await waitFor(() => expect(screen.queryByText(/No pudimos marcar las novedades/)).toBeNull());
  await waitFor(() => expect(seen).toHaveBeenCalledTimes(2));
  await act(async () => {
    await invalidateLiveNotices(queryClient, { access: "business", tenantId: me.activeTenantId ?? null, userId: me.id }, "helpdesk");
  });
  await waitFor(() => expect(seen).toHaveBeenCalledTimes(4));
  expect(seen.mock.calls).toEqual([1, 2, 3, 4].map(seenRevision => [{ seenRevision, receipt: "r" + seenRevision }]));
  expect(reads).toBe(5);
});

it("conserva el borrador cuando una señal solo retira Actualizar", async () => {
  const { queryClient } = open();
  await userEvent.setup().type(await editor(), "Sigue igual");
  expect(screen.getByRole("button", { name: "Actualizar" })).toBeVisible();
  server.use(http.get(path, () => HttpResponse.json({ ...detail, can: { ...detail.can, refresh: false } })));
  await act(async () => {
    await invalidateLiveNotices(queryClient, { access: "business", tenantId: me.activeTenantId ?? null, userId: me.id }, "helpdesk");
  });
  await waitFor(() => expect(screen.queryByRole("button", { name: "Actualizar" })).toBeNull());
  expect(await editor()).toHaveValue("Sigue igual");
});

it("al perder solo el permiso de borrado descarta el diálogo y reconsulta las capacidades", async () => {
  const account = (...organization: string[]) => ({ ...me, permissions: organization,
    effectivePermissions: { ...me.effectivePermissions, organization } });
  let allowed = true;
  const remove = vi.fn();
  server.use(
    http.get(root + "/requests", () => HttpResponse.json({
      items: [detail.request], hasMore: false, totalCount: 1, totalCapped: false,
    })),
    http.get(path, () => HttpResponse.json({ ...detail,
      request: { ...detail.request, status: "Resolved" }, description: allowed ? "Antes" : "Después",
      can: { viewCaptures: true, delete: allowed },
    })),
    http.get(path + "/messages", () => HttpResponse.json({ ...page, seenRevision: null, receipt: null })),
    http.delete(path, () => { remove(); return new HttpResponse(null, { status: 204 }); }),
  );
  const { queryClient } = renderRouteWithProviders("/org/soporte/" + id, {
    as: "business-admin", me: account("helpdesk.readall", "helpdesk.delete"),
  });
  await userEvent.setup().click(await screen.findByRole("button", { name: "Borrar pedido" }));
  const dialog = await screen.findByRole("dialog", { name: "¿Borrar este pedido?" });
  const confirm = within(dialog).getByRole("button", { name: "Borrar pedido" });
  allowed = false;
  act(() => {
    queryClient.setQueryData(currentUserQueryKey, account("helpdesk.readall"));
    confirm.click();
  });
  await screen.findByText("Después");
  await screen.findByText(message.text);
  expect(screen.queryByRole("dialog", { name: "¿Borrar este pedido?" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Borrar pedido" })).toBeNull();
  expect(remove).not.toHaveBeenCalled();
});

it("al llegar al revés los acuses de dos pestañas cada una manda solo la revisión que mostró", async () => {
  let revision = 0;
  let stored = 0;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const applied: number[] = [];
  server.use(http.get(path + "/messages", () => HttpResponse.json({ ...page, seenRevision: ++revision,
    receipt: "r" + revision, items: [{ ...message, text: "Versión " + revision }] })),
  http.put(path + "/seen", async ({ request }) => {
    const body = await request.json();
    seen(body);
    if (seen.mock.calls.length === 1) await pending;
    if (body && typeof body === "object" && "seenRevision" in body && typeof body.seenRevision === "number") {
      applied.push(body.seenRevision);
      stored = Math.max(stored, body.seenRevision);
    }
    return new HttpResponse(null, { status: 204 });
  }));
  const first = open();
  await within(first.container.ownerDocument.body).findByText("Versión 1");
  await waitFor(() => expect(seen).toHaveBeenCalledTimes(1));
  try {
    open();
    await screen.findByText("Versión 2");
    await waitFor(() => expect(stored).toBe(2));
    expect(seen.mock.calls).toEqual([[{ seenRevision: 1, receipt: "r1" }], [{ seenRevision: 2, receipt: "r2" }]]);
  } finally { release(); }
  await waitFor(() => expect(applied).toEqual([2, 1]));
  await waitFor(() => expect(first.queryClient.isFetching()).toBe(0));
  expect(stored).toBe(2);
});

it.each([403, 404])("retira detalle y borrador ante un %i del acuse", async status => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  server.use(http.put(path + "/seen", async () => { await pending; return new HttpResponse(null, { status }); }));
  open();
  await userEvent.setup().type(await editor(), "texto privado");
  release();
  await waitFor(() => expect(screen.queryByText(detail.description)).toBeNull());
  expect(screen.queryByDisplayValue("texto privado")).toBeNull();
  expect(screen.queryByText(message.text)).toBeNull();
});

it.each([{ id: "otra" }, { activeTenantId: "otra" }])("descarta el borrador al cambiar el acceso %o", async change => {
  const { queryClient } = open();
  await userEvent.setup().type(await editor(), "borrador");
  act(() => { queryClient.setQueryData(currentUserQueryKey, { ...me, ...change }); });
  await waitFor(() => expect(screen.queryByDisplayValue("borrador")).toBeNull());
});

it("en teléfono conserva texto y clave al reintentar una respuesta y evita el doble envío", async () => {
  const restore = atWidth(390);
  const keys: (string | null)[] = [];
  server.use(http.post(path + "/replies", async ({ request }) => {
    keys.push(request.headers.get("Idempotency-Key"));
    expect(await request.json()).toEqual({ text: "Sigue igual" });
    return keys.length === 1 ? HttpResponse.error() : HttpResponse.json(message, { status: 202 });
  }));
  try {
    const user = userEvent.setup();
    open();
    const input = await editor();
    await user.type(input, "Sigue igual");
    const send = screen.getByRole("button", { name: "Enviar" });
    fireEvent.click(send);
    fireEvent.click(send);
    await screen.findByRole("alert");
    expect(input).toHaveValue("Sigue igual");
    expect(keys).toHaveLength(1);
    await user.click(send);
    await waitFor(() => expect(input).toHaveValue(""));
    expect(keys[0]).toBeTruthy();
    expect(keys).toEqual([keys[0], keys[0]]);
  } finally { restore(); }
});

it("actualiza una entrega incierta sin reenviar y distingue las novedades en Míos", async () => {
  const update = vi.fn();
  server.use(http.get(path + "/messages", () => HttpResponse.json({ ...page,
    items: [{ ...message, fromSupport: false, deliveryState: "Uncertain" }] })),
  http.post(path + "/refresh", () => { update(); return new HttpResponse(null, { status: 202 }); }));
  open();
  await screen.findByText(message.text);
  expect(screen.getByText("Con novedades")).toBeInTheDocument();
  expect(screen.queryByRole("textbox", { name: /Respuesta/ })).toBeNull();
  await userEvent.setup().click(screen.getByRole("button", { name: "Actualizar" }));
  await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
});
