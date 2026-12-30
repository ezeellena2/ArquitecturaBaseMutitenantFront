import { render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, describe, expect, it } from "vitest";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { createMemoryRouter, RouterProvider } from "react-router";
import type { LazyRouteFunction, RouteObject } from "react-router";
import { routes, createPlatformPageRoutes, platformPages, type PlatformPages } from "./routes";
import { AppProviders } from "./providers";
import { createQueryClient } from "@/shared/api/queryClient";
import { fixtureAuth } from "@/test/mocks/authContext";
import type { MeResponse } from "@/shared/api/types";
import { currentUsers, platformOperator } from "@/test/mocks/currentUsers";
import { meHandlerFor } from "@/test/mocks/handlers";
import { platformOrganizationsRoute, platformRoutes } from "@/layouts/navigation/platform";
import { PlatformLayout } from "@/layouts/PlatformLayout";
import { ProtectedRoute } from "@/auth/ProtectedRoute";
import { AccessRoute } from "@/auth/AccessRoute";
import { LegalAcceptanceGate } from "@/auth/LegalAcceptanceGate";
import { businessRoutes } from "@/layouts/navigation/business";
import type { AppRoute } from "@/layouts/navigation/types";

// El import pesado se completa antes del recorrido que verifica la guarda, también en Windows bajo carga.
beforeAll(async () => { await import("@/areas/business/companies/pages/CompaniesPage"); });

describe("rutas de ingreso 3a", () => {
  it("declara la portada privada con ProtectedRoute y AccessRoute consumer", () => {
    const app = routes[0];
    const recovery = app.children?.find((route) => route.children?.some((child) => child.path === "/"));
    const home = recovery?.children?.find((route) => route.path === "/");
    const protectedHome = home?.children?.[0];
    const legalGate = protectedHome?.children?.[0];
    const consumerHome = legalGate?.children?.[0];

    expect(protectedHome?.element).toMatchObject({ type: ProtectedRoute });
    expect(legalGate?.element).toMatchObject({ type: LegalAcceptanceGate });
    expect(consumerHome?.element).toMatchObject({ type: AccessRoute, props: { access: "consumer" } });
    expect(consumerHome?.children?.[0]?.index).toBe(true);
  });

  it("/ con persona autenticada muestra el inicio personal; /org muestra el de empresa", async () => {
    const personal = renderRouteWithProviders("/", { as: "consumer-empty" });
    expect(await screen.findByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page");
    const main = within(screen.getByRole("main"));
    expect(await main.findByRole("heading", { level: 1, name: "Inicio" })).toBeVisible();
    expect(main.getByRole("link", { name: /Mi cuenta/ })).toHaveAttribute("href", "/cuenta");
    personal.unmount();

    renderRouteWithProviders("/org", { as: "business-admin" });
    expect(await screen.findByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Administración" })).toBeVisible();
    // Tablero Inicio-Org: la banda «Inicio» con la organización (ADR 0040).
    expect(await within(screen.getByRole("main")).findByRole("heading", { level: 1, name: "Inicio" })).toBeVisible();
  });

  it.each([
    ["visual-unavailable-suspended", "Beta S.R.L. está suspendida"],
    ["visual-unavailable-pending", "Estamos revisando Grupo Delta"],
    ["visual-unavailable-closed", "Beta S.R.L. está cerrada"],
  ] as const)("/org muestra el estado real %s leído de /api/me aunque ninguna otra consulta falle", async (as, title) => {
    renderRouteWithProviders("/org", { as });
    expect(await screen.findByRole("heading", { name: title })).toBeVisible();
    expect(screen.queryByRole("complementary", { name: "Navegación principal" })).not.toBeInTheDocument();
  });

  // F7: un link del otro acceso ofrece entrar con ese acceso, en su misma ruta; el inicio personal no es un link y lleva
  // con replace al inicio del acceso activo.
  it("un link del otro acceso ofrece entrar, y el inicio personal corrige con replace hacia el inicio de la empresa", async () => {
    const consumer = renderRouteWithProviders("/org", { as: "consumer-with-organizations" });
    expect(await screen.findByRole("heading", { level: 1, name: "Este link es de Empresa A" })).toBeVisible();
    expect(consumer.router.state.location.pathname).toBe("/org");
    consumer.unmount();

    const business = renderRouteWithProviders("/", { as: "business-admin" });
    await waitFor(() => expect(business.router.state.location.pathname).toBe("/org"));
  });

  it("monta portada, registro y páginas legales como rutas públicas", async () => {
    const landing = renderRouteWithProviders("/");
    expect(await screen.findByRole("heading", { name: /Para vos y para tu empresa/i })).toBeVisible();
    expect(screen.getByRole("link", { name: "Términos" })).toHaveAttribute("href", "/terminos");
    landing.unmount();

    const signup = renderRouteWithProviders("/registro");
    expect(await screen.findByRole("heading", { name: "Creá tu cuenta" })).toBeVisible();
    signup.unmount();

    server.use(http.get("/api/legal/terms", () => HttpResponse.json({ id: "terms", kind: "Terms", version: 1, effectiveAtUtc: "2026-09-01T15:00:00Z", culture: "es-AR", text: "Texto vigente" })));
    const legal = renderRouteWithProviders("/terminos");
    expect(await screen.findByRole("heading", { name: "Términos y condiciones" })).toBeVisible();
    legal.unmount();
  });

  it("/auth/callback muestra el inicio de sesión mientras carga y sin sesión reemplaza la ruta por la portada", async () => {
    const router = createMemoryRouter(routes, { initialEntries: ["/auth/callback"] });
    const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
    const anonymous = {
      ...fixtureAuth("consumer-empty"),
      isAuthenticated: false,
      user: undefined,
      signinSilent: async () => { throw new Error("login_required"); },
    };
    const app = (isLoading: boolean) => (
      <AppProviders client={client} authContext={{ ...anonymous, isLoading }}>
        <RouterProvider router={router} />
      </AppProviders>
    );

    const view = render(app(true));
    expect(await screen.findByRole("heading", { name: "Iniciando sesión…" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/auth/callback");

    view.rerender(app(false));
    expect(await screen.findByRole("heading", { name: /Para vos y para tu empresa/i })).toBeVisible();
    expect(router.state.location.pathname).toBe("/");
    expect(router.state.historyAction).toBe("REPLACE");
    expect(screen.queryByRole("heading", { name: "Iniciando sesión…" })).not.toBeInTheDocument();
  });

  it("Módulos abre con solo lectura y sin ningún módulo habilitado", async () => {
    const me = { ...currentUsers["business-no-permissions"], permissions: ["modules.read"],
      effectivePermissions: { platform: [], organization: ["modules.read"], companies: {} } };
    server.use(http.get("/api/organization/modules", () => HttpResponse.json([])));
    renderRouteWithProviders("/org/modulos", { as: "business-admin", me });
    expect(await screen.findByRole("heading", { level: 1, name: "Módulos" })).toBeVisible();
    expect(await screen.findByText("Todavía no hay módulos para sumar")).toBeVisible();
    expect(screen.getByText("Cuando Plataforma ofrezca uno, lo vas a ver acá.")).toBeVisible();
  });

  // F5 y 290: el permiso de cada ruta se declara una vez, en el manifiesto, y lo aplica la ruta: sin él, «No tenés permiso.»
  // en su misma URL dentro de la organización, con el nombre de su opción en la banda.
  it.each(Object.entries<AppRoute>(businessRoutes).filter(([, route]) => route.permission !== undefined))(
    "la ruta %s pide el permiso de su manifiesto: sin él, «No tenés permiso.» dentro de la organización", async (_name, route) => {
      const target = route.path.replaceAll(/:\w+/g, "x");
      const view = renderRouteWithProviders(target, { as: "business-no-permissions" });

      expect((await screen.findByText("No tenés permiso.")).closest("[role='status']")).not.toBeNull();
      expect(view.router.state.location.pathname).toBe(target);
      expect(screen.getByRole("complementary", { name: "Navegación principal" })).toBeVisible();
      expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/org");
    });

  it("retira /sin-permiso (responde 404) y monta la 404 dentro del marco con «Volver al inicio» (290)", async () => {
    const legacy = renderRouteWithProviders("/sin-permiso", { as: "business-admin" });
    expect(await screen.findByRole("heading", { level: 1, name: "No encontramos esta página" })).toBeVisible();
    expect(screen.getByRole("complementary", { name: "Navegación principal" })).toBeVisible();
    expect(within(screen.getByRole("complementary", { name: "Navegación principal" })).getByText("Empresa A")).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/org");
    legacy.unmount();

    renderRouteWithProviders("/no-existe", { as: "business-admin" });
    expect(await screen.findByRole("heading", { level: 1, name: "No encontramos esta página" })).toBeVisible();
    expect(screen.getByRole("complementary", { name: "Navegación principal" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/org");
  });

  it("en una ruta inexistente sin sesión, la 404 lleva la marca, el ingreso y el pie públicos", async () => {
    renderRouteWithProviders("/no-existe");
    expect(await screen.findByRole("heading", { level: 1, name: "No encontramos esta página" })).toBeVisible();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Ingresar" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Términos" })).toBeVisible();
  });

  it("en una ruta inexistente con sesión y términos pendientes, redirige a /aceptar-terminos antes de montar el marco con la campana", async () => {
    let notificationReads = 0;
    server.use(
      http.get("/api/me", () => HttpResponse.json({
        ...currentUsers["consumer-empty"],
        pendingLegalDocuments: [{ id: "privacy-v3", kind: "Privacy", version: 3 }],
      } satisfies MeResponse)),
      http.get("/api/notifications", () => {
        notificationReads += 1;
        return HttpResponse.json({ items: [], unreadCount: 0 });
      }),
      http.get("/api/legal/privacy", () => HttpResponse.json({
        id: "privacy-v3", kind: "Privacy", version: 3, effectiveAtUtc: "2026-10-11T03:00:00Z", culture: "es-AR", text: "Política",
      })),
    );
    const router = createMemoryRouter(routes, { initialEntries: ["/ruta-que-no-existe"] });
    const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
    render(<AppProviders client={client} authContext={fixtureAuth("consumer-empty")}><RouterProvider router={router} /></AppProviders>);

    await waitFor(() => expect(router.state.location.pathname).toBe("/aceptar-terminos"));
    expect(notificationReads).toBe(0);
  });
});

// Las pantallas reales se agregan en T21–T23. Estas páginas sólo existen en el router de prueba para comprobar el marco.
const testPages = Object.keys(platformRoutes).reduce((pages, key) => {
  const name = key as keyof typeof platformRoutes;
  pages[name] = async () => ({ Component: () => <h1>{name}</h1> });
  return pages;
}, {} as Record<keyof typeof platformRoutes, LazyRouteFunction<RouteObject>>);

function platformRouter(path: string, pages: PlatformPages = testPages, account: MeResponse = platformOperator, production = false) {
  const router = createMemoryRouter(production ? routes : [{ path: "/plataforma", element: <PlatformLayout />, children: createPlatformPageRoutes(pages) }], { initialEntries: [path] });
  server.use(meHandlerFor(account));
  const queryClient = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
  return { router, ...render(<AppProviders client={queryClient} authContext={fixtureAuth("platform-operator")}><RouterProvider router={router} /></AppProviders>) };
}

describe("las rutas del marco de Plataforma", () => {
  it("T23d monta Configuración junto a Organizaciones, Cuentas, Recuperaciones, Módulos, Legales, Auditoría y Trabajos lazy", async () => {
    expect(Object.keys(platformPages)).toEqual(["organizations", "organization", "accounts", "account", "recoveries", "moduleCatalog", "moduleRequests", "legal", "newLegal", "audit", "settings", "jobs", "stuckWork", "technicalWork"]);
    const available = createPlatformPageRoutes(platformPages);
    expect(available).toHaveLength(15);
    expect(available[14].children?.[0]).toMatchObject({ path: platformOrganizationsRoute.path, lazy: platformPages.organizations });
    expect(available[0].children?.[0]).toMatchObject({ index: true, lazy: platformPages.organizations });
    const page = platformPages.organizations;
    expect(typeof page).toBe("function");
    if (typeof page === "function") expect(await page()).toHaveProperty("Component");
    expect(available[1].children?.[0]).toMatchObject({ path: platformRoutes.organization.path, lazy: platformPages.organization });
    const detail = platformPages.organization;
    expect(typeof detail).toBe("function");
    if (typeof detail === "function") expect(await detail()).toHaveProperty("Component");
    expect(available[2].children?.[0]).toMatchObject({ path: platformRoutes.accounts.path, lazy: platformPages.accounts });
    const accounts = platformPages.accounts;
    expect(typeof accounts).toBe("function");
    if (typeof accounts === "function") expect(await accounts()).toHaveProperty("Component");
    expect(available[3].children?.[0]).toMatchObject({ path: platformRoutes.account.path, lazy: platformPages.account });
    const account = platformPages.account;
    expect(typeof account).toBe("function");
    if (typeof account === "function") expect(await account()).toHaveProperty("Component");
    expect(available[4].children?.[0]).toMatchObject({ path: platformRoutes.recoveries.path, lazy: platformPages.recoveries });
    const recoveries = platformPages.recoveries;
    expect(typeof recoveries).toBe("function");
    if (typeof recoveries === "function") expect(await recoveries()).toHaveProperty("Component");
    for (const [index, name] of [[5, "moduleCatalog"], [6, "moduleRequests"], [7, "legal"], [8, "newLegal"], [9, "audit"], [10, "settings"], [11, "jobs"], [12, "stuckWork"], [13, "technicalWork"]] as const) {
      expect(available[index].children?.[0]).toMatchObject({ path: platformRoutes[name].path, lazy: platformPages[name] });
      const page = platformPages[name];
      expect(typeof page).toBe("function");
      if (typeof page === "function") expect(await page()).toHaveProperty("Component");
    }
  });
  it("cada destino declara el permiso del contrato de Plataforma", () => {
    expect(Object.fromEntries(Object.values(platformRoutes).map((route) => [route.path, route.platformPermission]))).toEqual({
      "/plataforma": "platform.tenants.read",
      "/plataforma/organizaciones/:id": "platform.tenants.read",
      "/plataforma/cuentas": "platform.accounts.read",
      "/plataforma/cuentas/:id": "platform.accounts.read",
      "/plataforma/recuperaciones": "platform.recoveries.manage",
      "/plataforma/modulos": "platform.modules.read",
      "/plataforma/modulos/pedidos": "platform.modules.read",
      "/plataforma/legales": "platform.legal.manage",
      "/plataforma/legales/nueva": "platform.legal.manage",
      "/plataforma/auditoria": "platform.audit.read",
      "/plataforma/trabajos": "platform.jobs.read",
      "/plataforma/trabajos/trabados": "platform.jobs.read",
      "/plataforma/trabajos/tecnico": "platform.jobs.read",
      "/plataforma/configuracion": "platform.settings.read",
    });
  });
  it("el inicio real sin permisos muestra Sin permiso dentro del marco", async () => {
    platformRouter("/plataforma", {}, { ...platformOperator, effectivePermissions: { platform: [], organization: [], companies: {} } }, true);
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(screen.getByRole("complementary", { name: "Navegación principal" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Volver al inicio" })).not.toBeInTheDocument();
  });
  it("no monta pantallas que todavía no existen", () => {
    const pending = createPlatformPageRoutes({});
    expect(pending).toHaveLength(1);
    expect(pending[0].children).toMatchObject([{ index: true }]);
    expect(pending[0].children?.some((route) => route.lazy || route.path)).toBe(false);
    const paths = createPlatformPageRoutes(platformPages).flatMap((route) => route.children ?? []).filter((route) => route.path).map((route) => route.path);
    expect(paths).toEqual([...Object.keys(platformPages).filter((name) => name !== "organizations")
      .map((name) => platformRoutes[name as keyof typeof platformRoutes].path), platformOrganizationsRoute.path]);
  });

  it("mientras no existen páginas, un operador autorizado conserva sólo el Outlet del marco", async () => {
    platformRouter("/plataforma", {});
    expect(await screen.findByRole("button", { name: "Gestión" })).toBeVisible();
    expect(screen.getByRole("main")).toBeEmptyDOMElement();
  });

  it.each(Object.entries<AppRoute>(platformRoutes))("la ruta %s exige el permiso de su manifiesto", async (_name, route) => {
    platformRouter(route.path.replaceAll(/:\w+/g, "x"), testPages, { ...platformOperator, permissions: [], effectivePermissions: { platform: [], organization: [], companies: {} } });
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(screen.getByRole("complementary", { name: "Navegación principal" })).toBeVisible();
  });

  it("Publicar versión nueva exige legal.manage, aunque se pueda leer cuentas", async () => {
    platformRouter("/plataforma/legales/nueva", testPages, currentUsers["platform-operator-reader"]);
    expect(platformRoutes.newLegal.platformPermission).toBe("platform.legal.manage");
    expect(await screen.findByRole("heading", { level: 1, name: "Documentos legales" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver a Documentos legales" })).toHaveAttribute("href", "/plataforma/legales");
    expect(screen.getByRole("status")).toHaveTextContent("No tenés permiso.");
  });

  it("sin tenants.read, Inicio lleva a la primera pantalla permitida disponible", async () => {
    const { router } = platformRouter("/plataforma", { accounts: testPages.accounts, audit: testPages.audit },
      { ...platformOperator, effectivePermissions: { platform: ["platform.accounts.read", "platform.audit.read"], organization: [], companies: {} } });
    expect(await screen.findByRole("heading", { name: "accounts" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/plataforma/cuentas");
    expect(router.state.historyAction).toBe("REPLACE");
  });

  it("sin ninguna pantalla permitida, Inicio muestra Sin permiso", async () => {
    platformRouter("/plataforma", testPages, { ...platformOperator, effectivePermissions: { platform: ["platform.operators.manage"], organization: [], companies: {} } });
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
  });
});
