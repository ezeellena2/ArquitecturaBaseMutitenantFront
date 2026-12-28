import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { platformOperator } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

const organization = "/api/platform/tenants/delta";
const base = organization + "/integrations";
const page = (items: readonly unknown[]) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });

function mount(manage = true) {
  const me = { ...platformOperator, effectivePermissions: { ...platformOperator.effectivePermissions,
    platform: ["platform.tenants.read", manage ? "platform.integrations.manage" : "platform.integrations.read"] } };
  return renderRouteWithProviders("/plataforma/organizaciones/delta", { as: "platform-operator", me });
}

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(http.get(organization, () => HttpResponse.json({
    id: "delta", name: "Grupo Delta", status: "Active", source: "SelfService", createdAtUtc: "2026-01-12T11:40:00Z",
    companyCount: 1, memberCount: 2, version: 2, owners: [], lastStateChange: null,
  })), http.get(organization + "/features", () => HttpResponse.json([])),
  http.get(organization + "/history", () => HttpResponse.json({ items: [], nextCursor: null, hasMore: false })));
});

describe("Integraciones de Plataforma", () => {
  it("con Integraciones prendido solo por un pedido consulta y permite crear", async () => {
    let reads = 0;
    server.use(http.get(organization + "/features", () => HttpResponse.json([
      { key: "integrations", enabled: false, on: true, source: "Manual", version: 0, approvedVersion: 10, can: [] },
    ])), http.get(base, () => { reads++; return HttpResponse.json(page([])); }));
    mount();
    await userEvent.click(await screen.findByRole("tab", { name: "Integraciones" }));
    await waitFor(() => expect(reads).toBeGreaterThan(0));
    expect(screen.getByRole("button", { name: "Crear a pedido" })).toBeEnabled();
  });
  it("crea una credencial a pedido con motivo y sin guardar el secreto en consultas", async () => {
    const user = userEvent.setup();
    const sent: unknown[] = [];
    server.use(http.get(base, () => HttpResponse.json(page([]))),
      http.get(base + "/roles", () => HttpResponse.json(page([{ id: "read", name: "Auditor" }]))),
      http.post(base, async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({
          id: "created", name: "BI Plataforma", status: "active", prefix: "abcd", last4: "1234",
          expiresAtUtc: "2027-03-10T00:00:00Z", createdAtUtc: "2026-12-10T00:00:00Z", createdBy: { kind: "platformOperator", name: "Operador" },
          roles: [], description: null, version: 1, secret: "abmi_secret_f2",
        }, { status: 201 });
      }));
    const { queryClient } = mount();
    await user.click(await screen.findByRole("tab", { name: "Integraciones" }));
    await user.click(await screen.findByRole("button", { name: "Crear a pedido" }));
    const create = within(await screen.findByRole("dialog", { name: "Crear integración a pedido" }));
    await user.type(create.getByRole("textbox", { name: "Nombre" }), "BI Plataforma");
    await user.click(create.getByRole("button", { name: /^Roles de la organización/ }));
    await user.click(await screen.findByRole("option", { name: "Auditor" }));
    await user.keyboard("{Escape}");
    await user.click(create.getByRole("button", { name: "Crear integración" }));
    expect(await create.findByText("Escribí el motivo.")).toBeVisible();
    expect(sent).toEqual([]);
    await user.type(create.getByRole("textbox", { name: "Motivo" }), "Lo pidió la organización");
    await user.click(create.getByRole("button", { name: "Crear integración" }));
    const secret = within(await screen.findByRole("dialog", { name: /copiá el secreto/ }));
    expect(secret.getByText("abmi_secret_f2", { exact: true })).toBeVisible();
    expect(sent).toEqual([{ name: "BI Plataforma", roles: [{ roleId: "read", companyId: null }], expiresInDays: 90, reason: "Lo pidió la organización" }]);
    await user.click(secret.getByRole("button", { name: "Listo" }));
    expect(document.body).not.toHaveTextContent("abmi_secret_f2");
    expect(JSON.stringify(queryClient.getQueryCache().getAll().map((query) => query.state.data))).not.toContain("abmi_secret_f2");
  });

  it("muestra el módulo apagado al recibir su 409 y deshabilita el alta", async () => {
    const user = userEvent.setup();
    server.use(http.get(base, () => HttpResponse.json({ code: "Integrations.ModuleDisabled" }, { status: 409 })));
    mount();
    await user.click(await screen.findByRole("tab", { name: "Integraciones" }));
    expect(await screen.findByText(/El módulo Integraciones está apagado en Grupo Delta/, { selector: "p" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Crear a pedido" })).toHaveAttribute("aria-disabled", "true");
  });

  it("lee con su permiso propio y no ofrece crear", async () => {
    const user = userEvent.setup();
    server.use(http.get(base, () => HttpResponse.json(page([]))));
    mount(false);
    await user.click(await screen.findByRole("tab", { name: "Integraciones" }));
    expect(await screen.findByText("Todavía no hay integraciones.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Crear a pedido" })).not.toBeInTheDocument();
  });

  it("consulta una credencial releyendo la lista y filtra por estado", async () => {
    const user = userEvent.setup();
    const asked: string[] = [];
    const row = { id: "erp", name: "ERP central", status: "active", prefix: "abcd", last4: "1234", version: 1, lastUsedAtUtc: null,
      expiresAtUtc: "2027-03-31T15:00:00Z", roles: [{ roleId: "read", roleName: "Auditor" }] };
    server.use(http.get(base, ({ request }) => { asked.push(new URL(request.url).search); return HttpResponse.json(page([row])); }));
    mount(false);
    await user.click(await screen.findByRole("tab", { name: "Integraciones" }));
    await user.click(await screen.findByRole("button", { name: "ERP central" }));
    const quick = within(await screen.findByRole("dialog", { name: "Integración" }));
    expect(await quick.findByText("Auditor")).toBeVisible();
    await user.click(quick.getAllByRole("button", { name: "Cerrar" }).at(-1)!);
    expect(screen.queryByRole("button", { name: "Acciones de ERP central" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Estado/ }));
    await user.click(await screen.findByRole("option", { name: "Vencidas" }));
    await waitFor(() => expect(asked.at(-1)).toContain("status=expired"));
  });
});
