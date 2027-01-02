/** Las tareas de un módulo pueden pedir confirmación antes de abandonar el perfil, sin depender de ellas en el menú. */
import type { QueryClient } from "@tanstack/react-query";

export interface ProfileSwitch {
  key: string;
  proceed: () => void;
}

type Guard = (change: ProfileSwitch) => void;
const guards = new WeakMap<QueryClient, Set<Guard>>();

/** Con dos tareas abiertas pregunta la última. Al terminar esa, vuelve a preguntar la que sigue pendiente. */
export function guardProfileSwitch(client: QueryClient, guard: Guard) {
  const pending = guards.get(client) ?? new Set<Guard>();
  guards.set(client, pending);
  pending.add(guard);
  return () => { pending.delete(guard); };
}

export function requestProfileSwitch(client: QueryClient, change: ProfileSwitch) {
  const guard = [...guards.get(client) ?? []].at(-1);
  if (guard) guard(change);
  else change.proceed();
}
