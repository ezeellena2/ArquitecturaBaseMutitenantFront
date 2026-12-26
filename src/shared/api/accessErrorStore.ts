import { useSyncExternalStore } from "react";
import type { ApiError } from "./ApiError";
import { organizationReload } from "./organizationAvailability";

// El rechazo que le saca la pantalla a toda la app: sin permiso, organización suspendida o en mantenimiento. Vive fuera de React
// porque lo publican las cachés de consultas y envíos; lo muestra `AppShell`.
let accessError: ApiError | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

export function publishAccessError(error: ApiError): void {
  // La organización en mantenimiento tapa cualquier otro rechazo: una pantalla con varios pedidos recibe los dos.
  if (organizationReload(accessError) && !organizationReload(error)) return;
  accessError = error;
  notify();
}

export function clearAccessError(): void {
  accessError = null;
  notify();
}

export function getAccessError(): ApiError | null {
  return accessError;
}

export function useAccessError(): ApiError | null {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, getAccessError);
}
