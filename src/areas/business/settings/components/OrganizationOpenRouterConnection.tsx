import { useMemo, useSyncExternalStore, type ReactNode } from "react";
import { useAuth } from "react-oidc-context";
import { requireCurrentProfile, sessionSignal } from "@/auth/sessionScope";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { createRequestUuid } from "@/shared/api/requestUuid";
import { canConnect } from "@/shared/openrouter/connection";

function subscribe(notify: () => void) {
  let selected = sessionSignal();
  // Al cambiar de perfil se reemplaza la señal. Escuchar también la siguiente vuelta.
  const renew = () => {
    selected = sessionSignal();
    selected.addEventListener("abort", renew, { once: true });
    notify();
  };
  selected.addEventListener("abort", renew, { once: true });
  return () => selected.removeEventListener("abort", renew);
}

/** El perfil firmado y la ficha deben coincidir. Al perder acceso se retiran también borrador y comprobante. */
export function OrganizationOpenRouterConnection({ children }: { children: (sessionKey: string) => ReactNode }) {
  const auth = useAuth();
  const profile = auth.user?.profile;
  const { data: me, isError } = useCurrentUser();
  const session = useSyncExternalStore(subscribe, sessionSignal);
  const eligible = !isError && auth.isAuthenticated && profile?.access === "business"
    && canConnect("organization", me) && profile.sub === me.id && !!me.activeTenantId && profile.tenant_id === me.activeTenantId;
  const identity = eligible ? JSON.stringify([me.id, me.activeTenantId]) : null;
  // No exponer identificadores de cuenta ni de sesión en la clave de la consulta compartida.
  const key = useMemo(() => identity && !session.aborted ? createRequestUuid() : null, [identity, session]);
  if (!key) return null;
  try { requireCurrentProfile(profile); } catch { return null; }
  return children(key);
}
