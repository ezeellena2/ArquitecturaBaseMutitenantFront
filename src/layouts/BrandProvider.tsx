import { useLayoutEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useSearchParams } from "react-router";
import { asBrand, defaultBrand, rememberBrand, tabBrand, type Brand } from "@/shared/lib/brand";
import { loginPathOf } from "@/tenancy/access";
import { BrandContext } from "./brandContext";

/** Aplica la marca visual elegida en el dominio principal y sincroniza los atributos de tema del documento. */
export function BrandProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation("common");
  const { pathname, state } = useLocation();
  const [params, setParams] = useSearchParams();
  const login = pathname === loginPathOf("consumer") || pathname === loginPathOf("business");
  const requested = login ? asBrand(params.get("marca")) : null;
  const [choice, setChoice] = useState(() => ({ requested, brand: requested ?? tabBrand() }));
  // Sigue los enlaces y el historial sin remontar el formulario al pasar de una marca a otra.
  if (choice.requested !== requested) setChoice({ requested, brand: requested ?? choice.brand });
  const brand = choice.brand ?? defaultBrand;

  useLayoutEffect(() => {
    const originalTitle = document.title;
    document.title = t(`branding.${brand}.name`);
    if (choice.brand) rememberBrand(choice.brand);
    document.documentElement.dataset.brand = brand;
    document.documentElement.toggleAttribute("data-cabecera", brand === "del-sud");
    return () => {
      delete document.documentElement.dataset.brand;
      document.documentElement.removeAttribute("data-cabecera");
      document.title = originalTitle;
    };
  }, [brand, choice.brand, t]);

  function select(next: Brand) {
    if (next === brand) return;
    if (login) {
      const search = new URLSearchParams(params);
      search.set("marca", next);
      setParams(search, { replace: true, state, preventScrollReset: true });
    } else {
      setChoice({ requested: null, brand: next });
    }
  }

  return <BrandContext.Provider value={{ brand, select }}>{children}</BrandContext.Provider>;
}
