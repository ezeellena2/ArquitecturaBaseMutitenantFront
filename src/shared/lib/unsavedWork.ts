/// Lo que se perdería si la pantalla se va. Lo anota `useUnsavedWork` mientras hay algo sin guardar o sin mandar, y con eso la
/// pantalla se queda al terminar la sesión (`auth/sessionHold.ts`), en un mantenimiento (`auth/useOrganizationReload.ts`) o al
/// publicarse términos nuevos (`auth/legalHold.ts`).
import { useSyncExternalStore } from "react";

const pending = new Set<object>();
const pagePending = new Set<object>();
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

/** Anota algo sin guardar hasta que se llama a lo que devuelve. Si `assistantContext` es `false`, no avisa como borrador de la pantalla de atrás. */
export function keepUnsavedWork(options?: { assistantContext?: boolean }): () => void {
  const work = {};
  pending.add(work);
  if (options?.assistantContext !== false) pagePending.add(work);
  notify();
  return () => {
    const removed = pending.delete(work);
    const removedPage = pagePending.delete(work);
    if (removed || removedPage) notify();
  };
}

export function hasUnsavedWork(): boolean {
  return pending.size > 0;
}

export function hasUnsavedPageWork(): boolean {
  return pagePending.size > 0;
}

/** La persona ya eligió salir sin guardar: el navegador no se lo vuelve a preguntar. */
export function discardUnsavedWork(): void {
  if (pending.size === 0 && pagePending.size === 0) return;
  pending.clear();
  pagePending.clear();
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useHasUnsavedWork(): boolean {
  return useSyncExternalStore(subscribe, hasUnsavedWork, hasUnsavedWork);
}

export function useHasUnsavedPageWork(): boolean {
  return useSyncExternalStore(subscribe, hasUnsavedPageWork, hasUnsavedPageWork);
}
