/** Normaliza el código de un color escrito en la pantalla o recibido en una propuesta. */
export function readColorCode(input: string): string | undefined {
  const hex = input.trim().replace(/^#/, "").toUpperCase();
  return /^[0-9A-F]{6}$/.test(hex) ? "#" + hex : undefined;
}
