const storageKey = "arquitecturabasemt.sessionExpired";

export function rememberExpiredSessionNotice(): void {
  try { globalThis.sessionStorage.setItem(storageKey, "1"); } catch { /* Sin almacenamiento disponible. */ }
}

/** Si hay que decirlo. Se lee al dibujar y se olvida después, en un efecto: React puede descartar ese dibujo mientras llegan los textos. */
export function carriedExpiredSessionNotice(): boolean {
  try { return globalThis.sessionStorage.getItem(storageKey) === "1"; } catch { return false; }
}

export function forgetExpiredSessionNotice(): void {
  try { globalThis.sessionStorage.removeItem(storageKey); } catch { /* Sin marca para quitar. */ }
}
