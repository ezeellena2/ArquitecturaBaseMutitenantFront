// Una visita al listado comparte los cambios de filtros, búsqueda, orden y página mientras navega.
import { useCallback, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { useLocation, useNavigate, type Location } from "react-router";
import { sessionSignal } from "@/auth/sessionScope";

// La ubicación es el objeto de esa visita, no la ruta ni una clave que pueda repetir otro router.
const pending = new WeakMap<Location, { session: AbortSignal; params: URLSearchParams }>();

function onSessionChange(notify: () => void) {
  const signal = sessionSignal();
  signal.addEventListener("abort", notify);
  return () => signal.removeEventListener("abort", notify);
}

/// Combina los cambios de la misma visita incluso antes de que React confirme la dirección.
/// Reemplaza la entrada para que volver no recorra cada tecla de búsqueda.
export function useQueryUpdate() {
  const location = useLocation();
  const navigate = useNavigate();
  const session = useSyncExternalStore(onSessionChange, sessionSignal);
  const current = useRef<Location | null>(null);
  useLayoutEffect(() => {
    current.current = location;
    return () => { current.current = null; };
  }, [location]);

  return useCallback((changes: Record<string, string | undefined>) => {
    if (session.aborted || location !== current.current) return;
    const previous = pending.get(location);
    const params = new URLSearchParams(previous?.session === session ? previous.params : location.search);
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || value === "") params.delete(key);
      else params.set(key, value);
    }

    const writing = { session, params };
    pending.set(location, writing);
    // Al terminar o cancelar una navegación anterior puede haber otra todavía en curso.
    const release = () => {
      if (pending.get(location) === writing) pending.delete(location);
    };
    const listOrigin = location.state?.listOrigin;
    try {
      const done = navigate("?" + params.toString(), { replace: true, state: listOrigin ? { listOrigin } : undefined });
      if (done) void done.then(release, release);
      else queueMicrotask(release);
    } catch (error) {
      release();
      throw error;
    }
  }, [location, navigate, session]);
}
