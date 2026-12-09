import { useContext, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AuthContext } from "react-oidc-context";
import { watchLiveNotices } from "@/shared/api/liveNotices";
import { parseAccess } from "@/tenancy/access";

export function useLiveNotices(enabled: boolean): void {
  const client = useQueryClient();
  const auth = useContext(AuthContext);
  const profile = auth?.user?.profile;
  const access = parseAccess(profile?.access);
  const tenantId = typeof profile?.tenant_id === "string" ? profile.tenant_id : null;
  const userId = profile?.sub;
  const authenticated = auth?.isAuthenticated === true;
  useEffect(() => {
    if (!enabled || !authenticated || !access || !userId || (access === "business" && !tenantId)) return;
    return watchLiveNotices(client, { access, tenantId, userId });
  }, [enabled, authenticated, access, tenantId, userId, client]);
}
