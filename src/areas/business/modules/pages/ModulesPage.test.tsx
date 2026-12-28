// Estados del catálogo de la organización, actualización de la ficha y aislamiento al cambiar de acceso.
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import type { OrganizationModuleResponse } from "@/shared/api/types";
import { businessE6Admin, businessWithoutPermissions } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { atWidth } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

const path = "/api/organization/modules";
const off: OrganizationModuleResponse = {
  key: "new-module", name: "Agenda", description: "Reuní tus citas.", whenOff: "Las citas se conservan.",
  state: "Off", offered: true, available: true, sources: [], can: ["request"],
};
const active: OrganizationModuleResponse = {
  ...off, state: "On", endsOn: "2027-03-31", sources: [{ source: "Request", endsOn: "2027-03-31" }],
};
const pending = { id: "p1", state: "Pending" as const, version: 0, requestedAtUtc: "2026-12-27T01:00:00Z" };
const decision = { ...pending, decidedAtUtc: "2026-12-28T14:00:00Z" };
const me = { ...businessE6Admin, features: [] };
const readOnly = { ...me, permissions: ["modules.read"], effectivePermissions: { platform: [], organization: ["modules.read"], companies: {} } };
const show = (user = me) => renderRouteWithProviders("/org/modulos", { as: "business-e6-admin", me: user });
const trigger = () => screen.findByRole("button", { name: /Ver detalle de Agenda/ });

function serve(row: OrganizationModuleResponse) {
  server.use(http.get(path, () => HttpResponse.json([row])));
}

describe("Módulos de la organización", () => {
  beforeEach(() => {
    server.use(http.get("/api/contact", () => HttpResponse.json({ supportEmail: "soporte@example.test", salesEmail: "ventas@example.test" })));
  });

  it("cuenta los prendidos, consulta de nuevo el detalle por clave y devuelve el foco al cerrar", async () => {
    const user = userEvent.setup();
    server.use(http.get(path, ({ request }) => {
      const key = new URL(request.url).searchParams.get("key");
      return HttpResponse.json(key ? [{ ...off, key, description: "Texto actualizado." }] : [off, { ...active, key: "other", name: "Notas" }]);
    }));
    const { container } = show();
    const button = await trigger();
    expect(await screen.findByText("Empresa A · 1 de 2 prendidos")).toBeVisible();
    expect(screen.getByText(/soporte@example.test/)).toBeVisible();
    expect(screen.queryByText(/ventas@example.test/)).not.toBeInTheDocument();
    expect(screen.getByText("Se puede pedir")).toBeVisible();
    expect(screen.getByText(/Hasta el .*03.*2027/)).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    button.focus();
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "Detalle del módulo" });
    expect(await within(dialog).findByText("Texto actualizado.")).toBeVisible();
    expect(within(dialog).getByText(off.whenOff)).toBeVisible();
    expect(await axe(dialog)).toHaveNoViolations();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(button).toHaveFocus());
  });

  it.each([390, 320])("con solo lectura, a %i px explica quién puede pedir y no muestra acciones", async (width) => {
    const restore = atWidth(width);
    try {
      serve({ ...off, can: [] });
      const { container } = show(readOnly);
      expect(await screen.findByText("Lo pide el Dueño")).toBeVisible();
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();
      await userEvent.click(await trigger());
      expect(await screen.findByText(/Lo puede pedir el Dueño/)).toBeVisible();
      expect(screen.queryByRole("button", { name: /Pedir|Cancelar pedido/ })).not.toBeInTheDocument();
    } finally { restore(); }
  });

  const examples: [string, OrganizationModuleResponse, RegExp, RegExp][] = [
    ["sin fecha", { ...active, endsOn: null, can: [], sources: [{ source: "Platform" }] }, /Sin fecha de fin/, /Plataforma/],
    ["cortesía", { ...active, offered: false, can: [], sources: [{ source: "Courtesy", endsOn: active.endsOn }] }, /Hasta el/, /no se puede pedir para seguir/],
    ["dos vías", { ...active, sources: [...active.sources, { source: "Courtesy", endsOn: "2027-01-31" }] }, /Hasta el .*03.*2027/, /Hasta el .*01.*2027/],
    ["corte", { ...active, available: false }, /No disponible por ahora/, /Es un corte del servicio/],
    ["terminado", { ...off, endedOn: "2026-12-20", endedBy: "Date" }, /Terminó el .*2026/, /Terminó/],
    ["apagado antes", { ...off, endedOn: "2026-12-20", endedBy: "Platform" }, /Se apagó el .*2026/, /Lo apagó Plataforma/],
    ["enviado", { ...off, state: "Requested", request: pending, can: ["cancelRequest"] }, /Desde el 26.*2026/, /revisando/],
    ["retirado de la oferta", { ...off, state: "Requested", offered: false, request: pending, can: ["cancelRequest"] }, /Pedido enviado/, /dejó de ofrecerlo/],
    ["para seguir", { ...active, request: pending, can: ["cancelRequest"] }, /Hasta el .*03.*2027/, /Mientras tanto sigue andando/],
    ["rechazado", { ...off, state: "Rejected", request: { ...decision, state: "Rejected", publicReason: "Falta la constancia." } }, /Pedido rechazado/, /Falta la constancia/],
    ["cancelado", { ...off, request: { ...decision, state: "Canceled" } }, /Se puede pedir/, /Cancelado/],
    ["aprobado", { ...active, request: { ...decision, state: "Approved" } }, /Hasta el/, /cada persona necesita su permiso/],
  ];
  it.each(examples)("%s conserva el estado y el último pedido", async (_, row, summary, detail) => {
    serve(row);
    show();
    const button = await trigger();
    expect(screen.getByText(summary)).toBeVisible();
    if (!row.available) expect(screen.queryByText("Apagado")).not.toBeInTheDocument();
    if (row.state === "On" && row.request?.state === "Pending") expect(screen.getByText("Pedido enviado")).toBeVisible();
    await userEvent.click(button);
    const modal = within(await screen.findByRole("dialog"));
    expect(await modal.findByText(row.description)).toBeVisible();
    expect(modal.getByText(detail)).toBeVisible();
    if (row.request) expect(modal.getByText(/26.*12.*2026/)).toBeVisible();
  });

  it("reintenta la lista sin depender de que haya correo de soporte", async () => {
    server.use(http.get(path, () => new HttpResponse(null, { status: 500 })),
      http.get("/api/contact", () => HttpResponse.json({ supportEmail: null })));
    show();
    expect(await screen.findByText("No pudimos cargar los módulos")).toBeVisible();
    serve(off);
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await trigger()).toBeVisible();
    expect(screen.queryByText(/Escribile/)).not.toBeInTheDocument();
  });

  it("durante la carga no anticipa el vacío y si se suspende la organización retira la lista", async () => {
    let resolve!: () => void;
    const promise = new Promise<void>((done) => { resolve = done; });
    server.use(http.get(path, async () => {
      await promise;
      return HttpResponse.json({ status: 403, code: "Tenancy.Tenant.Suspended", traceId: "test",
        organizationName: "Empresa A", tenantId: me.activeTenantId }, { status: 403 });
    }));
    const { container } = show();
    await waitFor(() => expect(container.querySelector('[data-slot="first-load"]')).toBeInTheDocument());
    expect(screen.queryByText("Todavía no hay módulos para sumar")).not.toBeInTheDocument();
    resolve();
    expect(await screen.findByRole("heading", { name: "Empresa A está suspendida" })).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("si al abrir ya no figura, descarta el detalle y actualiza la lista", async () => {
    serve(off);
    show();
    const button = await trigger();
    server.use(http.get(path, () => HttpResponse.json([])));
    await userEvent.click(button);
    expect(await screen.findByText("Todavía no hay módulos para sumar")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText(off.description)).not.toBeInTheDocument();
  });

  it("retira la ficha y las filas al cambiar la organización y al perder el permiso", async () => {
    serve(off);
    const { queryClient } = show();
    await userEvent.click(await trigger());
    expect(await screen.findByText(off.description)).toBeVisible();
    serve({ ...off, name: "Pedidos", description: "Texto de otra organización." });
    const other = { ...me, activeTenantId: "empresa-b", organizations: [{ ...me.organizations[0], id: "empresa-b", name: "Empresa B" }] };
    act(() => { queryClient.setQueryData(currentUserQueryKey, other); });
    expect(await screen.findByRole("button", { name: /Ver detalle de Pedidos/ })).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("Agenda")).not.toBeInTheDocument();
    expect(screen.queryByText(off.description)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Ver detalle de Pedidos/ }));
    expect(await screen.findByText("Texto de otra organización.")).toBeVisible();
    act(() => { queryClient.setQueryData(currentUserQueryKey, businessWithoutPermissions); });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByText("Pedidos")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Módulos" })).not.toBeInTheDocument();
  });

  const asked: OrganizationModuleResponse = { ...off, state: "Requested", request: pending, can: ["cancelRequest"] };

  async function confirm(action = "Pedir") {
    (await screen.findByRole("button", { name: "Acciones de Agenda" })).focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(await screen.findByRole("menuitem", { name: action }));
    const dialog = await screen.findByRole("dialog", { name: action === "Cancelar pedido" ? "¿Cancelar el pedido?" : "Pedir un módulo" });
    return within(dialog).findByRole("button", { name: action === "Cancelar pedido" ? action : "Pedir" });
  }

  it("conserva la clave al reintentar un doble toque y permite cancelar con la versión vigente", async () => {
    const keys: (string | null)[] = [];
    let row = off;
    let deleted = "";
    server.use(http.get(path, () => HttpResponse.json([row])),
      http.post(path + "/new-module/requests", async ({ request }) => {
        keys.push(request.headers.get("Idempotency-Key"));
        if (keys.length === 1) return new HttpResponse(null, { status: 503 });
        row = asked;
        return HttpResponse.json({ id: pending.id }, { status: 201 });
      }),
      http.delete(path + "/requests/p1", ({ request }) => {
        deleted = request.url;
        row = off;
        return new HttpResponse(null, { status: 204 });
      }));
    show();
    const button = await screen.findByRole("button", { name: "Acciones de Agenda" });
    const send = await confirm();
    expect(screen.getByText(/sin cargo/)).toBeVisible();
    expect(screen.getByText(/te llega por correo si tenés uno confirmado que puedas usar en esta organización/)).toBeVisible();
    expect(await axe(screen.getByRole("dialog"))).toHaveNoViolations();
    act(() => { send.click(); send.click(); });
    const retry = await screen.findByRole("button", { name: "Reintentar" });
    expect(keys).toHaveLength(1);
    expect(keys[0]).toBeTruthy();
    await userEvent.click(retry);
    expect(await screen.findByRole("dialog", { name: "Pedido enviado" })).toBeVisible();
    expect(keys).toEqual([keys[0], keys[0]]);
    await userEvent.click(await screen.findByRole("button", { name: "Cancelar pedido" }));
    expect(await screen.findByRole("dialog", { name: "¿Cancelar el pedido?" })).toBeVisible();
    expect(deleted).toBe("");
    await userEvent.click(screen.getByRole("button", { name: "Cancelar pedido" }));
    expect(await screen.findByRole("dialog", { name: "Pedido cancelado" })).toBeVisible();
    expect(deleted).toMatch(/requests\/p1\?version=0$/);
    await userEvent.click(screen.getByRole("button", { name: "Volver a Módulos" }));
    await waitFor(() => expect(button).toHaveFocus());
    expect(await screen.findByText("Se puede pedir")).toBeVisible();
  });

  it.each([
    ["AlreadyPending", "Ya hay un pedido pendiente", "Ver pedido"],
    ["NotAllowed", "Ya no se ofrece Agenda", "Volver a Módulos"],
  ])("explica el conflicto %s sin reenviar la operación", async (code, title, back) => {
    let row = off;
    server.use(http.get(path, () => HttpResponse.json([row])),
      http.post(path + "/new-module/requests", () => {
        row = code === "AlreadyPending" ? asked : { ...off, offered: false, can: [] };
        return HttpResponse.json({ status: 409, code: "Features.Request." + code, traceId: "test" }, { status: 409 });
      }));
    show();
    await userEvent.click(await confirm());
    expect(await screen.findByRole("dialog", { name: title })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: back }));
    if (code === "AlreadyPending") expect(await screen.findByText(/revisando/)).toBeVisible();
    else await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("para seguir aclara la fecha vigente, omite el aviso de correo sin dirección y cierra al perder el permiso", async () => {
    serve(active);
    const { queryClient } = show({ ...me, email: null });
    await confirm("Pedir para seguir");
    expect(screen.getByText(/Hoy lo tenés hasta el .*2027.*seguir después/)).toBeVisible();
    expect(screen.queryByText(/te llega por correo/)).not.toBeInTheDocument();
    act(() => { queryClient.setQueryData(currentUserQueryKey, readOnly); });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(await trigger());
    expect(await screen.findByText(active.description)).toBeVisible();
    expect(screen.queryByRole("button", { name: /Pedir/ })).not.toBeInTheDocument();
  });

  it("el retiro de la oferta permite cancelar el pedido de la organización mientras espera", async () => {
    serve({ ...asked, offered: false });
    show();
    expect(await confirm("Cancelar pedido")).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "Volver" }));
    await userEvent.click(await trigger());
    expect(await screen.findByText(/dejó de ofrecerlo/)).toBeVisible();
  });
});
