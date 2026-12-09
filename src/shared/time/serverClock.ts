import { parseUtcInstant } from "./parseUtcInstant";

const dayMs = 86_400_000;
let anchor: { serverMs: number; elapsedMs: number } | undefined;

/** Duraciones locales: independientes de los ajustes de fecha del dispositivo. */
export function monotonicNow(): number { return performance.now(); }

/** HTTP Date se origina en la API. Nunca se usa la fecha del dispositivo después de sincronizar. */
export function synchronizeServerClock(httpDate: string | null): void {
  if (!httpDate) return;
  const serverMs = Date.parse(httpDate);
  const elapsedMs = monotonicNow();
  if (!Number.isFinite(serverMs) || (anchor && serverMs <= anchor.serverMs + Math.max(0, elapsedMs - anchor.elapsedMs))) return;
  anchor = { serverMs, elapsedMs };
}

export function resetServerClock(): void { anchor = undefined; }

/** Antes de la primera respuesta sólo se dispone del reloj local; los datos remotos llegan ya sincronizados. */
export function now(): number {
  return anchor ? anchor.serverMs + Math.max(0, monotonicNow() - anchor.elapsedMs) : Date.now();
}

/** Ahora, en UTC con `Z`, del mismo reloj: la fecha de lo que anuncia el front por su cuenta (la versión nueva). */
export function nowUtc(): string { return new Date(now()).toISOString(); }

/** Vencimiento estimado cuando la persona elige un plazo en días. */
export function utcAfterDays(days: number): string { return new Date(now() + days * dayMs).toISOString(); }

export function isPast(utcInstant: string): boolean { return parseUtcInstant(utcInstant).getTime() <= now(); }

/** «En N días», redondeado como el tablero de invitación; el último medio día dice «Hoy». */
export function daysUntil(utcInstant: string): number {
  return Math.max(0, Math.round((parseUtcInstant(utcInstant).getTime() - now()) / dayMs));
}
