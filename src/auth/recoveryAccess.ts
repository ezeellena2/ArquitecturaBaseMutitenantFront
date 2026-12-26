import { accessOfPath, parseAccess, type Access } from "@/tenancy/access";
import { siteOfHost } from "@/tenancy/publicSite";

const key = "arquitecturabasemt.last-access";
export function rememberRecoveryAccess(value: unknown) {
  const access = parseAccess(value);
  if (!access) return;
  try { globalThis.sessionStorage?.setItem(key, access); } catch { /* La ruta explícita sigue funcionando. */ }
}
/** Preferencia para pedir una sesión nueva. La autorización sigue en los claims emitidos por el backend. */
export function recoveryAccess(path: string, host = globalThis.location.host, search = ""): Access {
  // El host público no toma el acceso privado guardado: siempre recupera Personal, sin crearlo en silencio.
  if (siteOfHost(host).kind === "storefront") return "consumer";
  const [pathname, pathSearch = ""] = path.split("?", 2);
  const fromPath = accessOfPath(pathname);
  if (fromPath) return fromPath;
  const query = search || pathSearch;
  const fromSearch = query ? parseAccess(new URLSearchParams(query).get("access")) : null;
  if (fromSearch) return fromSearch;
  // La cuenta y los términos valen en cualquier acceso: se pide el que tenía la sesión.
  try { const previous = parseAccess(globalThis.sessionStorage?.getItem(key)); if (previous) return previous; } catch { /* Sin almacenamiento, puerta personal. */ }
  return "consumer";
}
