import { useTranslation } from "react-i18next";
import { useBrand } from "../brandContext";

export function BrandLogo({ sidebar = false, collapsed = false }: { sidebar?: boolean; collapsed?: boolean }) {
  const brand = useBrand();
  const { t } = useTranslation("common");
  if (!brand) return null;
  const name = t(`branding.${brand}.name`);
  const image = <img alt={name} src={`/brands/${brand}.${brand === "nexobyte" ? "png" : "svg"}`} />;
  if (collapsed) return <span aria-label={name} role="img" title={name}>{t(`branding.${brand}.initials`)}</span>;
  return <span className={sidebar ? "brand-logo sidebar-logo" : "brand-logo"}>
    {image}
  </span>;
}
