import { AppAccountsIcon, AppOrganizationsIcon, AppRecoveriesIcon, BuildingIcon, ClipboardIcon, ClockIcon, DocumentIcon, GridIcon, HomeIcon, KeyIcon, ShieldCheckIcon, SlidersHorizontalIcon, UsersIcon } from "@/shared/ui/icons";
import { homeOf } from "@/tenancy/access";
import type { AppRoute, NavigationConfig } from "./types";

/// Las rutas de Plataforma y su permiso individual: el menú y las guardas usan el mismo manifiesto.
export const platformRoutes = {
  organizations: { path: homeOf("platform"), childPrefix: "/plataforma/organizaciones", platformPermission: "platform.tenants.read", labelKey: "navigation.organizations", icon: BuildingIcon },
  organization: { path: "/plataforma/organizaciones/:id", platformPermission: "platform.tenants.read" },
  accounts: { path: "/plataforma/cuentas", platformPermission: "platform.accounts.read", labelKey: "navigation.accounts", icon: UsersIcon },
  account: { path: "/plataforma/cuentas/:id", platformPermission: "platform.accounts.read" },
  recoveries: { path: "/plataforma/recuperaciones", platformPermission: "platform.recoveries.manage", labelKey: "navigation.recoveries", icon: KeyIcon },
  moduleCatalog: { path: "/plataforma/modulos", platformPermission: "platform.modules.read", labelKey: "navigation.moduleCatalog", icon: GridIcon },
  moduleRequests: { path: "/plataforma/modulos/pedidos", platformPermission: "platform.modules.read", labelKey: "navigation.moduleRequests", icon: ClipboardIcon },
  legal: { path: "/plataforma/legales", platformPermission: "platform.legal.manage", labelKey: "navigation.legalDocuments", panelHeading: "navigation.groups.settings", icon: DocumentIcon },
  newLegal: { path: "/plataforma/legales/nueva", platformPermission: "platform.legal.manage" },
  audit: { path: "/plataforma/auditoria", platformPermission: "platform.audit.read", labelKey: "navigation.audit", panelHeading: "navigation.groups.monitoring", icon: ClipboardIcon },
  settings: { path: "/plataforma/configuracion", platformPermission: "platform.settings.read", labelKey: "navigation.settings", panelHeading: "navigation.groups.settings", panelLabelKey: "navigation.groups.general", icon: SlidersHorizontalIcon },
  jobs: { path: "/plataforma/trabajos", platformPermission: "platform.jobs.read", labelKey: "navigation.jobs", panelHeading: "navigation.groups.monitoring", icon: ClockIcon },
  stuckWork: { path: "/plataforma/trabajos/trabados", platformPermission: "platform.jobs.read" },
  technicalWork: { path: "/plataforma/trabajos/tecnico", platformPermission: "platform.jobs.read" },
} as const satisfies Record<string, AppRoute>;

/** El alias funciona también sin módulos, sin cambiar el inicio histórico. */
export const platformOrganizationsRoute = { ...platformRoutes.organizations, path: "/plataforma/organizaciones" };

export const platformNavigation: NavigationConfig = {
  links: [],
  moreTo: "/plataforma/mas",
  bottomSections: [
    { link: platformRoutes.organizations, icon: AppOrganizationsIcon },
    { link: platformRoutes.accounts, icon: AppAccountsIcon },
    { link: platformRoutes.recoveries, icon: AppRecoveriesIcon },
  ],
  breadcrumbRoot: { path: homeOf("platform"), labelKey: "navigation.platform" },
  management: {
    labelKey: "navigation.management", icon: GridIcon,
    links: [platformRoutes.organizations, platformRoutes.accounts, platformRoutes.recoveries],
    sections: [{ labelKey: "navigation.modules", icon: GridIcon, links: [platformRoutes.moduleCatalog, platformRoutes.moduleRequests] }],
  },
  administration: {
    labelKey: "navigation.administration", icon: ShieldCheckIcon,
    links: [platformRoutes.audit, platformRoutes.jobs, platformRoutes.settings, platformRoutes.legal],
  },
};

const platformHome = { path: homeOf("platform"), labelKey: "navigation.dashboard", icon: HomeIcon };
export const platformNavigationWithHome: NavigationConfig = {
  ...platformNavigation,
  links: [platformHome],
  moreLinks: [platformRoutes.recoveries],
  bottomSections: [
    { link: platformOrganizationsRoute, icon: AppOrganizationsIcon },
    { link: platformRoutes.accounts, icon: AppAccountsIcon },
  ],
  management: { ...platformNavigation.management!, links: [platformOrganizationsRoute, platformRoutes.accounts, platformRoutes.recoveries] },
};
