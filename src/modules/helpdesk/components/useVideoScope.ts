/** Mantiene un único acceso autorizado durante toda la selección, carga o reproducción. */
import { useContext, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { AuthContext } from "react-oidc-context";
import { requireCurrentProfile, sessionSignal } from "@/auth/sessionScope";

// El puente instala la sesión en layout. No leer el archivo antes de suscribirse ni renovar la
// identidad de una selección cuando se vuelve a la organización original.
function videoScope(profile: Parameters<typeof requireCurrentProfile>[0], access: AbortSignal) {
  let scope: AbortSignal | undefined;
  function subscribe(notify: () => void) {
    if (!profile) return () => {};
    try { requireCurrentProfile(profile); } catch { return () => {}; }
    scope ??= AbortSignal.any([sessionSignal(), access]);
    const current = scope;
    current.addEventListener("abort", notify);
    return () => current.removeEventListener("abort", notify);
  }
  return { subscribe, read: () => scope?.aborted ? null : scope };
}

export function useVideoScope(access: AbortSignal, onDiscard?: () => void) {
  const profile = useContext(AuthContext)?.user?.profile;
  const [source] = useState(() => videoScope(profile, access));
  const scope = useSyncExternalStore(source.subscribe, source.read);
  const discarded = useRef(false);
  useLayoutEffect(() => {
    if (scope !== null || discarded.current) return;
    discarded.current = true;
    onDiscard?.();
  }, [scope, onDiscard]);
  return scope;
}
