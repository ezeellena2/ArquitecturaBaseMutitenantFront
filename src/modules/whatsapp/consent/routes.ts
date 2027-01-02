/** Lo que el permiso del Asistente por WhatsApp suma a la app: sus dos pantallas, la caja de Mi cuenta y la pestaña del usuario. */
import { lazy } from "react";
import type { ModuleGuard, ModuleRoute, ModuleUserDetailTab } from "@/shared/modules/types";
import { personalGuard, whatsappFeature } from "../access";
import { memberConsentQuery, type MemberConsent } from "./api";
import { organizationConsentRoute, personalConsentPath } from "./paths";

const OrganizationConsent = lazy(() => import("./pages/OrganizationConsentPage").then((module) => ({ default: module.OrganizationConsentPage })));
const PersonalConsent = lazy(() => import("./pages/PersonalConsentPage").then((module) => ({ default: module.PersonalConsentPage })));
const MemberConsentTab = lazy(() => import("./components/MemberConsentTab").then((module) => ({ default: module.MemberConsentTab })));
export const AccountConsentSection = lazy(() => import("./components/AccountConsentSection").then((module) => ({ default: module.AccountConsentSection })));

/** Los dos módulos prendidos y el permiso de usar el Asistente. Si además está ofrecido, lo dice el servidor. */
const ownConsentGuard: ModuleGuard = (me) => me.access !== "business" ? "forbidden"
  : !me.features.includes(whatsappFeature) || !me.features.includes("assistant") ? "unavailable"
  : me.effectivePermissions.organization.includes("assistant.use") ? "allowed" : "forbidden";

/** La caja de Mi cuenta se pide también sin el Asistente o sin permiso para usarlo: lo permitido antes se tiene que poder cortar. */
export const accountConsentGuard: ModuleGuard = (me) => me.access !== "business" ? "forbidden" : me.features.includes(whatsappFeature) ? "allowed" : "unavailable";

/** Cortárselo a otra persona pide administrar usuarios, también sin el Asistente: lo permitido antes se tiene que poder cortar. */
export const memberConsentGuard: ModuleGuard = (me) => me.access !== "business" ? "forbidden" : !me.features.includes(whatsappFeature) ? "unavailable"
  : me.effectivePermissions.organization.includes("users.manage") ? "allowed" : "forbidden";

export const consentRoutes: readonly ModuleRoute[] = [
  { access: "business", path: organizationConsentRoute, guard: ownConsentGuard, Page: OrganizationConsent },
  { access: "consumer", path: personalConsentPath, guard: personalGuard, Page: PersonalConsent },
];

export const consentUserDetailTabs: readonly ModuleUserDetailTab[] = [{
  value: "whatsapp", labelKey: "whatsapp:title", guard: memberConsentGuard, Content: MemberConsentTab,
  // Solo a quien ya lo permitió: con la función apagada y sin permisos dados, la ficha queda como siempre.
  availability: (memberId) => ({ ...memberConsentQuery(memberId), select: (state) => (state as MemberConsent).phones.length > 0 }),
}];
