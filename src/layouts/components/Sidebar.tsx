import type { ReactNode } from "react";
import { BrandLogo } from "./BrandLogo";
import { useBrand } from "../brandContext";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import type { AccountIdentity } from "@/auth/accountIdentity";
import { cn } from "@/shared/lib/utils";
import { Avatar } from "@/shared/ui/Avatar";
import { EmailText } from "@/shared/ui/format/EmailText";
import { findNavigationPanelEntry, modulePanelKey, type NavigationPanelKey } from "../navigation/administration";
import type { NavigationConfig, NavigationLink } from "../navigation/types";
import { MenuBadge } from "./MenuBadge";
import { menuListClass, menuRowClass, sidebarItemClass } from "./menuRow";

const collapsePath = "m8 6-6 6 6 6M15 6l-6 6 6 6M22 6l-6 6 6 6";
const expandPath = "m2 6 6 6-6 6M9 6l6 6-6 6M16 6l6 6-6 6";

/** «⋘» en el renglón de Inicio y «⋙» contraído debajo del ícono de Inicio («Criterio · Menús», decisión 292). */
function CollapseButton({ collapsed, onClick, className }: { collapsed: boolean; onClick: () => void; className?: string }) {
  const { t } = useTranslation();
  const label = t(collapsed ? "layout.sidebar.expand" : "layout.sidebar.collapse");
  return <button
    type="button"
    aria-label={label}
    title={label}
    onClick={onClick}
    className={cn(
      "inline-flex size-9 items-center justify-center rounded-[0.5rem] text-[var(--lado-t2)] hover:bg-[var(--lado-borde)]/60 hover:text-[var(--t1)] focus-visible:outline-2 focus-visible:outline-[var(--foco)]",
      className,
    )}
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4.5">
      <path d={collapsed ? expandPath : collapsePath} />
    </svg>
  </button>;
}

export interface SidebarProps {
  navigation: NavigationConfig;
  account: AccountIdentity | null;
  context: { title: string; detail: string } | null;
  collapsed: boolean;
  managementOpen?: boolean;
  onToggleManagement?: () => void;
  administrationOpen: boolean;
  onToggleAdministration: () => void;
  /** El panel de un módulo que está abierto (WhatsApp), uno a la vez con Gestión y Administración. */
  openModulePanel?: NavigationPanelKey | null;
  onToggleModulePanel?: (panel: NavigationPanelKey) => void;
  /** Secciones dinámicas que los módulos ubican entre los módulos y Administración. */
  dynamicSections?: ReactNode;
  onToggleCollapsed: () => void;
}


/// El menú lateral de la compu. En el teléfono no existe: la app lleva la barra de abajo y «Más» (tableros M-*).
export function Sidebar({ navigation, account, context, collapsed, managementOpen = false, onToggleManagement, administrationOpen, onToggleAdministration, openModulePanel = null, onToggleModulePanel, dynamicSections, onToggleCollapsed }: SidebarProps) {
  const { t } = useTranslation();
  const brand = useBrand();
  const { pathname } = useLocation();
  const showLabels = !collapsed;
  // «Criterio · Menús» (Plat-WA-Chats): Inicio, Gestión y después las opciones de los módulos («WhatsApp»).
  const home = navigation.links.find((link) => !link.contributed);
  const others = navigation.links.filter((link) => link !== home && !link.footer);
  const footer = navigation.links.filter((link) => link.footer);
  const inPanel = findNavigationPanelEntry(navigation, pathname) !== null;
  const isActive = (entry: NavigationLink) => entry.path === pathname || (!!entry.contributed && !inPanel && pathname.startsWith(`${entry.path}/`));
  const ManagementIcon = navigation.management?.icon;
  const collapsedRow = collapsed ? "mx-auto w-11 justify-center px-0" : undefined;

  return <aside aria-label={t("layout.sidebar.navigation")} className={`menu-lateral relative flex h-full shrink-0 flex-col border-r border-[var(--lado-borde)] bg-[var(--lateral)] print:hidden ${collapsed ? "w-16" : "w-[15.875rem] max-lg:w-46"}`}>
    <div className={cn("menu-cabecera flex min-h-[3.71rem] shrink-0 items-center border-b border-[var(--lado-borde)] text-lg font-bold tracking-[-0.04em] text-[var(--marca-tx)]",
      collapsed ? "justify-center" : "px-5.5 max-lg:px-4 max-lg:text-base")}>
      {brand ? <BrandLogo sidebar collapsed={!showLabels} /> : showLabels ? <span className="wrap-anywhere">{t("app.name")}</span> : <span aria-hidden="true">{t("app.name").replace(/[^A-Z]/g, "").slice(0, 2) || t("app.name").slice(0, 1)}</span>}
    </div>
    {context && showLabels ? <div className="flex shrink-0 flex-col gap-0.5 px-5.5 pt-5 pb-4 wrap-anywhere leading-[1.35]">
      <span className="text-[0.875rem] font-bold text-[var(--t1)]">{context.title}</span>
      <span className="mt-px text-[0.78125rem] text-[var(--t3)]">{context.detail}</span>
    </div> : null}
    <nav aria-label={t("navigation.general")} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      {!home ? <div className={cn("mb-0.5 flex", collapsed ? "justify-center" : "justify-end")}>
        <CollapseButton collapsed={collapsed} onClick={onToggleCollapsed} />
      </div> : null}
      <ul className={cn(menuListClass, "menu-principal")}>
        {/* «Criterio · Menús» (Plat-WA-Chats): Inicio, Gestión y después las opciones y los paneles de los módulos. */}
        {[...(home ? [home] : []), ...(navigation.management ? ["management" as const] : []), ...others, ...(navigation.panels ?? [])].map((entry) => {
          if (entry === "management") {
            const label = t(navigation.management!.labelKey);
            return <li key="management" className={sidebarItemClass}>
              <button type="button" aria-expanded={managementOpen} aria-label={label} title={collapsed ? label : undefined} onClick={onToggleManagement}
                className={cn(menuRowClass(managementOpen), collapsedRow ?? "w-full text-left")}>
                {ManagementIcon ? <ManagementIcon className="size-4.5 shrink-0" /> : null}
                <span className={showLabels ? "flex-1" : "sr-only"}>{label}</span>
                {showLabels ? <ChevronRight className="size-4" aria-hidden="true" /> : null}
              </button>
            </li>;
          }
          const Icon = entry.icon;
          const label = t(entry.labelKey);
          if (!("path" in entry)) {
            const key = modulePanelKey(entry);
            const open = openModulePanel === key;
            return <li key={key} className={sidebarItemClass}>
              <button type="button" aria-expanded={open} title={collapsed ? label : undefined} onClick={() => onToggleModulePanel?.(key)}
                className={cn(menuRowClass(open), collapsedRow ?? "w-full text-left")}>
                <Icon className="size-4.5 shrink-0" />
                <span className={showLabels ? "flex-1" : "sr-only"}>{label}</span>
                <MenuBadge Badge={entry.Badge} hidden={!showLabels} />
                {showLabels ? <ChevronRight className="size-4" aria-hidden="true" /> : null}
              </button>
            </li>;
          }
          const active = isActive(entry);
          if (entry === home) {
            return <li key={entry.labelKey} className={cn(sidebarItemClass, collapsed && "flex flex-col items-center gap-0.5")}>
              <Link to={entry.path} aria-current={active ? "page" : undefined} title={collapsed ? label : undefined}
                className={cn(menuRowClass(active), collapsed ? "w-11 justify-center px-0" : "pr-10")}>
                <Icon className="size-4.5 shrink-0" /><span className={showLabels ? "" : "sr-only"}>{label}</span>
                <MenuBadge Badge={entry.Badge} hidden={!showLabels} />
              </Link>
              <CollapseButton collapsed={collapsed} onClick={onToggleCollapsed} className={collapsed ? undefined : "absolute top-1/2 right-2 z-10 -translate-y-1/2"} />
            </li>;
          }
          return <li key={entry.labelKey} className={sidebarItemClass}>
            <Link to={entry.path} aria-current={active ? "page" : undefined} title={collapsed ? label : undefined} className={cn(menuRowClass(active), collapsedRow)}>
              <Icon className="size-4.5 shrink-0" /><span className={showLabels ? "" : "sr-only"}>{label}</span>
              <MenuBadge Badge={entry.Badge} hidden={!showLabels} />
            </Link>
          </li>;
        })}
      </ul>
      {dynamicSections}
      {footer.length > 0 && <ul className={cn(menuListClass, "mt-auto")}>
        {footer.map(entry => <li key={entry.path} className={sidebarItemClass}>
          <Link to={entry.path} aria-current={isActive(entry) ? "page" : undefined} title={collapsed ? t(entry.labelKey) : undefined}
            className={cn(menuRowClass(isActive(entry)), collapsedRow)}>
            <entry.icon aria-hidden="true" className="size-4.5 shrink-0" />
            <span className={showLabels ? "" : "sr-only"}>{t(entry.labelKey)}</span>
          </Link>
        </li>)}
      </ul>}
      {/* Abajo de todo, con una línea a todo el ancho del menú y aire arriba y abajo. */}
      {navigation.administration ? <div className={cn(sidebarItemClass, "menu-pie", !footer.length && "mt-auto")}>
        <button type="button" aria-expanded={administrationOpen} aria-label={t(navigation.administration.labelKey)}
          title={collapsed ? t(navigation.administration.labelKey) : undefined} onClick={onToggleAdministration}
          className={cn(menuRowClass(administrationOpen), collapsedRow ?? "w-full text-left")}>
          <navigation.administration.icon className="size-4.5 shrink-0" />
          <span className={showLabels ? "flex-1" : "sr-only"}>{t(navigation.administration.labelKey)}</span>
          {!showLabels ? null : administrationOpen && navigation.management === undefined ? <ChevronLeft className="size-4" aria-hidden="true" /> : <ChevronRight className="size-4" aria-hidden="true" />}
        </button>
      </div> : null}
    </nav>
    {/* «Criterio · Menús»: identidad en 13 y negrita, contacto en gris de 12 y avatar de la cuenta global. */}
    {account ? <div className={cn("flex items-center gap-2.5 border-t border-[var(--lado-borde)] py-4", collapsed ? "justify-center px-0" : "px-5.5")}>
      <Avatar initials={account.avatarInitials} muted={account.avatarMuted} />
      {showLabels ? <span className="flex min-w-0 flex-col gap-0.5 leading-[1.3]"><span className="wrap-break-word text-[0.8125rem] font-bold text-[var(--t1)]">{account.name || t("format:emptyLabel")}</span>{account.detail ? <span className="wrap-anywhere text-[0.75rem] text-[var(--t3)]"><EmailText value={account.detail} /></span> : null}</span> : null}
    </div> : null}
  </aside>;
}
