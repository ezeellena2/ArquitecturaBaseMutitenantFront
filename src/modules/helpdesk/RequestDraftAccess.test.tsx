/** El editor persistente nunca reemplaza la elección de acceso que ofrece el marco privado. */
import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it, vi } from "vitest";
import { businessUser } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { newRequestPath } from "./paths";

it("al abrir Nuevo pedido para otra organización exige entrar antes de cargar el editor", async () => {
  const destination = "00000000-0000-4000-8000-000000000042";
  const me = { ...businessUser, features: ["helpdesk"], permissions: ["helpdesk.request"],
    organizations: [...businessUser.organizations, { ...businessUser.organizations[0]!, id: destination, name: "Destino" }],
    effectivePermissions: { ...businessUser.effectivePermissions, organization: ["helpdesk.request"] } };
  const limits = vi.fn(() => HttpResponse.json({ requestsPerHour: 10, maxCaptures: 2, maxCaptureMegabytes: 1,
    captureTypes: ["image/png"], storageAvailable: true }));
  server.use(http.get("/api/organization/helpdesk/limits", limits));
  renderRouteWithProviders(newRequestPath + "?tenant=" + destination, { as: "business-admin", me });
  expect(await screen.findByRole("heading", { name: "Este link es de Destino" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Entrar como empresa" })).toBeEnabled();
  expect(screen.queryByRole("textbox", { name: "Título" })).toBeNull();
  expect(limits).not.toHaveBeenCalled();
});
