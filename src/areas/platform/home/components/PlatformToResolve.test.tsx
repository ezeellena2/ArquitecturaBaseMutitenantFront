import userEvent from "@testing-library/user-event";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/app/providers";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { invalidateLiveNotices } from "@/shared/api/liveNotices";
import { createQueryClient } from "@/shared/api/queryClient";
import { getAccessError } from "@/shared/api/accessErrorStore";
import type { ApiSchemas, MeResponse } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { fixtureAuth } from "@/test/mocks/authContext";
import { platformOperator } from "@/test/mocks/currentUsers";
import { platformTenantRows, platformTenantsPage } from "@/test/mocks/platformTenants";
import { platformRecoveries } from "@/test/mocks/platformRecoveries";
import { platformJobsHandlers } from "@/test/mocks/platformJobs";
import { scheduledJobsFixture, upToDateWorkFixture } from "@/test/mocks/platformJobFixtures";
import { PlatformToResolve } from "./PlatformToResolve";

function mount(permissions = platformOperator.effectivePermissions.platform) {
  const me: MeResponse = { ...platformOperator, effectivePermissions: { organization: [], companies: {}, platform: permissions } };
  const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
  client.setQueryData(currentUserQueryKey, me);
  const view = render(<AppProviders client={client} authContext={fixtureAuth("platform-operator")}><MemoryRouter><PlatformToResolve /></MemoryRouter></AppProviders>);
  return { ...view, client };
}
const recoveryPage = (items: ApiSchemas["PlatformRecoveryResponse"][]): ApiSchemas["PagedResultOfPlatformRecoveryResponse"] => ({ items, page: 1, pageSize: 100, totalCount: items.length, totalPages: items.length ? 1 : 0, hasPrevious: false, hasNext: false });

describe("Para resolver del núcleo de Plataforma", () => {
  it("un aviso actualiza Para resolver en el Inicio abierto solo para el operador que puede gestionar", async () => {
    let reads = 0;
    let pending = false;
    server.use(http.get("/api/platform/modules/requests/paged", () => {
      reads++;
      const items = pending ? [{ id: "p1", organizationName: "Taller", organizationSlug: "taller",
        key: "forms", moduleName: "Formularios", state: "Pending", requestedAtUtc: "2026-12-27T12:00:00Z" }] : [];
      return HttpResponse.json({ items, page: 1, totalCount: items.length });
    }));
    const { client } = mount(["platform.modules.read", "platform.modules.manage"]);
    const scope = { access: "platform", tenantId: null, userId: platformOperator.id } as const;
    await waitFor(() => expect(reads === 1 && client.isFetching() === 0).toBe(true));
    pending = true;
    await act(() => invalidateLiveNotices(client, { ...scope, userId: "otro" }, "notifications"));
    expect(reads).toBe(1);
    await act(() => invalidateLiveNotices(client, scope, "notifications"));
    expect(await screen.findByText("Taller · taller · Formularios")).toBeVisible();
    expect(reads).toBe(2);
    act(() => { client.setQueryData(currentUserQueryKey, { ...platformOperator, effectivePermissions: {
      platform: ["platform.modules.read"], organization: [], companies: {} } }); });
    await waitFor(() => expect(screen.queryByText(/Taller/)).not.toBeInTheDocument());
    await act(() => invalidateLiveNotices(client, scope, "notifications"));
    expect(reads).toBe(2);
  });

  it("revisa el grupo de módulos solo con permiso de gestión", async () => {
    server.use(http.get("/api/platform/modules/requests/paged", ({ request }) => {
      const query = new URL(request.url).searchParams;
      expect(query.get("status")).toBe("Pending");
      expect(query.get("pageSize")).toBe("10");
      return HttpResponse.json({ items: [{ id: "p1", organizationName: "Delta", organizationSlug: "delta",
        key: "forms", moduleName: "Formularios", state: "Pending", requestedAtUtc: "2026-12-27T12:00:00Z" }], page: 1, totalCount: 1 });
    }));
    const { client } = mount(["platform.modules.read", "platform.modules.manage"]);
    expect(await screen.findByText("Delta · delta · Formularios")).toBeVisible();
    expect(screen.getByRole("link", { name: "Revisar" })).toHaveAttribute("href", "/plataforma/modulos/pedidos?status=Pending&key=forms");
    act(() => { client.setQueryData(currentUserQueryKey, { ...platformOperator, effectivePermissions: {
      platform: ["platform.modules.read"], organization: [], companies: {} } }); });
    await waitFor(() => expect(screen.queryByText(/Delta/)).not.toBeInTheDocument());
  });

  it("mantiene las organizaciones aunque falle la lectura de módulos", async () => {
    server.use(http.get("/api/platform/modules/requests/paged", () => HttpResponse.json({}, { status: 500 })),
      http.get("/api/platform/tenants/paged", () => HttpResponse.json(platformTenantsPage([platformTenantRows[0]!], 10))));
    mount(["platform.tenants.read", "platform.modules.read", "platform.modules.manage"]);
    expect(await screen.findByText(platformTenantRows[0]!.name)).toBeVisible();
    expect(await screen.findByText(/Pedidos de módulos/)).toBeVisible();
  });

  it("en pantalla angosta conserva la fecha y la acción de cada pendiente en una lista", async () => {
    const original = globalThis.matchMedia;
    const media = vi.spyOn(globalThis, "matchMedia").mockImplementation((query) =>
      query === "(max-width: 1023px)" ? { ...original(query), matches: true } : original(query));
    try {
      const tenant = platformTenantRows[0]!;
      server.use(http.get("/api/platform/tenants/paged", () => HttpResponse.json(platformTenantsPage([tenant], 100))));
      mount(["platform.tenants.read"]);
      const link = await screen.findByRole("link", { name: "Revisar" });
      expect(link).toHaveAttribute("href", "/plataforma/organizaciones/" + tenant.id);
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
      await waitFor(() => expect(link.closest("li")?.querySelector("time")).toHaveAttribute("datetime", tenant.createdAtUtc));
    } finally { media.mockRestore(); }
  });

  it.each([{ permissions: [] }, { permissions: ["platform.tenants.read"] }, { permissions: ["platform.recoveries.manage"] }])("$permissions consulta sólo las áreas permitidas", async ({ permissions }) => {
    const requests: string[] = [];
    server.use(http.get("/api/platform/scheduled-jobs", () => { requests.push("jobs"); return HttpResponse.error(); }), http.get("/api/platform/stuck-work", () => { requests.push("work"); return HttpResponse.error(); }));
    server.use(http.get("/api/platform/tenants/paged", ({ request }) => { requests.push("organizations"); expect(new URL(request.url).searchParams.get("status")).toBe("PendingApproval"); return HttpResponse.json(platformTenantsPage([platformTenantRows[0]!], 100)); }),
      http.get("/api/platform/recoveries/paged", ({ request }) => { requests.push("recoveries"); expect(new URL(request.url).searchParams.get("status")).toBe("Pending"); return HttpResponse.json(recoveryPage([platformRecoveries[0]!])); }));
    const app = mount(permissions);
    if (!permissions.length) { await waitFor(() => expect(app.container.querySelector("[data-format-loading]")).toBeNull()); expect(screen.queryByRole("region", { name: "Para resolver" })).not.toBeInTheDocument(); expect(requests).toEqual([]); return; }
    expect(await screen.findByRole("link", { name: "Revisar" })).toBeVisible();
    expect(requests).toEqual([permissions[0] === "platform.tenants.read" ? "organizations" : "recoveries"]);
    expect(screen.queryByText(permissions[0] === "platform.tenants.read" ? "Pablo Ortiz" : "Gamma S.A.")).not.toBeInTheDocument();
  });

  it("muestra primero un único aviso con el total y la prioridad del servidor y lo retira al perder el permiso", async () => {
    server.use(...platformJobsHandlers(), http.get("/api/platform/tenants/paged", () => HttpResponse.json(platformTenantsPage([platformTenantRows[0]!], 100))));
    const { client } = mount(["platform.jobs.read", "platform.tenants.read"]);
    const link = await screen.findByRole("link", { name: /Difusiones/ });
    expect(link).toHaveAttribute("href", "/plataforma/trabajos/trabados");
    expect(link).toHaveTextContent("y 6 más requieren atención");
    expect(screen.getAllByRole("row")[2]).toContainElement(link);
    act(() => { client.setQueryData(currentUserQueryKey, { ...platformOperator, effectivePermissions: { platform: ["platform.tenants.read"], organization: [], companies: {} } }); });
    await waitFor(() => expect(link).not.toBeInTheDocument());
    expect(await screen.findByText("Gamma S.A.")).toBeVisible();
  });

  it("un error de Trabajos no oculta las altas y su reintento abre el horario si es lo más urgente", async () => {
    let attempts = 0;
    server.use(...platformJobsHandlers(), http.get("/api/platform/tenants/paged", () => HttpResponse.json(platformTenantsPage([platformTenantRows[0]!], 100))));
    server.use(http.get("/api/platform/stuck-work", () => ++attempts === 1 ? HttpResponse.error() : HttpResponse.json(upToDateWorkFixture)));
    mount(["platform.jobs.read", "platform.tenants.read"]);
    expect(await screen.findByText("No se pudo consultar.")).toBeVisible();
    expect(await screen.findByText("Gamma S.A.")).toBeVisible();
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("link", { name: new RegExp(scheduledJobsFixture.jobs[0]!.name) })).toHaveAttribute("href", "/plataforma/trabajos");
    expect(attempts).toBe(2);
  });

  it("sin trabajos pendientes omite el grupo", async () => {
    server.use(...platformJobsHandlers({ upToDate: true }));
    mount(["platform.jobs.read"]);
    expect(await screen.findByText("Nada para resolver")).toBeVisible();
    expect(screen.queryByText("Trabajos")).toBeNull();
  });

  it("lee una sola página de diez, muestra el total real y conserva la máscara del teléfono", async () => {
    const rows = Array.from({ length: 10 }, (_, index) => ({ ...platformTenantRows[0]!, id: `org-${index}`, name: `Pendiente ${index}` }));
    const pages: number[] = [];
    let recoveryRequests = 0;
    server.use(http.get("/api/platform/tenants/paged", ({ request }) => {
      const query = new URL(request.url).searchParams; const page = Number(query.get("page")); pages.push(page);
      expect(query.get("pageSize")).toBe("10"); expect(query.get("sort")).toBe("-createdAtUtc");
      return HttpResponse.json({ items: rows, page, pageSize: 10, totalCount: 1000, totalPages: 100, hasPrevious: false, hasNext: true } satisfies ApiSchemas["PagedResultOfPlatformTenantResponse"]);
    }), http.get("/api/platform/recoveries/paged", ({ request }) => {
      recoveryRequests++;
      const query = new URL(request.url).searchParams;
      expect(query.get("sort")).toBe("-createdAt"); expect(query.get("page")).toBe("1"); expect(query.get("pageSize")).toBe("10");
      return HttpResponse.json(recoveryPage(Array.from({ length: 10 }, (_, index) => ({ ...platformRecoveries[0]!, id: `recovery-${index}`, previousMethodType: "Phone", previousMethod: "+54 •••• 1234" }))));
    }));
    mount(["platform.tenants.read", "platform.recoveries.manage"]);
    expect(await screen.findByText("Pendiente 9")).toBeVisible();
    expect(pages).toEqual([1]);
    expect(screen.getAllByText("+54 •••• 1234")).toHaveLength(10);
    expect(recoveryRequests).toBe(1);
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(24);
    expect(within(table).getAllByRole("row")[2]).toHaveTextContent("Pendiente 0");
    expect(screen.getByText("1.010")).toBeVisible();
    expect(screen.getByText("1.000")).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver todos" })).toHaveAttribute("href", "/plataforma/organizaciones?status=PendingApproval");
    expect(within(table).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Pendiente", "Estado", "Desde", "Acción"]);
  });

  it("clear cancela una página tardía y no devuelve pendientes de la sesión anterior", async () => {
    let requested = false; let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.get("/api/platform/tenants/paged", async () => { requested = true; await gate; return HttpResponse.json(platformTenantsPage([platformTenantRows[0]!], 100)); }));
    const app = mount(["platform.tenants.read"]);
    await waitFor(() => expect(requested).toBe(true));
    act(() => { app.client.clear(); });
    await act(async () => { release(); await gate; });
    expect(screen.queryByText("Gamma S.A.")).not.toBeInTheDocument();
    expect(app.client.getQueryCache().findAll({ queryKey: ["platform-home"] }).some((query) => query.state.data !== undefined)).toBe(false);
  });

  it("una página inválida muestra error sin publicar filas parciales ni seguir pidiendo", async () => {
    let requests = 0;
    server.use(http.get("/api/platform/tenants/paged", () => { requests++; return HttpResponse.json({ ...platformTenantsPage([platformTenantRows[0]!], 100), hasNext: true }); }));
    mount(["platform.tenants.read"]);
    expect(await screen.findByText("Algo salió mal. Probá de nuevo en un rato.")).toBeVisible();
    expect(screen.queryByText("Gamma S.A.")).not.toBeInTheDocument();
    expect(requests).toBe(1);
  });
});


it("D50 conserva altas cuando falla Recuperaciones y reintenta solo esa fuente", async () => {
  const user = userEvent.setup();
  let reads = 0;
  let retries = 0;
  server.use(http.get("/api/platform/tenants/paged", () => {
    reads++;
    return HttpResponse.json(platformTenantsPage([platformTenantRows[0]!], 100));
  }), http.get("/api/platform/recoveries/paged", () => ++retries === 1
    ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(recoveryPage([]))));
  mount(["platform.tenants.read", "platform.recoveries.manage"]);
  const retry = await screen.findByRole("button", { name: "Reintentar" });
  expect(screen.getByText("Gamma S.A.")).toBeVisible();
  await user.click(retry);
  await waitFor(() => expect(retry).not.toBeInTheDocument());
  expect(reads).toBe(1);
  expect(retries).toBe(2);
});

it("D49 conserva el reintento en el detalle ante un 503", async () => {
  const user = userEvent.setup();
  let reads = 0;
  server.use(http.get("/api/platform/tenants/paged", () => ++reads === 2
    ? new HttpResponse(null, { status: 503 }) : HttpResponse.json(platformTenantsPage([platformTenantRows[0]!], 100))));
  mount(["platform.tenants.read"]);
  await user.click(await screen.findByRole("button", { name: /Gamma/ }));
  const retry = await screen.findByRole("button", { name: "Reintentar" });
  const dialog = screen.getByRole("dialog");
  expect(dialog).toContainElement(retry);
  await user.click(retry);
  expect(await within(dialog).findByRole("link", { name: "Revisar" })).toBeVisible();
  expect(reads).toBe(3);
});

it.each([true, false])("D49 un 403 al abrir el detalle retira solo la fuente revocada mientras se relee la sesión, recuperación %s", async (recovery) => {
  const user = userEvent.setup();
  const tenant = platformTenantRows[0]!;
  const request = platformRecoveries[0]!;
  const permissions = [recovery ? "platform.tenants.read" : "platform.recoveries.manage"];
  const denied = recovery ? request.previousMethod : tenant.name;
  const allowed = recovery ? tenant.name : request.previousMethod;
  let refresh = false;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  server.use(
    http.get("/api/platform/tenants/paged", () => HttpResponse.json(platformTenantsPage([tenant], 100))),
    http.get("/api/platform/recoveries/paged", () => HttpResponse.json(recoveryPage([request]))),
    http.get("/api/me", async () => {
      refresh = true;
      await gate;
      return HttpResponse.json({ ...platformOperator, effectivePermissions: { organization: [], companies: {}, platform: permissions } });
    }),
  );
  const { client } = mount(["platform.tenants.read", "platform.recoveries.manage"]);
  await screen.findByRole("button", { name: allowed });
  const trigger = await screen.findByRole("button", { name: denied });
  server.use(http.get(recovery ? "/api/platform/recoveries/paged" : "/api/platform/tenants/paged",
    () => HttpResponse.json({ code: "Authorization.Forbidden" }, { status: 403 })));
  try {
    await user.click(trigger);
    await waitFor(() => expect(refresh).toBe(true));
    expect(getAccessError()).toBeNull();
    await waitFor(() => expect(trigger).not.toBeInTheDocument());
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: allowed })).toBeVisible();
    expect(screen.getByRole("link", { name: "Revisar" })).toHaveAttribute("href", recovery
      ? "/plataforma/organizaciones/" + tenant.id : "/plataforma/recuperaciones?status=Pending");
    // La otra lista sigue siendo operable aunque la sesión aún no haya recibido los permisos.
    await user.click(screen.getByRole("button", { name: allowed }));
    expect(await within(await screen.findByRole("dialog")).findByRole("link", { name: "Revisar" })).toBeVisible();
  } finally { release(); }
  await waitFor(() => expect(client.getQueryData<MeResponse>(currentUserQueryKey)?.effectivePermissions.platform).toEqual(permissions));
  expect(screen.queryByRole("button", { name: denied })).not.toBeInTheDocument();
  expect(trigger).not.toBeInTheDocument();
  expect(within(screen.getByRole("dialog")).getByRole("link", { name: "Revisar" })).toHaveAttribute("href", recovery
    ? "/plataforma/organizaciones/" + tenant.id : "/plataforma/recuperaciones?status=Pending");
  act(() => { client.setQueryData(currentUserQueryKey, { ...platformOperator, effectivePermissions: { organization: [], companies: {}, platform: [] } }); });
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.queryByRole("link", { name: "Revisar" })).not.toBeInTheDocument();
});

it("D49 vuelve a leer el alta antes de ofrecer revisión y cierra al perder permiso", async () => {
  const user = userEvent.setup();
  let reads = 0;
  server.use(http.get("/api/platform/tenants/paged", () => {
    reads++;
    return HttpResponse.json(platformTenantsPage([platformTenantRows[0]!], 100));
  }));
  const { client } = mount(["platform.tenants.read"]);
  await user.click(await screen.findByRole("button", { name: /Gamma S\.A\./ }));
  const dialog = await screen.findByRole("dialog");
  expect(await within(dialog).findByRole("link", { name: "Revisar" })).toHaveAttribute("href", "/plataforma/organizaciones/" + platformTenantRows[0]!.id);
  expect(reads).toBeGreaterThan(1);
  act(() => { client.setQueryData(currentUserQueryKey, { ...platformOperator, effectivePermissions: { organization: [], companies: {}, platform: [] } }); });
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
});
