import { useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AuthContext } from "react-oidc-context";
import { useLocation, useSearchParams } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { accountPagePaths } from "@/shared/api/accountContract";
import { asBrand, defaultBrand, rememberBrand, tabBrand, type Brand } from "@/shared/lib/brand";
import { accessOfPath, activeOrganization, isSelectable, loginPathOf } from "@/tenancy/access";
import { BrandContext } from "./brandContext";

// Un cambio de perfil puede dejar brevemente la consulta de la sesión anterior en caché.
function OrganizationTheme({ tenant, subject }: { tenant: string; subject: string }) {
  const { data: me, isError } = useCurrentUser();
  const organization = activeOrganization(me);
  const brand = !isError && me?.access === "business" && me.id === subject && organization?.id === tenant && isSelectable(organization)
    ? me.organizationBrand : null;
  useLayoutEffect(() => {
    if (!brand) return;
    // Solo una organización con marca necesita descargar la paleta. Una carga demorada
    // nunca debe volver a pintar la cuenta anterior al salir o cambiar de organización.
    let active = true;
    let clear: (() => void) | undefined;
    void import("@/shared/brand/applyBrand").then(({ applyBrand }) => {
      if (active) clear = applyBrand(brand);
    }, () => undefined);
    return () => {
      active = false;
      clear?.();
    };
  }, [brand]);
  return null;
}

/** En Empresa aplica la marca de la sesión. Las muestras del portal quedan fuera de todos los accesos. */
export function BrandProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation("common");
  const { pathname, state } = useLocation();
  const [params, setParams] = useSearchParams();
  const auth = useContext(AuthContext);
  const profile = auth?.isAuthenticated ? auth.user?.profile : null;
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  const login = path === loginPathOf("consumer") || path === loginPathOf("business");
  const requested = login ? asBrand(params.get("marca")) : null;
  const [choice, setChoice] = useState(() => ({ requested, brand: requested ?? tabBrand() }));
  // Sigue los enlaces y el historial sin remontar el formulario al pasar de una marca a otra.
  if (choice.requested !== requested) setChoice({ requested, brand: requested ?? choice.brand });
  const access = accessOfPath(path);
  const privatePath = (access === "business" || access === null) && path !== accountPagePaths.acceptLegal;
  const samples = !auth?.isAuthenticated && !privatePath && access !== "platform";
  const brand = samples ? choice.brand ?? defaultBrand : defaultBrand;

  useLayoutEffect(() => {
    const originalTitle = document.title;
    document.title = t(`branding.${brand}.name`);
    if (samples && choice.brand) rememberBrand(choice.brand);
    const root = document.documentElement;
    root.dataset.brand = brand;
    if (brand === "del-sud") root.setAttribute("data-cabecera", "");
    return () => {
      delete root.dataset.brand;
      if (brand === "del-sud") root.removeAttribute("data-cabecera");
      document.title = originalTitle;
    };
  }, [brand, samples, choice.brand, t]);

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

  return <BrandContext.Provider value={{ brand, select: samples ? select : null }}>
    {privatePath && profile?.access === "business" && typeof profile.tenant_id === "string" &&
      <OrganizationTheme tenant={profile.tenant_id} subject={profile.sub} />}
    {children}
  </BrandContext.Provider>;
}
