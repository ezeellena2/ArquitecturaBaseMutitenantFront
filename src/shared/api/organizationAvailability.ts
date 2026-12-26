/**
 * Una organización en mantenimiento (K1 de E10-H): mientras se mudan sus datos, todo su acceso de empresa responde 503, y al terminar,
 * también la sesión que entró antes. Esos dos errores valen para la app entera y no para un pedido: el cliente HTTP los avisa acá, vengan
 * de una consulta, un guardado, un pedido en crudo o los avisos en vivo, y qué ve la persona lo decide `useOrganizationReload` (auth). Si
 * lo que falla es la base, se dice donde ocurre, como cualquier 5xx.
 */
import { ApiError } from "./ApiError";

const reloadCodes = ["Tenancy.Tenant.Maintenance", "Tenancy.Tenant.ReloadRequired"] as const;

export type OrganizationReloadCode = (typeof reloadCodes)[number];

const codes: ReadonlySet<string | undefined> = new Set([...reloadCodes, "Tenancy.Tenant.DataUnavailable"]);

/** Uno de los tres 503 de la organización: nunca es «Algo salió mal» ni el texto propio de una pantalla (`apiErrorMessage`). */
export function isOrganizationAvailabilityError(error: unknown): error is ApiError {
  return error instanceof ApiError && codes.has(error.code);
}

export interface OrganizationReload {
  readonly code: OrganizationReloadCode;
  readonly organizationId: string;
  readonly organizationName: string;
}

/** De qué organización habla uno de esos dos errores, o `null` si es otro. */
export function organizationReload(error: unknown): OrganizationReload | null {
  if (!(error instanceof ApiError)) return null;
  const code = reloadCodes.find((known) => known === error.code);
  const { tenantId, organizationName } = error.problem;
  return code && typeof tenantId === "string" && typeof organizationName === "string"
    ? { code, organizationId: tenantId, organizationName } : null;
}

let current: string | null | undefined;

/** En qué organización o espacio personal está la persona, o `null` en Plataforma. Entrega cómo salir. Lo dice `useOrganizationReload`. */
export function enterOrganization(id: string | null): () => void {
  current = id;
  return () => { current = undefined; };
}

/** Si el error es de una organización en la que la persona ya no está: respondió tarde, y no se dice en ningún lado. */
export function isFromAnotherOrganization(error: unknown): boolean {
  return current !== undefined && error instanceof ApiError && typeof error.problem.tenantId === "string" && error.problem.tenantId !== current;
}

/**
 * Lo mismo que responde el back cuando el mantenimiento terminó y la sesión entró antes, si lo descubre el front: la persona
 * volvió a ingresar con algo sin guardar en la pantalla (`AuthProvider`).
 */
export function organizationReloadRequired(tenantId: string, organizationName: string): ApiError {
  return new ApiError(503, { code: "Tenancy.Tenant.ReloadRequired", tenantId, organizationName });
}

type Listener = (reload: OrganizationReload, error: ApiError) => void;
const listeners = new Set<Listener>();

/** Avisa si es uno de esos dos, de la organización en la que está la persona. No cambia el error ni decide qué se ve. */
export function announceOrganizationReload(error: ApiError): void {
  const reload = organizationReload(error);
  if (reload && !isFromAnotherOrganization(error)) for (const listener of listeners) listener(reload, error);
}

export function listenForOrganizationReload(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
