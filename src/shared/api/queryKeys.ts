// Las pantallas y los avisos en vivo usan las mismas claves para actualizar solo las consultas afectadas.
export const currentUserQueryKey = ["current-user"] as const;
export const notificationsQueryKey = ["notifications"] as const;
/** Inicio de la organización (ADR 0040): sus tarjetas y «Para resolver». */
export const homeQueryKey = ["organization-home"] as const;
/** Cada operador ve solo sus grupos autorizados en «Para resolver». */
export const platformPendingQueryKey = (userId: string | undefined, area: "organizations" | "recoveries" | "modules") => ["platform-home", userId, "pending", area] as const;
