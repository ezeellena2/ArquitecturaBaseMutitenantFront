import { useContext } from "react";
import { useTranslation } from "react-i18next";
import { brands } from "@/shared/lib/brand";
import { BrandContext } from "../brandContext";

export function BrandSelector({ compact = false }: { compact?: boolean }) {
  const context = useContext(BrandContext);
  const { t } = useTranslation("common");
  if (!context?.select) return null;
  const { select } = context;
  return <div role="group" aria-label={t("branding.choose")} className={compact ? "brand-selector compact" : "brand-selector"}>
    {brands.map((key) => {
      const name = t(`branding.${key}.name`);
      return <button key={key} type="button" aria-label={name} title={name} aria-pressed={context.brand === key}
        onClick={() => select(key)}>
        <span aria-hidden="true" className="brand-swatch" data-swatch={key} />
        {!compact && context.brand === key && <span>{key === "del-sud" ? t("branding.shortSouth") : name}</span>}
      </button>;
    })}
  </div>;
}
