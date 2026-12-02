import type { FormatState } from "@/shared/format/useFormat";

/** Una cantidad en el texto: el plural con el número y la cifra con los separadores de la cultura («1.240 contactos»). */
export const countOf = (format: FormatState, value: number) => ({ count: value, n: format.formatInteger(value) });

/** Formatea un teléfono en E.164 y, si todavía carga o llega sin formato estándar, lo deja tal cual. */
export function formatPhoneOrRaw(format: Pick<FormatState, "isLoading" | "formatPhone">, value: string): string {
  if (format.isLoading) return value;
  try { return format.formatPhone(value); } catch { return value; }
}
