/// Lo que se perdería si la pantalla se va. Lo anota `useUnsavedWork` mientras hay algo sin guardar o sin mandar, y con eso la
/// pantalla se queda al terminar la sesión (`auth/sessionHold.ts`), en un mantenimiento (`auth/useOrganizationReload.ts`) o al
/// publicarse términos nuevos (`auth/legalHold.ts`).
import { useSyncExternalStore } from "react";

const pending = new Set<object>();
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

/** Anota algo sin guardar hasta que se llama a lo que devuelve. */
export function keepUnsavedWork(): () => void {
  const work = {};
  pending.add(work);
  notify();
  return () => {
    if (pending.delete(work)) notify();
  };
}

export function hasUnsavedWork(): boolean {
  return pending.size > 0;
}

/** La persona ya eligió salir sin guardar: el navegador no se lo vuelve a preguntar. */
export function discardUnsavedWork(): void {
  if (pending.size === 0) return;
  pending.clear();
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useHasUnsavedWork(): boolean {
  return useSyncExternalStore(subscribe, hasUnsavedWork, hasUnsavedWork);
}
