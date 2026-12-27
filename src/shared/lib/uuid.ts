const pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Distingue el identificador de un registro de otro valor que puede venir en su lugar, como el `none` de «Sin carpeta». */
export function isUuid(value: string | null | undefined): value is string {
  return typeof value === "string" && pattern.test(value);
}
