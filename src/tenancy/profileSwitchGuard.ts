/** Las tareas de un módulo pueden pedir confirmación antes de abandonar el perfil, sin depender de ellas en el menú. */
import type { QueryClient } from "@tanstack/react-query";

export interface ProfileSwitch {
  key: string;
  proceed: () => void;
}

type Guard = (change: ProfileSwitch) => void;
const guards = new WeakMap<QueryClient, Guard>();

export function guardProfileSwitch(client: QueryClient, guard: Guard) {
  guards.set(client, guard);
  return () => { if (guards.get(client) === guard) guards.delete(client); };
}

export function requestProfileSwitch(client: QueryClient, change: ProfileSwitch) {
  const guard = guards.get(client);
  if (guard) guard(change);
  else change.proceed();
}
