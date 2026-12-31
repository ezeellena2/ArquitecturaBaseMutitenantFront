/** S6, escena 15. Los incidentes son registros de solo lectura y no conversaciones. */
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { businessUser } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { atWidth } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

const base = "/api/organization/helpdesk";
const id = "00000000-0000-4000-8000-000000000279";
const path = "/org/soporte";
const reference = "F-8K2";
const message = "No se pudo procesar la solicitud";
const summary = { reference, occurredAtUtc: "2026-12-16T14:02:00Z", status: "Received" };
const ticket = { id, title: "Datos privados", requestedBy: "Autora interna", type: "Problem", number: "SOP-999",
  status: "Resolved", isPrivate: true, createdAtUtc: "2025-01-01T09:00:00Z", unseen: true,
  systemFailure: { ...summary, diagnosis: "Rastro interno" } };
const member = (all: boolean) => {
  const permissions = all ? ["helpdesk.request", "helpdesk.readall"] : ["helpdesk.request"];
  return { ...businessUser, features: ["helpdesk"], permissions,
    effectivePermissions: { ...businessUser.effectivePermissions, organization: permissions } };
};
const list = () => HttpResponse.json({ items: [ticket], hasMore: false, totalCount: 1, totalCapped: false, unseen: 0 });
const route = path + "/" + id + "?scope=all&incident=1";

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(http.get(base + "/requests", list), http.get(base + "/own-requests", list));
});

function show(url: string, all = true) {
  const detail = vi.fn(() => HttpResponse.json({ ...summary, status: "InProgress", diagnosis: "Rastro interno" }));
  const forbidden = vi.fn(() => new HttpResponse(null, { status: 404 }));
  server.use(
    http.get(base + "/incidents/" + id, detail),
    http.all(base + "/requests/" + id + "*", forbidden),
    http.get(base + "/notice-preferences", forbidden),
  );
  return { ...renderRouteWithProviders(url, { as: "business-admin", me: member(all) }), detail, forbidden };
}

it.each([1440, 390])("F12 · abre el resumen desde De todos y lo retira con el permiso a %i", async width => {
  onTestFinished(atWidth(width));
  const { queryClient, router, detail, forbidden } = show(path + "?scope=all&search=F-8K2");
  const button = await screen.findByRole("button", { name: /F-8K2/ });
  expect(screen.getByText("Sistema")).toBeVisible();
  expect(screen.queryByText(/Autora interna|Datos privados|SOP-999|Rastro interno/)).toBeNull();
  expect(screen.getByText(message)).toBeVisible();
  fireEvent.click(button);
  await screen.findByText(/Reporte automático/);
  expect(router.state.location.search).toContain("incident=1");
  expect(router.state.location.search).toContain("search=F-8K2");
  expect(await screen.findByText("En curso")).toBeVisible();
  expect(screen.queryByText(/Rastro interno|Datos privados|SOP-999|Autora interna/)).toBeNull();
  expect(screen.queryByRole("textbox", { name: "Respuesta" })).toBeNull();
  expect(screen.queryByRole("button", { name: /captura|Avisos del pedido|Sumarme/i })).toBeNull();
  act(() => { queryClient.setQueryData(currentUserQueryKey, member(false)); });
  await waitFor(() => expect(screen.queryByText(/Reporte automático/)).toBeNull());
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(screen.queryByText(message)).toBeNull();
  expect(screen.queryByText(reference)).toBeNull();
  expect(detail).toHaveBeenCalledOnce();
  expect(forbidden).not.toHaveBeenCalled();
});

it("F12 · al volver conserva los filtros y un pedido sin falla abre la conversación normal", async () => {
  const normal = { ...ticket, id: "00000000-0000-4000-8000-000000000280", systemFailure: null, title: "Consulta de envío", isPrivate: false, unseen: false };
  const request = vi.fn(() => HttpResponse.json({
    request: normal, description: "Revisar el envío.", origin: "Web", captures: [], can: { viewCaptures: false },
  }));
  server.use(
    http.get(base + "/requests", () => HttpResponse.json({
      items: [ticket, normal], hasMore: false, totalCount: 2, totalCapped: false, unseen: 0,
    })),
    http.get(base + "/requests/" + normal.id, request),
  );
  const { router, detail, forbidden } = show(route + "&status=Open");
  await screen.findByText(/Reporte automático/);
  fireEvent.keyDown(document, { key: "Escape", code: "Escape" });
  await waitFor(() => expect(router.state.location.pathname).toBe(path));
  expect(router.state.location.search).toBe("?scope=all&status=Open");
  fireEvent.click(await screen.findByRole("button", { name: /Consulta de envío/ }));
  expect(await screen.findByText("Revisar el envío.")).toBeVisible();
  expect(request).toHaveBeenCalledOnce();
  expect(detail).toHaveBeenCalledOnce();
  expect(forbidden).not.toHaveBeenCalled();
});

it("F12 · un enlace sin lectura total no abre ni el incidente ni el pedido común", async () => {
  const { queryClient, detail, forbidden } = show(route, false);
  await screen.findByText("Todavía no tenés pedidos");
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(screen.queryByText(message)).toBeNull();
  expect(screen.queryByText(/Datos privados/)).toBeNull();
  expect(detail).not.toHaveBeenCalled();
  expect(forbidden).not.toHaveBeenCalled();
});

it("F12 · un 404 de otra organización no muestra la ficha ni el texto del servidor", async () => {
  const { forbidden } = show(route);
  server.use(http.get(base + "/incidents/" + id, () => HttpResponse.json({
    code: "Helpdesk.Request.NotFound", detail: "Rastro ajeno",
  }, { status: 404 })));
  expect(await screen.findByText("No encontramos el reporte.")).toBeVisible();
  expect(screen.queryByText(/Rastro ajeno|Reporte automático/)).toBeNull();
  expect(forbidden).not.toHaveBeenCalled();
});
