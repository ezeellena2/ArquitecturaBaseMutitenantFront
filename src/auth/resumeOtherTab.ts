/// Este ingreso es para seguir en otra pestaña, que quedó esperando con algo sin guardar (`sessionHold.ts`). Se recuerda en esta
/// pestaña hasta ingresar: el retorno de Google con un error y el cambio de puerta no conservan los parámetros.
const storageKey = "arquitecturabasemt.resumeOtherTab";

export function rememberResumeOtherTab(): void {
  try { globalThis.sessionStorage.setItem(storageKey, "1"); } catch { /* Sin almacenamiento, sigue en esta pestaña. */ }
}

export function carriedResumeOtherTab(): boolean {
  try { return globalThis.sessionStorage.getItem(storageKey) === "1"; } catch { return false; }
}

export function forgetResumeOtherTab(): void {
  try { globalThis.sessionStorage.removeItem(storageKey); } catch { /* Sin marca para quitar. */ }
}
