/** S2b. La campana y el enlace devuelto al contestar abren la misma ficha con los derechos actuales. */
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";
import { invalidateLiveNotices } from "@/shared/api/liveNotices";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { businessUser } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

const id = "00000000-0000-4000-8000-000000000279";
const link = "/org/soporte/" + id;
const root = "/api/organization/helpdesk";
const path = root + "/requests/" + id;
const createdAtUtc = "2026-12-21T13:00:00Z";
const row = { id, type: "Problem", status: "Resolved", isPrivate: false, title: "Exportación compartida",
  number: "SOP-279", createdAtUtc, statusChangedAtUtc: createdAtUtc, unseen: true };
const text = "Ya se puede exportar.";
const permissions = ["helpdesk.request"];

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

it.each([
  { who: "autor", author: true, account: businessUser.id, receipt: "lectura-autor" },
  { who: "adherido", author: false, account: "00000000-0000-4000-8000-000000000282", receipt: "lectura-adherido" },
])("el $who sin lectura total abre el compartido resuelto y solo acusa su lectura", async ({ author, account, receipt }) => {
  const me = { ...businessUser, id: account, features: ["helpdesk"], permissions,
    effectivePermissions: { ...businessUser.effectivePermissions, organization: permissions } };
  const notice = { id: "helpdeskUpdates:" + id.replaceAll("-", "") + ":00000000000040008000000000000002:3",
    kind: "helpdeskUpdates", params: {}, occurredAtUtc: createdAtUtc, link, read: false };
  const seen = vi.fn();
  const all = vi.fn(() => new HttpResponse(null, { status: 403 }));
  let allowed = true;
  const messages = () => HttpResponse.json({
    items: [{ id, text, fromSupport: true, createdAtUtc, deliveryState: "Delivered" }],
    hasMore: false, seenRevision: 3, receipt,
  });
  server.use(
    http.get("/api/notifications", () => HttpResponse.json({ items: allowed ? [notice] : [], unread: allowed ? 1 : 0 })),
    http.post("/api/notifications/:id/read", () => new HttpResponse(null, { status: 204 })),
    http.get(root + "/requests", all),
    http.get(root + "/notice-preferences", ({ request }) => {
      if (!allowed || new URL(request.url).searchParams.get("requestId") !== id)
        return new HttpResponse(null, { status: 404 });
      return HttpResponse.json({
        reply: true, resolution: true, reopening: false, version: 0, phoneVerified: true,
        whatsappAvailable: true, templateAvailable: true, windowOpen: true, muteVersion: 3, mutedUntilUtc: null,
      });
    }),
    http.get(root + "/own-requests", () => HttpResponse.json({
      items: [], hasMore: false, totalCount: 0, totalCapped: false, unseen: 0,
    })),
    http.get(path, () => allowed ? HttpResponse.json({
      request: row, origin: "Web", description: "No puedo exportar.", captures: [], version: 8,
      can: { viewCaptures: true, join: false, confirm: author, reply: true, delete: false, refresh: false },
      resolution: author ? id : null, confirmUntilUtc: author ? "2099-12-22T01:00:00Z" : null,
    }) : HttpResponse.json({ code: "Helpdesk.Request.NotFound", detail: "No encontramos el pedido." }, { status: 404 })),
    http.get(path + "/messages", messages),
    http.put(path + "/seen", async ({ request }) => {
      seen(await request.json());
      return new HttpResponse(null, { status: 204 });
    }),
  );

  const { router, queryClient } = renderRouteWithProviders(author ? link : "/org/soporte", { as: "business-admin", me });
  if (!author) {
    await userEvent.setup().click(await screen.findByRole("button", { name: "Avisos: 1" }));
    const alert = await screen.findByText("Hay novedades en un pedido de soporte.");
    expect(alert.closest("a")).toHaveAttribute("href", link);
    expect(screen.queryByText(row.title)).toBeNull();
    expect(seen).not.toHaveBeenCalled();
    await userEvent.setup().click(alert);
  }
  expect(await screen.findByText(text)).toBeVisible();
  expect(await screen.findByRole("button", { name: "Avisos del pedido" })).toBeVisible();
  expect(router.state.location.pathname).toBe(link);
  await waitFor(() => expect(seen).toHaveBeenCalledExactlyOnceWith({ seenRevision: 3, receipt }));
  expect(screen.queryByRole("button", { name: "De todos" })).toBeNull();
  expect(all).not.toHaveBeenCalled();
  if (author) {
    expect(await screen.findByRole("button", { name: "Se arregló" })).toBeVisible();
    return;
  }
  expect(screen.queryByRole("button", { name: "Se arregló" })).toBeNull();
  allowed = false;
  await act(async () => {
    await invalidateLiveNotices(queryClient, { access: "business", tenantId: me.activeTenantId ?? null, userId: me.id }, "helpdesk");
  });
  expect(await screen.findByText("No encontramos el pedido.")).toBeVisible();
  expect(screen.queryByText(text)).toBeNull();
  expect(screen.queryByRole("button", { name: "Avisos del pedido" })).toBeNull();
  expect(seen).toHaveBeenCalledOnce();
});
