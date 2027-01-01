/** Decide las entradas de Soporte según el acceso, la instalación y los permisos actuales. */
import type { ModuleGuard } from "@/shared/modules/types";

/** La lectura de todos los pedidos no habilita el alta y el alta no da acceso a los privados de otros. */
function organizationGuard(...permissions: string[]): ModuleGuard {
  return me => me.access !== "business" ? "forbidden" : !me.features.includes("helpdesk") ? "unavailable"
    : permissions.some(permission => me.effectivePermissions.organization.includes(permission)) ? "allowed" : "forbidden";
}
export const requestAccess = organizationGuard("helpdesk.request");
export const readAllAccess = organizationGuard("helpdesk.readall");
// Determina cuándo releer capacidades. El autor también puede borrar si la ficha lo permite.
export const deleteOthersAccess = organizationGuard("helpdesk.delete");
export const helpdeskAccess = organizationGuard("helpdesk.request", "helpdesk.readall");

function operatorGuard(permission: string, configure = false): ModuleGuard {
  return me => me.access !== "platform" ? "forbidden"
    : !me.moduleCapabilities?.some(item => item.key === "helpdesk" && item.available) ? "unavailable"
    : me.effectivePermissions.platform.includes(permission)
      && (!configure || me.moduleCapabilities.some(item => item.key === "helpdesk" && item.available && item.canConfigure)) ? "allowed" : "forbidden";
}
export const platformHelpdeskAccess = operatorGuard("platform.helpdesk.read");
export const manageDeliveryAccess = operatorGuard("platform.helpdesk.manage");
export const platformSettingsAccess = operatorGuard("platform.settings.manage", true);
