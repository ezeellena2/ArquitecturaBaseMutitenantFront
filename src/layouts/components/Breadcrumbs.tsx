import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import type { Permissions } from "@/auth/usePermissions";
import { useCurrentBreadcrumbLeaf, useCurrentBreadcrumbTrail } from "@/shared/hooks/useBreadcrumbLeaf";
import { findNavigationPanelEntry, isChildOfNavigationLink } from "../navigation/administration";
import type { NavigationConfig } from "../navigation/types";
import { canOpen } from "../navigation/visible";

// Tableros Empresas, Empresa, Auditoría, Usuarios, Usuario y Rol: el camino real hasta la pantalla. Inicio, la
// sección de Administración si la hay, la opción (enlace si estás en una ficha y la podés abrir) y el nombre de la
// ficha. Todo en el mismo gris, también la pantalla en la que estás («Criterio · Marco», tableros Inicio-Personal y
// Configuración). Se arma con la navegación completa, que no espera a los permisos; los permisos deciden solo el enlace.
export function Breadcrumbs({ navigation, permissions }: { navigation: NavigationConfig; permissions: Permissions }) {
  const { t } = useTranslation();
  const pathname = useLocation().pathname.replace(/\/+$/, "") || "/";
  const leaf = useCurrentBreadcrumbLeaf();
  const trail = useCurrentBreadcrumbTrail();
  const home = navigation.breadcrumbRoot ?? navigation.links.find((link) => !link.contributed);
  if (!home) return null;

  const crumbs: { label: string; to?: string; current?: boolean }[] = [];
  const administration = findNavigationPanelEntry(navigation, pathname);
  if (trail && trail.length > 0) {
    for (const item of trail) crumbs.push({ label: item.label, to: item.to });
    if (leaf) crumbs.push({ label: leaf, current: true });
    else if (crumbs.length > 0) crumbs[crumbs.length - 1] = { ...crumbs[crumbs.length - 1], current: true };
  } else if (administration) {
    const { link, section } = administration;
    const onLink = !isChildOfNavigationLink(link, pathname);
    if (section) crumbs.push({ label: t(section.labelKey) });
    // B4: en la ficha de su empresa, quien no abre Empresas (`companies.read`) ve la opción sin enlace, como «‹».
    // 290 (Error-Org e1): en una pantalla hija sin título cargado (`!leaf`), la miga termina en la opción como página actual.
    crumbs.push(onLink || !leaf ? { label: t(link.labelKey), current: true }
      : canOpen(link, permissions) ? { label: t(link.labelKey), to: link.path } : { label: t(link.labelKey) });
    if (!onLink && leaf) crumbs.push({ label: leaf, current: true });
  } else {
    // Una opción de menú de un módulo y su detalle: «Plataforma / WhatsApp» y «Plataforma / WhatsApp / Carla Ruiz».
    const current = navigation.links.find((entry) => entry !== home && (entry.path === pathname || (entry.contributed && pathname.startsWith(`${entry.path}/`))));
    if (current?.path === pathname || (current && !leaf)) crumbs.push({ label: t(current.labelKey), current: true });
    else if (current) {
      crumbs.push(canOpen(current, permissions) ? { label: t(current.labelKey), to: current.path } : { label: t(current.labelKey) });
      if (leaf) crumbs.push({ label: leaf, current: true });
    }
  }

  return <nav aria-label={t("layout.breadcrumbs.label")} className="min-w-0 text-[0.8125rem] text-[var(--t2)]">
    {/* «Criterio · Marco» (.tb): «Inicio / Gestión de usuarios / Usuarios», con un espacio a cada lado de la barra. */}
    <ol className="flex min-w-0 flex-wrap items-center gap-[0.65em] [&_[aria-current]]:font-semibold [&_[aria-current]]:text-[var(--t1)]">
      <li className="min-w-0 wrap-break-word" aria-current={pathname === home.path && crumbs.length === 0 ? "page" : undefined}>
        {pathname === home.path ? t(home.labelKey) : <Link to={home.path} className="hover:underline">{t(home.labelKey)}</Link>}
      </li>
      {/* Por su lugar y no por su nombre: una carpeta y su formulario pueden llamarse igual. */}
      {crumbs.map((crumb, index) => [
        <li key={`${index}-separador`} aria-hidden="true">{"/"}</li>,
        <li key={index} className="min-w-0 wrap-break-word" aria-current={crumb.current ? "page" : undefined}>
          {crumb.to ? <Link to={crumb.to} className="hover:underline">{crumb.label}</Link> : crumb.label}
        </li>,
      ])}
    </ol>
  </nav>;
}
