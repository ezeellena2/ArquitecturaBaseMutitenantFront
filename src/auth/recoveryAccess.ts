import { accessOfPath, parseAccess, type Access } from "@/tenancy/access";
import { siteOfHost } from "@/tenancy/publicSite";

const key = "arquitecturabasemt.last-access";

/** Lo que la pestaña va a pedir al recargar: su acceso y, en empresa, el id de su organización («business:<id>»). */
export function rememberRecoveryAccess(value: unknown, organizationId?: unknown) {
  const access = parseAccess(value);
  if (!access) return;
  const organization = access === "business" && typeof organizationId === "string" ? `:${organizationId}` : "";
  try { globalThis.sessionStorage?.setItem(key, access + organization); } catch { /* La ruta explícita sigue funcionando. */ }
}

/** El acceso y la organización que tenía la pestaña. Sin almacenamiento, nada: puerta personal. */
function remembered(): (string | undefined)[] {
  try { return globalThis.sessionStorage?.getItem(key)?.split(":") ?? []; } catch { return []; }
}

/** Preferencia para pedir una sesión nueva. La autorización sigue en los claims emitidos por el backend. */
export function recoveryAccess(path: string, host = globalThis.location.host, search = ""): Access {
  // El host público no toma el acceso privado guardado: siempre recupera Personal, sin crearlo en silencio.
  if (siteOfHost(host).kind === "storefront") return "consumer";
  // La cuenta y los términos valen en cualquier acceso: se pide el de la dirección, si lo trae, o el que tenía la sesión.
  return accessOfPath(path) ?? parseAccess(new URLSearchParams(search).get("access")) ?? parseAccess(remembered()[0]) ?? "consumer";
}

/**
 * La organización que tenía esta pestaña: sin pedirla, el servidor elige la última que se usó, quizás en otra. Solo al recargar o
 * volver atrás: quien llega de otro sitio, como la página pública, acaba de elegir una.
 */
export function recoveryOrganization(access: Access): string | undefined {
  const arrival = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
  return access === "business" && arrival?.type !== "navigate" ? remembered()[1] : undefined;
}
