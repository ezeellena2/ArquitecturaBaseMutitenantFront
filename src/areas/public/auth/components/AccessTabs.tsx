import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useBrand } from "@/layouts/brandContext";
import { BuildingIcon, UserIcon } from "@/shared/ui/icons";
import { loginPathOf } from "@/tenancy/access";

export function AccessTabs({ access }: { access: "consumer" | "business" }) {
  const { t } = useTranslation("common");
  const brand = useBrand();
  if (!brand) return null;
  return <nav className="brand-access" aria-label={t("branding.access")}>
    {(["consumer", "business"] as const).map((item) => {
      const Icon = item === "consumer" ? UserIcon : BuildingIcon;
      const to = loginPathOf(item);
      const content = <><Icon className="size-4.5" aria-hidden="true" />{t(`branding.${item}`)}</>;
      return item === access ? <span key={item} aria-current="page">{content}</span> : <Link key={item} to={to}>{content}</Link>;
    })}
  </nav>;
}
