import { useTranslation } from "react-i18next";
import { useBrand } from "../brandContext";

export function BrandLogo({ sidebar = false, collapsed = false }: { sidebar?: boolean; collapsed?: boolean }) {
  const brand = useBrand();
  const { t } = useTranslation("common");
  if (!brand) return null;
  const name = t(`branding.${brand}.name`);
  if (brand === "generico") return <span className="portal-logo">
    <svg aria-hidden="true" viewBox="0 0 32 32" fill="currentColor">
      <path d="M2 8 16 1l14 7-14 7Z" />
      <path d="M2 15l5-2.5 9 4.5 9-4.5 5 2.5-14 7Z" opacity=".72" />
      <path d="M2 22l5-2.5 9 4.5 9-4.5 5 2.5-14 7Z" opacity=".48" />
    </svg>
    <span className={collapsed ? "sr-only" : undefined}>{t("branding.portal")}</span>
  </span>;
  if (collapsed) return <span aria-label={name} role="img" title={name}>{t(`branding.${brand}.initials`)}</span>;
  return <span className={sidebar ? "brand-logo sidebar-logo" : "brand-logo"}>
    <img alt={name} src={`/brands/${brand}.${brand === "nexobyte" ? "png" : "svg"}`} />
  </span>;
}
