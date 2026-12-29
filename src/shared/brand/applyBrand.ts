// Una hoja por documento, sin tocar las variables de impresión ni conservar colores de otra sesión.
import type { OrganizationBrandSummary } from "@/shared/api/types";
import { brandFontStack, defaultBrandFont, loadBrandFont, resolveBrandFont } from "./fonts";
import { derivePalette } from "./palette";

export function applyBrand(brand: OrganizationBrandSummary, target = document) {
  const { tokens, adjustments } = derivePalette(brand.colors);
  const font = resolveBrandFont(brand.font);
  if (font !== defaultBrandFont) {
    tokens["--font-sans"] = brandFontStack(font);
    // La pila ya contiene Inter. Si la red falla, la app sigue siendo legible y el cargador permite reintentar.
    void loadBrandFont(font).catch(() => undefined);
  }
  if (!Object.keys(tokens).length) return;
  const root = target.documentElement;
  const style = target.createElement("style");
  const variables = Object.entries(tokens).map(([name, value]) => name + ":" + value).join(";");
  style.dataset.organizationBrand = "";
  style.textContent = "@media screen { html:root[data-brand] { " + variables + " } }";
  target.head.append(style);
  root.toggleAttribute("data-cabecera", Boolean(tokens["--cabecera-fondo"]));
  root.toggleAttribute("data-enlaces", adjustments.some(item => item.reason === "linksUnderlined"));
  return () => {
    style.remove();
    root.removeAttribute("data-cabecera");
    root.removeAttribute("data-enlaces");
  };
}
