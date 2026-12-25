import { lazy, Suspense } from "react";
import { useAuth } from "react-oidc-context";
import { Navigate, Outlet } from "react-router";
import { useIsRecoveringSession } from "@/auth/sessionRecoveryStatus";
import { useIsSigningOut } from "@/auth/signOutStatus";
import { SessionStatusPage } from "@/auth/SessionStatusPage";
import { ForbiddenPage } from "@/areas/public/errors/pages/ForbiddenPage";
import { NotFoundPage } from "@/areas/public/errors/pages/NotFoundPage";
import { LandingPage } from "@/areas/public/site/pages/LandingPage";
import { LazyBusinessLayout, LazyPersonalLayout, LazyPlatformLayout } from "@/layouts/lazyLayouts";
import { SiteLayout } from "@/layouts/SiteLayout";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { usePermissions } from "@/auth/usePermissions";
import type { AppRoute } from "@/layouts/navigation/types";
import { canOpen } from "@/layouts/navigation/visible";
import { homeOf, parseAccess } from "@/tenancy/access";
import { useModuleHome } from "@/shared/modules/useModules";
import { PageLoading } from "@/shared/ui/PageLoading";
import { useNavigation } from "@/layouts/navigation/useNavigation";
import { useAppChrome } from "@/shared/ui/app/AppChrome";

const LazyPlatformHomePage = lazy(() =>
  import("@/areas/platform/home/pages/PlatformHomePage").then((module) => ({ default: module.PlatformHomePage })),
);
const LazyBusinessHomePage = lazy(() =>
  import("@/areas/business/home/pages/BusinessHomePage").then((module) => ({ default: module.BusinessHomePage })),
);
const LazyPersonalHomePage = lazy(() =>
  import("@/areas/personal/home/pages/PersonalHomePage").then((module) => ({ default: module.PersonalHomePage })),
);

export function BusinessHomeRoute() {
  return <Suspense fallback={<PageLoading />}><LazyBusinessHomePage /></Suspense>;
}

export function PersonalHomeRoute() {
  return <Suspense fallback={<PageLoading />}><LazyPersonalHomePage /></Suspense>;
}

export function HomeRoute() {
  const auth = useAuth();
  const recovering = useIsRecoveringSession();
  const signingOut = useIsSigningOut();
  if (signingOut) return <SessionStatusPage status="closing" />;
  if ((recovering || auth.isLoading) && !auth.user) return <SessionStatusPage status="starting" />;
  if (!auth.isAuthenticated) return <SiteLayout><LandingPage /></SiteLayout>;
  return <Outlet />;
}

/// Organizaciones es el inicio; un operador sin ese permiso entra a la primera pantalla permitida disponible.
export function PlatformHomeRoute({ availableRoutes, pendingPages }: { availableRoutes: readonly AppRoute[]; pendingPages: boolean }) {
  const { data: me } = useCurrentUser();
  const permissions = usePermissions();
  const moduleHome = useModuleHome("platform");
  const navigation = useNavigation("platform");
  const { phone } = useAppChrome();
  if (!me) return null;
  if (moduleHome && phone) {
    const firstSection = navigation.bottomSections?.find((section) => canOpen(section.link, permissions));
    if (firstSection && firstSection.link.path !== homeOf("platform")) return <Navigate to={firstSection.link.path} replace />;
  }
  if (moduleHome) return <Suspense fallback={<PageLoading />}><LazyPlatformHomePage /></Suspense>;
  const first = availableRoutes.find((route) => canOpen(route, permissions));
  if (!first) return <ForbiddenPage homePath={homeOf("platform")} />;
  // Antes de T21–T23 sólo existe el marco: se conserva su Outlet, sin navegar a una pantalla aún inexistente.
  return pendingPages || first.path === homeOf("platform") ? <Outlet /> : <Navigate to={first.path} replace />;
}

/// Un enlace roto sin sesión: con el logo, la puerta de ingreso y el pie de las páginas públicas.
function PublicNotFound() {
  return <SiteLayout variant="legal"><NotFoundPage homePath={homeOf("consumer")} standalone /></SiteLayout>;
}

export function NotFoundRoute() {
  const auth = useAuth();
  const access = auth.isAuthenticated ? parseAccess(auth.user?.profile.access) : null;
  if (!access) return <PublicNotFound />;
  return <Outlet />;
}

export function FramedNotFoundRoute() {
  const auth = useAuth();
  const access = auth.isAuthenticated ? parseAccess(auth.user?.profile.access) : null;
  if (access === "business") return <LazyBusinessLayout><NotFoundPage homePath={homeOf("business")} /></LazyBusinessLayout>;
  if (access === "platform") return <LazyPlatformLayout><NotFoundPage homePath={homeOf("platform")} /></LazyPlatformLayout>;
  if (access === "consumer") return <LazyPersonalLayout><NotFoundPage homePath={homeOf("consumer")} /></LazyPersonalLayout>;
  return <PublicNotFound />;
}
