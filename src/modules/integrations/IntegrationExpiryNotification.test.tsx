import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { businessE6Admin } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

describe("Aviso de vencimiento de una integración", () => {
  it("abre la ficha desde la campana con el plazo formateado y marca el aviso leído", async () => {
    const path = "/org/configuracion/integraciones/agente-compras";
    const notice = {
      id: "integration-expiry-agente-compras", kind: "integrationCredentialExpiring",
      params: { name: "Agente de compras", expiresAtUtc: "2026-12-14T15:00:00Z" },
      occurredAtUtc: "2026-12-07T15:00:00Z", link: path, read: false,
    };
    const marks: string[] = [];
    server.use(http.get("/api/notifications", () => HttpResponse.json({ items: [notice], unread: 1 })),
      http.post("/api/notifications/:id/read", ({ params }) => { marks.push(String(params.id)); return new HttpResponse(null, { status: 204 }); }),
      http.get("/api/organization/integrations/agente-compras", () => new HttpResponse(null, { status: 404 })));
    const me = { ...businessE6Admin, features: ["integrations"],
      effectivePermissions: { ...businessE6Admin.effectivePermissions, organization: ["integrations.manage"] } };
    const { router } = renderRouteWithProviders("/org", { as: "business-e6-admin", me });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Avisos: 1" }));
    const link = await screen.findByRole("link", { name: /La integración «Agente de compras» vence el 14\/12\/2026/ });
    expect(link).toHaveAttribute("href", path);
    await user.click(link);
    await waitFor(() => expect(router.state.location.pathname).toBe(path));
    await waitFor(() => expect(marks).toEqual([notice.id]));
  });
});
