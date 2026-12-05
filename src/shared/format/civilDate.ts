/**
 * Cuentas sobre fechas civiles (`yyyy-MM-dd`), sin zona ni hora: los períodos del tablero de respuestas (E15), que llegan
 * ya en la zona de quien mira. Van acá porque `new Date` no sale de `shared/format` ni de `shared/time`.
 */

function civilUtc(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error("La fecha civil no es válida.");
  const [year, month, day] = match.slice(1).map(Number);
  // setUTCFullYear y no Date.UTC, que lleva los años 0 a 99 al siglo XX.
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) {
    throw new Error("La fecha civil no es válida.");
  }
  return date;
}

function civilText(date: Date): string {
  const pad = (value: number, length = 2) => String(value).padStart(length, "0");
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** La fecha civil `days` días después (o antes, si es negativo). */
export function addCivilDays(value: string, days: number): string {
  const date = civilUtc(value);
  date.setUTCDate(date.getUTCDate() + days);
  return civilText(date);
}

/** El día de la semana de una fecha civil, como ISO 8601: 1 es el lunes y 7 el domingo. */
export function civilWeekday(value: string): number {
  return civilUtc(value).getUTCDay() || 7;
}
