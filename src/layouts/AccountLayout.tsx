/** Mantiene el marco de Empresa al visitar Cuenta, Más o Avisos sin desmontar tareas del acceso activo. */
import { BusinessOrAccountFrame } from "@/auth/AccessRoute";
import { useAccess } from "@/tenancy/useAccess";
import { LazyBusinessLayout, LazyPersonalLayout, LazyPlatformLayout } from "./lazyLayouts";

export function AccountLayout() {
  const { access } = useAccess();
  return <BusinessOrAccountFrame>
    {access === "platform" ? <LazyPlatformLayout /> : access === "business" ? <LazyBusinessLayout /> : <LazyPersonalLayout />}
  </BusinessOrAccountFrame>;
}
