import { permissionsOf } from "@/auth/usePermissions";
import type { TFunction } from "i18next";
import type { NotificationItem } from "@/shared/api/types";
import type { ModuleNotificationKind } from "@/shared/modules/types";

type NamedKind = "organizationPending" | "recoveryRequested";

/** El aviso con el nombre que trae en `params.name`; sin él, el mismo aviso sin nombre. */
function named(item: NotificationItem, t: TFunction, kind: NamedKind): string {
  const name = item.params.name;
  return typeof name === "string" && name.trim() !== ""
    ? t(`notifications:kinds.${kind}`, { name: name.trim() })
    : t(`notifications:kinds.${kind}Unnamed`);
}

/**
 * Los avisos del núcleo se leen en el idioma de quien mira.
 * - `moduleRequested`: organización, dirección y módulo.
 * - `personalLoginMethod`: ninguna;
 * - `organizationPending`: `name`, la organización que espera aprobación («Gamma S.A. espera aprobación»);
 * - `recoveryRequested`: `name`, la persona que pidió recuperar su cuenta («Pablo Ortiz pidió recuperar su cuenta»).
 */
export const coreNotificationKinds: readonly ModuleNotificationKind[] = [
  { kind: "personalLoginMethod", guard: (me) => me.access === "platform" ? "forbidden" : "allowed",
    describe: (_item, t) => ({ text: t("notifications:kinds.personalLoginMethod"), tone: "waiting" }) },
  { kind: "organizationPending",
    guard: (me) => me.access === "platform" && permissionsOf(me).canPlatform("platform.tenants.read") ? "allowed" : "forbidden",
    describe: (item, t) => ({ text: named(item, t, "organizationPending"), tone: "waiting" }) },
  { kind: "moduleRequested",
    guard: (me) => me.access === "platform" && permissionsOf(me).canPlatform("platform.modules.manage") ? "allowed" : "forbidden",
    describe: ({ params: { organization, slug, module } }, t) => ({
      text: organization && slug && module ? t("notifications:kinds.moduleRequested", { organization, slug, module })
        : t("notifications:kinds.moduleRequestedUnnamed"), tone: "waiting",
    }) },
  { kind: "recoveryRequested",
    guard: (me) => me.access === "platform" && permissionsOf(me).canPlatform("platform.recoveries.manage") ? "allowed" : "forbidden",
    describe: (item, t) => ({ text: named(item, t, "recoveryRequested"), tone: "waiting" }) },
];
