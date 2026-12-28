// Identificación de la organización y decisiones con las condiciones que volvió a leer la bandeja.
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { PlatformModuleRequestResponse as RequestRow } from "@/shared/api/types";
import { platformOperator } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

const path = "/api/platform/modules/requests";
const row: RequestRow = { id: "p1", tenantId: "t1", organizationName: "Grupo Delta", organizationSlug: "delta",
  organizationStatus: "Active", key: "forms", moduleName: "Formularios", offered: true, state: "Pending",
  requestedBy: { id: "lucia", name: "Lucía" }, requestedAtUtc: "2026-12-20T12:00:00Z", on: true,
  endsOn: "2026-12-31", version: 33, can: ["approve", "reject"] };

function show(items: RequestRow[] = [row]) {
  server.use(http.get(path + "/paged", () => HttpResponse.json({ items, page: 1, pageSize: 20, totalCount: items.length })));
  return renderRouteWithProviders("/plataforma/modulos/pedidos?status=Pending&key=forms", { as: "platform-operator" });
}

async function open(action: string) {
  (await screen.findByRole("button", { name: /Acciones de Grupo Delta.*delta.*Formularios/ })).focus();
  await userEvent.keyboard("{Enter}");
  await userEvent.click(await screen.findByRole("menuitem", { name: action }));
  return screen.findByRole("dialog", { name: action + " pedido" });
}

describe("Pedidos de módulos", () => {
  beforeEach(() => server.use(
    http.get("/api/platform/modules", () => HttpResponse.json([{ key: "forms", name: "Formularios" }])),
    http.get(path + "/filter-counts", () => HttpResponse.json({ total: 1, statuses: [{ status: "Pending", count: 1 }], modules: [{ key: "forms", count: 1 }] }))));

  it("solo lectura conserva la consulta con filtros sin ofrecer una decisión", async () => {
    const urls: string[] = [];
    server.use(http.get(path + "/paged", ({ request }) => {
      urls.push(request.url);
      return HttpResponse.json({ items: [row], page: 1, pageSize: 20, totalCount: 1 });
    }));
    const me = { ...platformOperator, effectivePermissions: { ...platformOperator.effectivePermissions, platform: ["platform.modules.read"] } };
    renderRouteWithProviders("/plataforma/modulos/pedidos?status=Pending&key=forms", { as: "platform-operator", me });
    expect(await screen.findByText("delta")).toBeVisible();
    const query = new URL(urls[0]!).searchParams;
    expect(query.get("key")).toBe("forms");
    expect(query.get("status")).toBe("Pending");
    expect(screen.queryByRole("button", { name: /Acciones de/ })).not.toBeInTheDocument();
  });

  it("aprueba sin fecha y manda la versión una sola vez", async () => {
    const writes: unknown[] = [];
    server.use(http.post(path + "/p1/approve", async ({ request }) => {
      writes.push(await request.json());
      return HttpResponse.json({ version: 34 });
    }));
    show();
    await open("Aprobar");
    const reason = screen.getByRole("textbox", { name: "Motivo interno" });
    expect(reason).toHaveAttribute("maxlength", "500");
    await userEvent.type(reason, "Acceso sin fecha");
    await userEvent.dblClick(screen.getByRole("button", { name: "Aprobar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(writes).toEqual([{ version: 33, reason: "Acceso sin fecha" }]);
  });

  it("distingue dos organizaciones con el mismo nombre y conserva filtros al cerrar", async () => {
    const { router, container } = show([row, { ...row, id: "p2", tenantId: "t2", organizationSlug: "grupo-delta" }]);
    expect(await screen.findByText("grupo-delta")).toBeVisible();
    expect(screen.getByText("delta")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(screen.getByRole("button", { name: /Ver detalle.*grupo-delta/ }));
    expect(await screen.findByText("Lucía")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    expect(router.state.location.search).toBe("?status=Pending&key=forms");
  });

  it("aprueba con último día opcional, impide una fecha inválida y conserva el motivo interno", async () => {
    const writes: unknown[] = [];
    server.use(http.post(path + "/p1/approve", async ({ request }) => {
      expect(request.headers.get("Idempotency-Key")).toBeTruthy();
      writes.push(await request.json());
      return HttpResponse.json({ version: 34 });
    }));
    show();
    const dialog = await open("Aprobar");
    expect(dialog).toHaveTextContent(/31.*12.*2026/);
    const date = await screen.findByRole("textbox", { name: /Último día/ });
    await userEvent.type(screen.getByRole("textbox", { name: "Motivo interno" }), "Renovación");
    fireEvent.change(date, { target: { value: "31/02/2027" } });
    await userEvent.click(screen.getByRole("button", { name: "Aprobar" }));
    expect(writes).toHaveLength(0);
    fireEvent.change(date, { target: { value: "31/03/2027" } });
    await userEvent.click(screen.getByRole("button", { name: "Aprobar" }));
    await waitFor(() => expect(writes).toEqual([{ version: 33, reason: "Renovación", expiresOn: "2027-03-31" }]));
  });

  it("avisa si otra persona ya lo resolvió, sin mezclar motivos", async () => {
    let body: unknown;
    server.use(http.post(path + "/p1/reject", async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ status: 409, code: "Features.Request.NotPending", traceId: "t" }, { status: 409 });
    }));
    show();
    await open("Rechazar");
    await userEvent.type(screen.getByRole("textbox", { name: "Motivo para la organización" }), "Falta el acuerdo");
    await userEvent.click(screen.getByRole("button", { name: "Rechazar" }));
    expect(await screen.findByText(/Otra persona.*pedido/)).toBeVisible();
    expect(body).toEqual({ version: 33, publicReason: "Falta el acuerdo" });
  });

  it.each(["Suspended", "Closed", "withdrawn"] as const)("con %s explica el bloqueo y no permite aprobar", async (condition) => {
    show([{ ...row, organizationStatus: condition === "withdrawn" ? "Active" : condition, offered: condition !== "withdrawn",
      can: condition === "Closed" ? [] : ["reject"] }]);
    await userEvent.click(await screen.findByRole("button", { name: /Ver detalle.*delta/ }));
    expect(await screen.findByText(/suspendida|cerrada|dejó de ofrecer/)).toBeVisible();
    await userEvent.keyboard("{Escape}");
    if (condition !== "Closed") {
      (await screen.findByRole("button", { name: /Acciones de/ })).focus();
      await userEvent.keyboard("{Enter}");
      expect(await screen.findByRole("menuitem", { name: "Aprobar" })).toHaveAttribute("aria-disabled", "true");
      expect(screen.getByRole("menuitem", { name: "Rechazar" })).not.toHaveAttribute("aria-disabled", "true");
    }
  });
});
