import { useCallback, useEffect, useRef, useState } from "react";
import { focusIdentity } from "./useListReturn";
import { useCurrentUser } from "@/auth/useCurrentUser";

export interface Selection {
  id: string;
  index: number;
  trigger: HTMLElement | null;
  scope: string;
}

/** El área aporta empresa, pestaña y permisos que condicionan el detalle. */
export function useQuickDetail(scope: string, refreshing: boolean) {
  const { data: me } = useCurrentUser();
  const access = JSON.stringify([me?.id, me?.activeTenantId, me?.access, scope]);
  const [current, setCurrent] = useState<Selection | null>(null);
  const pending = useRef<Selection | null>(null);
  const [reloaded, setReloaded] = useState<Selection | null>(null);
  const close = useCallback((reload?: Promise<unknown>) => {
    setCurrent(null);
    if (!reload || !current) return;
    pending.current = current;
    const done = () => { if (pending.current === current) setReloaded(current); };
    void reload.then(done, done);
  }, [current]);
  // El diálogo se desmonta antes de que termine la relectura. La lista devuelve
  // el foco una sola vez, ya sin inert, si nadie eligió otro destino.
  useEffect(() => {
    const row = pending.current;
    if (!row) return;
    const sameList = !current && row.scope === access;
    if (sameList && (row !== reloaded || refreshing)) return;
    pending.current = null;
    if (sameList && document.activeElement === document.body) focusIdentity(row.id, row.index);
  }, [access, current, refreshing, reloaded]);
  const open = useCallback((id: string, trigger: HTMLElement | null, index = 0) => {
    setCurrent({ id, trigger, index, scope: access });
  }, [access]);
  if (current && current.scope !== access) setCurrent(null);
  return { selection: current?.scope === access ? current : null, open, close };
}
