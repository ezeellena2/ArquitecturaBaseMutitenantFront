import { useAuth } from "react-oidc-context";
import { Navigate, Outlet, useLocation } from "react-router";
import { useIsRecoveringSession } from "./sessionRecoveryStatus";
import { sessionExpiredNotice } from "./sessionExpiredNotice";
import { SessionStatusPage } from "./SessionStatusPage";
import { recoveryAccess } from "./recoveryAccess";
import { loginPathOf } from "@/tenancy/access";

/**
 * Sin sesión, manda a la puerta de ingreso del acceso que pedía la dirección, y al entrar se vuelve ahí. Mientras la sesión se
 * recupera al recargar, espera: todavía no se sabe si hay una.
 */
export function ProtectedRoute() {
  const auth = useAuth();
  const location = useLocation();
  const recovering = useIsRecoveringSession();

  if (recovering && !auth.isAuthenticated) return <SessionStatusPage status="starting" />;
  if (auth.isLoading && !auth.user) return null;
  if (!auth.isAuthenticated) {
    if (auth.user?.expired) sessionExpiredNotice.remember();
    const loginPath = loginPathOf(recoveryAccess(location.pathname, undefined, location.search));
    const returnUrl = location.pathname + location.search;
    return <Navigate to={`${loginPath}?${new URLSearchParams({ returnUrl })}`} replace />;
  }

  return <Outlet />;
}
