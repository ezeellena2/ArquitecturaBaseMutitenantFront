/** Identidad generada por el cliente que viaja en un pedido a la API. */
export function createRequestUuid(): string {
  return globalThis.crypto.randomUUID();
}
