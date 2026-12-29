/** Compone las rutas de cada acceso con sus guardas de sesión, permisos y carga diferida. */
import { lazy, Suspense, type ComponentType } from "react";
import type { LazyRouteFunction, RouteObject } from "react-router";
import { Outlet } from "react-router";
import { SessionRecovery } from "@/auth/SessionRecovery";
import { ProtectedRoute } from "@/auth/ProtectedRoute";
import { LegalAcceptanceGate } from "@/auth/LegalAcceptanceGate";
import { AccessRoute } from "@/auth/AccessRoute";
import { LazyBusinessLayout, LazyPersonalLayout, LazyPlatformLayout } from "@/layouts/lazyLayouts";
import { SiteLayout } from "@/layouts/SiteLayout";
import { AppErrorPage } from "@/layouts/AppErrorBoundary";
import { BrandProvider } from "@/layouts/BrandProvider";
import { AppShell } from "@/layouts/AppShell";
import { businessRoutes } from "@/layouts/navigation/business";
import { notificationsPath, platformNotificationsPath } from "@/layouts/notifications/paths";
import { platformNavigation, platformOrganizationsRoute, platformRoutes } from "@/layouts/navigation/platform";
import type { AppRoute } from "@/layouts/navigation/types";
import { BusinessHomeRoute, FramedNotFoundRoute, HomeRoute, NotFoundRoute, PersonalHomeRoute, PlatformHomeRoute } from "./RouteViews";
import { RequirePermission } from "./RequirePermission";
import { homeOf, loginPathOf } from "@/tenancy/access";
import { siteOfHost } from "@/tenancy/publicSite";
import { moduleComposition } from "./moduleComposition";
import { ModuleRoutePage } from "@/shared/modules/ModuleRegistry";
import { PageLoading } from "@/shared/ui/PageLoading";
import type { ModuleRegistration } from "@/shared/modules/types";
import type { Access } from "@/tenancy/access";

export function createModulePageRoutes(access: Access, modules: readonly ModuleRegistration[] = moduleComposition): RouteObject[] {
  return modules.flatMap((module) => module.routes.filter((route) => route.access === access)
    .map((route) => ({ path: route.path, element: <ModuleRoutePage moduleId={module.id} path={route.path} />, errorElement: <AppErrorPage /> })));
}

function lazyAccountPage<TModule>(load: () => Promise<TModule>, page: (module: TModule) => ComponentType): LazyRouteFunction<RouteObject> {
  return async () => {
    const [loaded, { AccountLayout }] = await Promise.all([load(), import("@/layouts/AccountLayout")]);
    const Page = page(loaded);
    return { Component: () => <AccountLayout><Page /></AccountLayout> };
  };
}

/// La pantalla de una ruta, que se carga recién al entrar.
function lazyPage<TModule>(load: () => Promise<TModule>, page: (module: TModule) => ComponentType): LazyRouteFunction<RouteObject> {
  return async () => ({ Component: page(await load()) });
}

/// La pantalla de una ruta del marco (Organización y Plataforma), que se carga recién al entrar. Mientras llega su código,
/// el marco muestra su banda con el título como bloque de carga y tres barras (`PageLoading`, 160): la pantalla no queda
/// en blanco ni salta cuando llega.
function lazyFramedPage<TModule>(load: () => Promise<TModule>, page: (module: TModule) => ComponentType): LazyRouteFunction<RouteObject> {
  const Loaded = lazy(async () => ({ default: page(await load()) }));
  function Component() {
    return <Suspense fallback={<PageLoading />}><Loaded /></Suspense>;
  }
  return async () => ({ Component });
}

// La pantalla de cada ruta del manifiesto de la organización (salvo el Inicio, que se carga con el marco). El permiso,
// el módulo y el camino salen del manifiesto: acá no se repiten.
const businessPages: Record<Exclude<keyof typeof businessRoutes, "home">, LazyRouteFunction<RouteObject>> = {
  users: lazyFramedPage(() => import("@/areas/business/users/pages/UsersPage"), (page) => page.UsersPage),
  user: lazyFramedPage(() => import("@/areas/business/users/pages/UserDetailPage"), (page) => page.UserDetailPage),
  roles: lazyFramedPage(() => import("@/areas/business/roles/pages/RolesPage"), (page) => page.RolesPage),
  newRole: lazyFramedPage(() => import("@/areas/business/roles/pages/RoleEditorPage"), (page) => () => <page.RoleEditorPage mode="create" />),
  role: lazyFramedPage(() => import("@/areas/business/roles/pages/RoleEditorPage"), (page) => () => <page.RoleEditorPage mode="edit" />),
  companies: lazyFramedPage(() => import("@/areas/business/companies/pages/CompaniesPage"), (page) => page.CompaniesPage),
  company: lazyFramedPage(() => import("@/areas/business/companies/pages/CompanyDetailPage"), (page) => page.CompanyDetailPage),
  settings: lazyFramedPage(() => import("@/areas/business/settings/pages/SettingsPage"), (page) => page.SettingsPage),
  brand: lazyFramedPage(() => import("@/areas/business/brand/pages/BrandPage"), (page) => page.BrandPage),
  modules: lazyFramedPage(() => import("@/areas/business/modules/pages/ModulesPage"), (page) => page.ModulesPage),
  publicPage: lazyFramedPage(() => import("@/areas/business/public-page/pages/PublicPagePage"), (page) => page.PublicPagePage),
  audit: lazyFramedPage(() => import("@/areas/business/audit/pages/AuditPage"), (page) => page.AuditPage),
};

const businessPageRoutes: RouteObject[] = (Object.keys(businessPages) as (keyof typeof businessPages)[]).map((name) => {
  const route: AppRoute = businessRoutes[name];
  return { element: <RequirePermission permission={route.permission} companyPermission={route.companyPermission} feature={route.feature} moduleOrganizationSettings={route.moduleOrganizationSettings} />, children: [
    { path: route.path, lazy: businessPages[name], errorElement: <AppErrorPage /> },
  ] };
});

export type PlatformPages = Partial<Record<keyof typeof platformRoutes, LazyRouteFunction<RouteObject>>>;

// Las páginas se suman en T21–T23: una entrada del manifiesto sola no monta una pantalla futura.
export const platformPages: PlatformPages = {
  organizations: lazyFramedPage(() => import("@/areas/platform/tenants/pages/OrganizationsPage"), (page) => page.OrganizationsPage),
  organization: lazyFramedPage(() => import("@/areas/platform/tenants/pages/OrganizationPage"), (page) => page.OrganizationPage),
  accounts: lazyFramedPage(() => import("@/areas/platform/accounts/pages/AccountsPage"), (page) => page.AccountsPage),
  account: lazyFramedPage(() => import("@/areas/platform/accounts/pages/AccountPage"), (page) => page.AccountPage),
  recoveries: lazyFramedPage(() => import("@/areas/platform/recoveries/pages/RecoveriesPage"), (page) => page.RecoveriesPage),
  moduleCatalog: lazyFramedPage(() => import("@/areas/platform/modules/pages/CatalogPage"), (page) => page.CatalogPage),
  moduleRequests: lazyFramedPage(() => import("@/areas/platform/modules/pages/RequestsPage"), (page) => page.RequestsPage),
  legal: lazyFramedPage(() => import("@/areas/platform/legal/pages/LegalDocumentsPage"), (page) => page.LegalDocumentsPage),
  newLegal: lazyFramedPage(() => import("@/areas/platform/legal/pages/PublishLegalVersionPage"), (page) => page.PublishLegalVersionPage),
  audit: lazyFramedPage(() => import("@/areas/platform/audit/pages/SecurityAuditPage"), (page) => page.SecurityAuditPage),
  settings: lazyFramedPage(() => import("@/areas/platform/settings/pages/PlatformSettingsPage"), (page) => page.PlatformSettingsPage),
  jobs: lazyFramedPage(() => import("@/areas/platform/jobs/pages/JobsPage"), (page) => page.JobsPage),
  stuckWork: lazyFramedPage(() => import("@/areas/platform/jobs/pages/StuckWorkPage"), (page) => page.StuckWorkPage),
  technicalWork: lazyFramedPage(() => import("@/areas/platform/jobs/pages/TechnicalWorkPage"), (page) => page.TechnicalWorkPage),
};

/// Monta sólo las páginas disponibles, con el permiso del manifiesto. El inicio elige Gestión y luego Administración.
export function createPlatformPageRoutes(pages: PlatformPages): RouteObject[] {
  const names = (Object.keys(pages) as (keyof typeof platformRoutes)[]).filter((name) => pages[name]);
  const availablePaths = new Set(names.map((name) => platformRoutes[name].path));
  const availableRoutes = [...(platformNavigation.management?.links ?? []), ...(platformNavigation.administration?.links ?? [])]
    .filter((route) => names.length === 0 || availablePaths.has(route.path));
  const pageRoutes = names.filter((name) => name !== "organizations").map((name): RouteObject => {
    const route = platformRoutes[name];
    return { element: <RequirePermission platformPermission={route.platformPermission} />, children: [
      { path: route.path, lazy: pages[name], errorElement: <AppErrorPage /> },
    ] };
  });
  return [
    { element: <PlatformHomeRoute availableRoutes={availableRoutes} pendingPages={names.length === 0} />, children: [
      { index: true, ...(pages.organizations ? { lazy: pages.organizations } : { element: <Outlet /> }), errorElement: <AppErrorPage /> },
    ] },
    ...pageRoutes,
    ...(pages.organizations ? [{ element: <RequirePermission platformPermission={platformOrganizationsRoute.platformPermission} />, children: [
      { path: platformOrganizationsRoute.path, lazy: pages.organizations, errorElement: <AppErrorPage /> },
    ] }] : []),
  ];
}

export const routes: RouteObject[] = [
  { element: <BrandProvider><AppShell /></BrandProvider>, errorElement: <AppErrorPage />, children: [
  { path: "/login", lazy: lazyPage(() => import("@/areas/public/auth/pages/LoginPage"), (page) => () => <page.LoginPage access="consumer" />), errorElement: <AppErrorPage /> },
  { path: loginPathOf("business"), lazy: lazyPage(() => import("@/areas/public/auth/pages/LoginPage"), (page) => () => <page.LoginPage access="business" />), errorElement: <AppErrorPage /> },
  { path: "/registro", lazy: lazyPage(() => import("@/areas/public/auth/pages/SignupPage"), (page) => page.SignupPage), errorElement: <AppErrorPage /> },
  { path: "/recuperar", lazy: lazyPage(() => import("@/areas/public/auth/pages/RecoverAccountPage"), (page) => page.RecoverAccountPage), errorElement: <AppErrorPage /> },
  { path: "/registro/empresa", lazy: lazyPage(() => import("@/areas/public/auth/pages/BusinessSignupPage"), (page) => page.BusinessSignupPage), errorElement: <AppErrorPage /> },
  { path: "/invitacion", lazy: lazyPage(() => import("@/areas/public/auth/pages/InvitationPage"), (page) => page.InvitationPage), errorElement: <AppErrorPage /> },
  { path: "/auth/callback", lazy: lazyPage(() => import("@/areas/public/auth/pages/CallbackPage"), (page) => page.CallbackPage), errorElement: <AppErrorPage /> },
  { path: "/empresas", lazy: lazyPage(() => import("@/areas/public/site/pages/DirectoryPage"), (page) => page.DirectoryPage), errorElement: <AppErrorPage /> },
  { path: "/terminos", lazy: lazyPage(() => import("@/areas/public/legal/pages/LegalDocumentPage"), (page) => () => <SiteLayout variant="legal"><page.LegalDocumentPage kind="terms" /></SiteLayout>), errorElement: <AppErrorPage /> },
  { path: "/privacidad", lazy: lazyPage(() => import("@/areas/public/legal/pages/LegalDocumentPage"), (page) => () => <SiteLayout variant="legal"><page.LegalDocumentPage kind="privacy" /></SiteLayout>), errorElement: <AppErrorPage /> },
  { element: <SessionRecovery />, children: [
    { path: "/", element: <HomeRoute />, errorElement: <AppErrorPage />, children: [
      { element: <ProtectedRoute />, children: [{ element: <LegalAcceptanceGate />, children: [
        { element: <AccessRoute access="consumer" />, children: [
          { index: true, element: <LazyPersonalLayout><PersonalHomeRoute /></LazyPersonalLayout> },
        ] },
      ] }] },
    ] },
    { element: <ProtectedRoute />, children: [
      { path: "/aceptar-terminos", lazy: lazyPage(() => import("@/areas/public/legal/pages/AcceptTermsPage"), (page) => page.AcceptTermsPage), errorElement: <AppErrorPage /> },
      { element: <LegalAcceptanceGate />, children: [
      { element: <AccessRoute access="consumer" />, children: [
        { element: <LazyPersonalLayout />, children: createModulePageRoutes("consumer") },
      ] },
      { path: "/cuenta", lazy: lazyAccountPage(() => import("@/areas/personal/account/pages/AccountPage"), (page) => page.AccountPage), errorElement: <AppErrorPage /> },
      // Tableros M-Mas-Personal y M-WA-Menu: la pestaña «Más» del teléfono, en cualquiera de los accesos.
      { path: "/mas", lazy: lazyAccountPage(() => import("@/layouts/MorePage"), (page) => page.MorePage), errorElement: <AppErrorPage /> },
      // Tableros M-Campana y M-Campana-Personal: «Avisos», adonde lleva la campana del teléfono, como «Más».
      { path: notificationsPath, lazy: lazyAccountPage(() => import("@/layouts/notifications/NotificationsPage"), (page) => page.NotificationsPage), errorElement: <AppErrorPage /> },
      { element: <AccessRoute access="business" />, children: [
        { path: homeOf("business"), element: <LazyBusinessLayout />, children: [
          { index: true, element: <BusinessHomeRoute /> },
          ...businessPageRoutes,
          ...createModulePageRoutes("business"),
        ] },
      ] },
      { element: <AccessRoute access="platform" />, children: [
        { path: homeOf("platform"), element: <LazyPlatformLayout />, children: [
          ...createPlatformPageRoutes(platformPages),
          ...createModulePageRoutes("platform"),
          { path: platformNavigation.moreTo, lazy: lazyPage(() => import("@/layouts/MorePage"), (page) => page.MorePage), errorElement: <AppErrorPage /> },
          // Tablero M-Campana-Plat: «Avisos» de Plataforma, como su «Más».
          { path: platformNotificationsPath, lazy: lazyPage(() => import("@/layouts/notifications/NotificationsPage"), (page) => page.NotificationsPage), errorElement: <AppErrorPage /> },
        ] },
      ] },
      ] },
    ] },
    { path: "*", element: <NotFoundRoute />, errorElement: <AppErrorPage />, children: [
      { element: <LegalAcceptanceGate />, children: [
        { path: "*", element: <FramedNotFoundRoute /> },
      ] },
    ] },
  ] },
  ] },
];

export interface HostPages {
  directory?: LazyRouteFunction<RouteObject>;
  storefront?: LazyRouteFunction<RouteObject>;
}

const unavailablePage = lazyPage(
  () => import("@/areas/storefront/site/pages/StorefrontUnavailablePage"), (page) => page.StorefrontUnavailablePage,
);

const storefrontPage = lazyPage(
  () => import("@/areas/storefront/site/pages/PublicPage"), (page) => page.PublicPage,
);

/** El árbol principal exportado mantiene los recorridos y tests anteriores; T13 puede aportar su lazy. */
export function createMainSiteRoutes(pages: HostPages = {}): RouteObject[] {
  if (!pages.directory) return routes;
  return routes.map((route) => route.index ? route : ({ ...route, children: route.children?.map((child) => child.path === "/empresas"
    ? { path: child.path, lazy: pages.directory, errorElement: child.errorElement }
    : child) }));
}

/** La página publicada va en la raíz; las demás rutas mantienen No disponible, AppShell y recuperación. */
export function createStorefrontRoutes(page: LazyRouteFunction<RouteObject> = storefrontPage): RouteObject[] {
  return [{ element: <AppShell />, errorElement: <AppErrorPage />, children: [
    { path: "/auth/callback", lazy: lazyPage(() => import("@/areas/public/auth/pages/CallbackPage"), (module) => module.CallbackPage), errorElement: <AppErrorPage /> },
    { element: <SessionRecovery />, children: [
      { path: "/", lazy: page, errorElement: <AppErrorPage /> },
      { path: "*", lazy: unavailablePage, errorElement: <AppErrorPage /> },
    ] },
  ] }];
}

/** Un host desconocido nunca monta ingreso, callback ni rutas privadas. */
export function routesForHost(host: string, pages: HostPages = {}): RouteObject[] {
  const site = siteOfHost(host);
  if (site.kind === "main") return createMainSiteRoutes(pages);
  if (site.kind === "storefront") return createStorefrontRoutes(pages.storefront);
  return [{ element: <AppShell />, errorElement: <AppErrorPage />, children: [
    { path: "*", lazy: unavailablePage, errorElement: <AppErrorPage /> },
  ] }];
}
