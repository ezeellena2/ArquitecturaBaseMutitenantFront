import { useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "react-oidc-context";
import { Outlet, useLocation } from "react-router";
import { SessionRecoveryContext } from "./sessionRecoveryStatus";
import { recoveryAccess, recoveryOrganization } from "./recoveryAccess";
import type { Access } from "@/tenancy/access";
import { siteOfHost } from "@/tenancy/publicSite";
import { PublicSiteHostContext } from "@/tenancy/usePublicSite";

export function SessionRecovery() {
  const auth = useAuth();
  const location = useLocation();
  const host = useContext(PublicSiteHostContext) ?? globalThis.location.host;
  const [isRecovering, setIsRecovering] = useState(() => !auth.user);
  const hasStarted = useRef(false);

  useEffect(() => {
    if (!isRecovering || hasStarted.current) return;
    hasStarted.current = true;
    const access = recoveryAccess(location.pathname, host);
    const tenant = recoveryOrganization(access);
    const recover = (extraQueryParams: { access: Access; tenant?: string }) => auth
      .signinSilent({ ...(siteOfHost(host).kind === "storefront" ? { forceIframeAuth: true } : {}), extraQueryParams })
      .catch(() => null);
    // Si la organización de la pestaña ya no se puede abrir (la quitaron, entró otra cuenta), la elige el servidor.
    void recover(tenant ? { access, tenant } : { access })
      .then((user) => user ?? (tenant ? recover({ access }) : null))
      .finally(() => setIsRecovering(false));
  }, [auth, host, isRecovering, location.pathname]);

  return <SessionRecoveryContext.Provider value={isRecovering}><Outlet /></SessionRecoveryContext.Provider>;
}
