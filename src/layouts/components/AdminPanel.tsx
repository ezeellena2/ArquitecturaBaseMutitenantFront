import { ChevronDown, ChevronLeft } from "lucide-react";
import { Fragment, useId, useState, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { findAdministrationEntry } from "../navigation/administration";
import type { NavigationLink, NavigationPanel, NavigationSection } from "../navigation/types";
import { MenuBadge } from "./MenuBadge";
import { menuGroupClass, menuListClass, panelItemClass, menuRowClass, panelEdgeButtonClass } from "./menuRow";

function groupPanelLinks(links: readonly NavigationLink[]): NavigationLink[][] {
  const groups: NavigationLink[][] = [];
  for (const link of links) {
    const last = groups.at(-1);
    const previous = last?.at(-1);
    if (!last || (previous?.panelGroup !== undefined && link.panelGroup !== undefined && previous.panelGroup !== link.panelGroup)) {
      groups.push([link]);
    } else {
      last.push(link);
    }
  }
  return groups;
}

// «Criterio · Menús» (lienzo v102): las mismas opciones del menú lateral, con la selección en petróleo. Un
// grupo («Gestión de usuarios») arranca abierto solo si estás en una de sus pantallas, con sus opciones a 18 de sangría;
// si no, va cerrado, con la flechita a la derecha, y lleva a su primera opción. Lo que la persona abre o cierra a mano
// vale mientras está en esa pantalla, como el panel mismo.
export function AdminPanel({ panel, open, onClose, currentLink, closeRef }: {
  panel: NavigationPanel | null; open: boolean; onClose: () => void; currentLink?: NavigationLink | null; closeRef?: Ref<HTMLButtonElement>;
}) {
  const { t } = useTranslation();
  const headingId = useId();
  const pathname = useLocation().pathname;
  const [toggled, setToggled] = useState<{ pathname: string; sections: Record<string, boolean> }>({ pathname, sections: {} });
  if (!panel || !open) return null;
  // El marco resuelve la opción sobre ambos paneles: al abrir otro a mano, ninguna opción de ese panel está activa.
  const activeLink = currentLink === undefined ? findAdministrationEntry(panel, pathname)?.link : currentLink;
  const sections = panel.sections ?? [];
  const coreSections = sections.filter((section) => !section.moreGroup);
  const moduleSections = sections.filter((section) => section.moreGroup);
  const links = panel.links.filter((entry) => !entry.afterModuleGroups);
  const closingLinks = panel.links.filter((entry) => entry.afterModuleGroups);
  const linkGroups = coreSections.length === 0 && moduleSections.length === 0 && closingLinks.length === 0 ? groupPanelLinks(links) : [links];
  // Administración de Plataforma: grupos con título. Los módulos van en el suyo, al final.
  const headings = [...new Set(panel.links.flatMap((entry) => entry.panelHeading ?? []))];
  const byHand = toggled.pathname === pathname ? toggled.sections : {};

  const renderSection = (section: NavigationSection) => {
        const here = activeLink != null && section.links.includes(activeLink);
        const expanded = here && (byHand[section.labelKey] ?? true);
        const label = <><section.icon className="size-4.5 shrink-0" /><span className="flex-1">{t(section.labelKey)}</span>
          <ChevronDown aria-hidden="true" className={`size-3.5 text-[var(--t3)] ${expanded ? "" : "-rotate-90"}`} /></>;
        const first = section.links.at(0);
        return <li key={section.labelKey} className={panelItemClass}>
          {here ? <button type="button" aria-expanded={expanded} className={`${menuGroupClass} w-full text-left`}
            onClick={() => setToggled({ pathname, sections: { ...byHand, [section.labelKey]: !expanded } })}>{label}</button>
            : first ? <Link to={first.path} className={menuGroupClass}>{label}</Link> : null}
          {expanded ? <ul className={`${menuListClass} mt-2 ml-4.5 border-l border-[var(--lado-guia)] pl-2.5`}>
            {section.links.map((entry) => <li key={entry.labelKey} className="py-1.5 first:pt-0 last:pb-0">
              <Link to={entry.path} aria-current={entry === activeLink ? "page" : undefined} className={menuRowClass(entry === activeLink)}>{t(entry.labelKey)}</Link>
            </li>)}
          </ul> : null}
        </li>;
      };

  const renderLinkItem = (entry: NavigationLink) => (
    <li key={entry.labelKey} className={panelItemClass}>
      <Link to={entry.path} aria-current={entry === activeLink ? "page" : undefined} className={menuRowClass(entry === activeLink)}>
        <entry.icon className="size-4.5 shrink-0" />{t(entry.panelLabelKey ?? entry.labelKey)}<MenuBadge Badge={entry.Badge} />
      </Link>
    </li>
  );

  return <nav aria-label={t(panel.labelKey)} className="menu-panel relative flex h-full w-[16.4375rem] max-lg:w-48 shrink-0 flex-col border-r border-[var(--lado-borde)] bg-[var(--panel)] print:hidden">
    <div className="menu-cabecera flex min-h-[3.71rem] shrink-0 items-center border-b border-[var(--lado-borde)] px-5.5 py-2 text-base font-bold tracking-[-0.025em] wrap-anywhere text-[var(--t1)]">{t(panel.labelKey)}</div>
    <button ref={closeRef} type="button" aria-label={t("layout.sidebar.closePanel", { name: t(panel.labelKey) })} onClick={onClose} className={panelEdgeButtonClass}>
      <ChevronLeft className="size-4.5" strokeWidth={1.75} aria-hidden="true" />
    </button>
    {headings.length > 0 ? <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-2">
      {[...headings, ...(moduleSections.length > 0 ? ["navigation.modules"] : [])].map((heading) => <section key={heading} aria-labelledby={`${headingId}-${heading}`}
        className="border-b border-[var(--lado-guia)] py-2 last:border-b-0">
        <h2 id={`${headingId}-${heading}`} className="px-5.5 pt-1.5 pb-1 text-xs font-semibold text-[var(--t3)]">{t(heading)}</h2>
        <ul className="flex flex-col">
          {panel.links.filter((entry) => (entry.panelHeading ?? headings[0]) === heading).map(renderLinkItem)}
          {heading === "navigation.modules" ? moduleSections.map(renderSection) : null}
        </ul>
      </section>)}
    </div> : linkGroups.length > 1 ? (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {linkGroups.map((group, groupIndex) => (
          <Fragment key={group[0]?.labelKey ?? groupIndex}>
            {groupIndex > 0 ? <div role="separator" className="menu-separador my-1.5 shrink-0" /> : null}
            <ul className={menuListClass}>{group.map(renderLinkItem)}</ul>
          </Fragment>
        ))}
      </div>
    ) : (
      <ul className={`${menuListClass} min-h-0 flex-1 overflow-y-auto`}>
        {coreSections.map(renderSection)}
        {links.map(renderLinkItem)}
        {moduleSections.map(renderSection)}
        {closingLinks.map((entry) => <li key={entry.labelKey} className={panelItemClass}>
          <Link to={entry.path} aria-current={entry === activeLink ? "page" : undefined} className={menuRowClass(entry === activeLink)}>
            <entry.icon className="size-4.5 shrink-0" />{t(entry.labelKey)}
          </Link>
        </li>)}
      </ul>
    )}
  </nav>;
}
