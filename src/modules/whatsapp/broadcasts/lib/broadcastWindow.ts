import { parseUtcInstant } from "@/shared/time/parseUtcInstant";
import { nowUtc } from "@/shared/time/serverClock";

/** Las horas de Plataforma son tiempo transcurrido, incluso si cambia la hora local en el medio. */
export function broadcastWindow(start: string | null, until: string | null, hours: number | undefined, current = nowUtc()) {
  const limit = parseUtcInstant(start ?? current);
  const at = limit.getTime();
  if (hours !== undefined) limit.setTime(at + hours * 3_600_000);
  const maximum = hours === undefined ? null : limit.toISOString();
  const end = until ?? maximum;
  const stop = until ? parseUtcInstant(until).getTime() : null;
  const error = start && at <= parseUtcInstant(current).getTime() ? "start"
    : stop !== null && (stop <= at || (maximum && stop > limit.getTime())) ? "end" : null;
  return { end, maximum, error } as const;
}
