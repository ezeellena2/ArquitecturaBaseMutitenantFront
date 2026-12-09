import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { businessE6Admin } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { asPhone } from "@/test/utils/phone";

const base = "/api/organization/integrations";
const secret = "abmi_8cZR6fEs_secret_visible_una_vez";
const integration = {
  id: "bi", name: "BI de ventas", prefix: "8cZR6fEs", last4: "_vez", status: "active",
  expiresAtUtc: "2027-03-08T15:00:00Z", lastUsedAtUtc: null, version: 9, description: null,
  roles: [{ roleId: "company-reader", roleName: "Vende", companyId: "north", companyName: "Delta Norte" }],
  createdAtUtc: "2026-12-08T15:00:00Z", createdBy: { kind: "user", name: "Carolina" }, revokedAtUtc: null,
};
const page = (items: readonly unknown[]) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });

function view(path: string, enabled = true, permitted = true) {
  const me = { ...businessE6Admin, features: enabled ? ["integrations"] : [],
    effectivePermissions: { ...businessE6Admin.effectivePermissions, organization: permitted ? ["integrations.manage"] : [] } };
  return renderRouteWithProviders(path, { as: "business-e6-admin", me });
}

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

afterEach(() => { vi.unstubAllGlobals(); });

describe("Integraciones de organización", () => {
  it("en el teléfono abre el listado desde el resumen de Configuración", async () => {
    asPhone();
    server.use(http.get(base, ({ request }) => HttpResponse.json(page(new URL(request.url).searchParams.has("status") ? [] : [integration]))));
    const { router } = view("/org/configuracion");
    await userEvent.setup().click(await screen.findByRole("link", { name: "Integraciones" }));
    expect(router.state.location.pathname).toBe("/org/configuracion/integraciones");
    expect(await screen.findByRole("heading", { name: "Integraciones" })).toBeVisible();
    expect(await screen.findByRole("button", { name: "Nueva integración" })).toBeVisible();
    expect(screen.getByRole("link", { name: "BI de ventas" })).toBeVisible();
  });

  it("abre su zona de Configuración con el permiso propio y no lee las preferencias de organización", async () => {
    let coreReads = 0;
    server.use(http.get("/api/organization/settings", () => { coreReads++; return HttpResponse.json({}); }),
      http.get(base, () => HttpResponse.json(page([integration]))));
    view("/org/configuracion");
    expect(await screen.findByRole("heading", { name: "Integraciones" })).toBeVisible();
    expect(await screen.findByText("Vende en Delta Norte")).toBeVisible();
    expect(screen.getByRole("link", { name: "BI de ventas" })).toHaveAttribute("href", "/org/configuracion/integraciones/bi");
    expect(coreReads).toBe(0);
  });

  it("elige roles en una empresa con los lookups propios y borra el secreto al cerrar", async () => {
    const user = userEvent.setup();
    const sent: unknown[] = [];
    server.use(http.get(base, () => HttpResponse.json(page(sent.length ? [integration] : []))),
      http.get(base + "/companies", () => HttpResponse.json(page([{ id: "north", name: "Delta Norte" }]))),
      http.get(base + "/roles", ({ request }) => {
        const scoped = new URL(request.url).searchParams.get("companyId") === "north";
        return HttpResponse.json(page(scoped ? [{ id: "company-reader", name: "Vende" }] : []));
      }),
      http.post(base, async ({ request }) => {
        sent.push(await request.json());
        expect(request.headers.get("Idempotency-Key")).toBeTruthy();
        return HttpResponse.json({ ...integration, secret }, { status: 201 });
      }));
    const { router, queryClient } = view("/org/configuracion/integraciones/nueva");
    await user.type(await screen.findByRole("textbox", { name: "Nombre" }), integration.name);
    await user.click(screen.getByRole("button", { name: /^Empresa/ }));
    await user.click(await screen.findByRole("option", { name: "Delta Norte" }));
    await user.click(screen.getByRole("button", { name: /^Roles en la empresa/ }));
    await user.click(await screen.findByRole("option", { name: "Vende" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Crear integración" }));
    const dialog = await screen.findByRole("dialog", { name: /copiá el secreto/ });
    expect(within(dialog).getByText(secret, { exact: true })).toBeVisible();
    const copy = vi.spyOn(navigator.clipboard, "writeText");
    await user.click(within(dialog).getByRole("button", { name: "Copiar dirección" }));
    expect(copy).toHaveBeenLastCalledWith(expect.stringMatching(/\/mcp$/));
    await user.click(within(dialog).getByRole("button", { name: "Copiar encabezado" }));
    expect(copy).toHaveBeenLastCalledWith("Authorization: Bearer " + secret);
    expect(sent).toEqual([{ name: integration.name, roles: [{ roleId: "company-reader", companyId: "north" }], expiresInDays: 90 }]);
    expect(JSON.stringify(queryClient.getMutationCache().getAll().map((mutation) => mutation.state))).not.toContain(secret);
    expect(JSON.stringify(queryClient.getQueryCache().getAll().map((query) => query.state.data))).not.toContain(secret);
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/org/configuracion"));
    expect(document.body).not.toHaveTextContent(secret);
    expect(JSON.stringify(router.state.location)).not.toContain(secret);
  });

  it("no pide la credencial si el módulo está apagado", async () => {
    let requests = 0;
    server.use(http.get(base + "/bi", () => { requests++; return HttpResponse.json(integration); }));
    view("/org/configuracion/integraciones/bi", false);
    expect(await screen.findByRole("heading", { name: /No encontramos|No existe|Página no encontrada/i })).toBeVisible();
    expect(requests).toBe(0);
  });

  it("presenta el comentario en texto y conserva la versión original ante un conflicto de edición", async () => {
    const user = userEvent.setup();
    const comment = "Probé <img src=x onerror=alert(1)> y no devolvió filas";
    const sent: unknown[] = [];
    server.use(http.get(base + "/bi", () => HttpResponse.json(integration)),
      http.get(base + "/bi/feedback", () => HttpResponse.json(page([{ id: "comment", kind: "unexpected", tool: "org_users_v1", detail: comment, traceId: null, createdAtUtc: "2026-12-09T15:00:00Z" }]))),
      http.put(base + "/bi", async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict" }, { status: 409 });
      }));
    view("/org/configuracion/integraciones/bi");
    expect(await screen.findByText(comment)).toBeVisible();
    expect(document.body.querySelector("img[src='x']")).toBeNull();
    const name = screen.getByRole("textbox", { name: "Nombre" });
    await user.clear(name);
    await user.type(name, "Otro nombre");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByRole("button", { name: "Revisar valores actuales" })).toBeVisible();
    expect(name).toHaveValue("Otro nombre");
    expect(sent).toEqual([{ name: "Otro nombre", roles: [{ roleId: "company-reader", companyId: "north" }], version: 9 }]);
  });
});
