import { useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "react-oidc-context";
import { Outlet, useLocation } from "react-router";
import { SessionRecoveryContext } from "./sessionRecoveryStatus";
import { recoveryAccess, recoveryOrganization } from "./recoveryAccess";
import { siteOfHost } from "@/tenancy/publicSite";
import { PublicSiteHostContext } from "@/tenancy/usePublicSite";

/// La sesión no se guarda en el navegador: al recargar se pide de nuevo, con el acceso y la organización que tenía la pestaña, y
/// recién ahí se decide qué ruta mostrar.
export function SessionRecovery() {
  const auth = useAuth();
  const location = useLocation();
  const host = useContext(PublicSiteHostContext) ?? globalThis.location.host;
  const [isRecovering, setIsRecovering] = useState(() => !auth.user);
  const hasStarted = useRef(false);

  useEffect(() => {
    if (!isRecovering || hasStarted.current) return;
    hasStarted.current = true;
    const access = recoveryAccess(location.pathname, host, location.search);
    // Si la organización de la pestaña ya no se puede abrir (la quitaron, entró otra cuenta), la elige el servidor.
    const recover = (tenant?: string): Promise<unknown> => auth
      .signinSilent({ ...(siteOfHost(host).kind === "storefront" ? { forceIframeAuth: true } : {}), extraQueryParams: tenant ? { access, tenant } : { access } })
      .catch(() => null)
      .then((user) => user ?? (tenant ? recover() : null));
    void recover(recoveryOrganization(access)).finally(() => setIsRecovering(false));
  }, [auth, host, isRecovering, location.pathname, location.search]);

  return <SessionRecoveryContext.Provider value={isRecovering}><Outlet /></SessionRecoveryContext.Provider>;
}
