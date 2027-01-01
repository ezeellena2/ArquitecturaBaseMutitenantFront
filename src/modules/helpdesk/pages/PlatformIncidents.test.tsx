/** S6. El permiso para configurar no habilita la lectura de fallas ni de su diagnóstico. */
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { platformOperator } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { atWidth } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { platformHelpdeskPath, platformRequestPath } from "../paths";

const path = "/api/platform/helpdesk/incidents";
const org = { id: "00000000-0000-4000-8000-000000000279", reference: "F-8K2",
  organizationId: "00000000-0000-4000-8000-000000000119", organizationName: "Sur",
  occurredAtUtc: "2026-12-16T14:02:00Z", status: "Received", occurrences: 3 };
const global = { ...org, id: "00000000-0000-4000-8000-000000000280", reference: "F-7N4",
  organizationId: null, organizationName: null, occurrences: 2 };
const direct = platformRequestPath(org.id) + "?view=incidents";
const operator = (canRead: boolean) => ({ ...platformOperator,
  effectivePermissions: { ...platformOperator.effectivePermissions,
    platform: [canRead ? "platform.helpdesk.read" : "platform.settings.manage"] },
  moduleCapabilities: [{ key: "helpdesk", available: true, canConfigure: true, canReadUsage: false }],
});
const show = (url: string, read = true) => renderRouteWithProviders(url, { as: "platform-operator", me: operator(read) });
const getList = vi.fn(({ request }: { request: Request }) => {
  const next = new URL(request.url).searchParams.get("after") === "a+b";
  return HttpResponse.json({ items: [next ? global : org], hasMore: !next, nextCursor: next ? null : "a+b" });
});
const getDetail = vi.fn(() => HttpResponse.json({ incident: org, diagnosis: {
  category: "Application", eventId: 7, exceptionType: "TimeoutException", message: "Traza privada",
} }));

beforeEach(async () => {
  vi.clearAllMocks();
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(http.get(path, getList), http.get(path + "/" + org.id, getDetail),
    http.get("/api/platform/helpdesk/requests", () => HttpResponse.json({
      requests: { items: [], hasMore: false, totalCount: 0, totalCapped: false },
      openCount: 0, openCapped: false, pendingDeliveryCount: 0, pendingDeliveryCapped: false,
    })));
});

it.each([1440, 390])("F12 · separa pedidos y fallas, pagina y retira el diagnóstico a %i", async width => {
  onTestFinished(atWidth(width));
  const { queryClient, router } = show(platformHelpdeskPath);
  const toggle = await screen.findByRole("button", { name: "Incidentes" });
  expect(getList).not.toHaveBeenCalled();
  fireEvent.click(toggle);
  const first = await screen.findByRole("button", { name: /F-8K2/ });
  fireEvent.click(screen.getByRole("button", { name: "Ver más" }));
  expect(await screen.findByRole("button", { name: /F-7N4.*Plataforma/ })).toBeVisible();
  expect(screen.queryByText("Diagnóstico")).toBeNull();
  expect(getDetail).not.toHaveBeenCalled();
  fireEvent.click(first);
  expect(await screen.findByText("TimeoutException")).toBeVisible();
  expect(screen.getByText("Application")).toBeVisible();
  expect(screen.getByText("7")).toBeVisible();
  expect(screen.queryByText(/Traza privada|00000000-/)).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(router.state.location.search).toBe("?view=incidents");
  act(() => { queryClient.setQueryData(currentUserQueryKey, operator(false)); });
  await waitFor(() => expect(screen.queryByText("TimeoutException")).toBeNull());
  expect(screen.queryByText(org.reference)).toBeNull();
  expect(getDetail).toHaveBeenCalledOnce();
});

it("F12 · configurar no permite consultar por enlace directo", async () => {
  const { queryClient } = show(direct, false);
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(getDetail).not.toHaveBeenCalled();
  expect(getList).not.toHaveBeenCalled();
  expect(screen.queryByText("Diagnóstico")).toBeNull();
});

it("F12 · el detalle 404 no muestra un mensaje interno y vuelve a Incidentes", async () => {
  server.use(http.get(path + "/" + org.id, () => HttpResponse.json({ detail: "Traza privada" }, { status: 404 })));
  const { router } = show(direct);
  expect(await screen.findByText("No encontramos el incidente.")).toBeVisible();
  expect(screen.queryByText(/Traza privada|Diagnóstico/)).toBeNull();
  fireEvent.keyDown(document, { key: "Escape", code: "Escape" });
  await waitFor(() => expect(router.state.location.pathname).toBe(platformHelpdeskPath));
  expect(router.state.location.search).toBe("?view=incidents");
  fireEvent.click(screen.getByRole("button", { name: "Pedidos" }));
  expect(await screen.findByText("Todavía no llegó ningún pedido")).toBeVisible();
});
