import type { MeResponse } from "@/shared/api/types";

type AuthoringPermission = "forms.manage" | "formcatalogs.manage";

/** El registro consulta los permisos al iniciar la aplicación, antes de cargar las pantallas de autoría. */
export function canStartAuthoring(me: MeResponse, permission?: AuthoringPermission): boolean {
  const granted = me.effectivePermissions.organization;
  return me.access === "business" && me.features.includes("forms") && me.features.includes("assistant")
    && granted.includes("assistant.use")
    && (permission ? granted.includes(permission) : granted.includes("forms.manage") || granted.includes("formcatalogs.manage"));
}
