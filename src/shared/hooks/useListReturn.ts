import { useEffect, useRef } from "react";
import { useLocation } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import type { MeResponse } from "@/shared/api/types";

interface ListOrigin {
  account: string;
  organization?: string | null;
  access: MeResponse["access"];
  path: string;
  search: string;
  id: string;
  parent?: ListOrigin;
}

function sameAccess(origin: ListOrigin | undefined, me: MeResponse | undefined): origin is ListOrigin {
  return Boolean(me && origin && origin.account === me.id && origin.organization === me.activeTenantId && origin.access === me.access);
}

export function focusIdentity(id: string, index = 0) {
  const rows = Array.from(document.querySelectorAll<HTMLButtonElement>("button[data-detail-id]"));
  const next = rows.find((button) => button.dataset.detailId === id) ?? rows[Math.min(Math.max(0, index), rows.length - 1)];
  (next ?? document.querySelector<HTMLInputElement>('input[type="search"]') ?? document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]'))?.focus();
}

/** El foco espera la respuesta de la página real. Un cambio de filtro no vuelve a robarlo. */
export function useListOrigin(ready: boolean) {
  const { data: me } = useCurrentUser();
  const { key, pathname, search, state } = useLocation();
  const restored = useRef<string | null>(null);
  const target = state?.focusOrigin as ListOrigin | undefined;
  useEffect(() => {
    if (ready && restored.current !== key && sameAccess(target, me) && target.path === pathname) {
      restored.current = key;
      focusIdentity(target.id);
    }
  }, [key, me, pathname, ready, target]);
  return (id: string) => {
    const parent = state?.listOrigin as ListOrigin | undefined;
    return { listOrigin: me ? {
      account: me.id, organization: me.activeTenantId, access: me.access, path: pathname, search, id,
      parent: sameAccess(parent, me) ? { ...parent, parent: undefined } : undefined,
    } : undefined };
  };
}

/** El área fija la ruta de regreso. El historial solo aporta el estado del listado de ese acceso. */
export function useListReturn(path: string) {
  const { data: me } = useCurrentUser();
  const { state } = useLocation();
  const origin = state?.listOrigin as ListOrigin | undefined;
  const [pathname, defaults] = path.split("?");
  if (!sameAccess(origin, me) || origin.path !== pathname || typeof origin.search !== "string") {
    return { to: path, state: undefined };
  }
  const search = new URLSearchParams(origin.search);
  for (const [key, value] of new URLSearchParams(defaults)) search.set(key, value);
  const parent = sameAccess(origin.parent, me) ? origin.parent : undefined;
  return { to: pathname + (search.size ? "?" + search.toString() : ""), state: { focusOrigin: origin, listOrigin: parent } };
}
