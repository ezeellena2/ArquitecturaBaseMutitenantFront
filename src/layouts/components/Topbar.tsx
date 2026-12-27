import { BrandSelector } from "./BrandSelector";
import type { ReactNode } from "react";
import { AccessMenu } from "@/tenancy/AccessMenu";

interface TopbarProps {
  breadcrumbs?: ReactNode;
  /** Acción contextual del panel lateral de un módulo (antes de la campana, tablero IA-CtxRol). */
  panelTrigger?: ReactNode;
  /** La campana (tableros Campana y Campana-Plat): entre las migas y tu menú. */
  bell?: ReactNode;
}

/// La barra de arriba de la compu. En el teléfono no existe: la app lleva su barra con el título (tableros M-*).
export function Topbar({ breadcrumbs, panelTrigger, bell }: TopbarProps) {
  return (
    <header className="app-topbar flex min-h-[3.71rem] shrink-0 items-center justify-between gap-3 border-b border-[var(--lado-borde)] bg-[var(--superficie)] px-5.5 text-[var(--t1)] print:hidden">
      {breadcrumbs ? <div className="min-w-0">{breadcrumbs}</div> : <span />}
      <BrandSelector compact />
      <div className="flex min-w-0 max-w-1/2 items-center gap-2 wrap-anywhere">
        {panelTrigger}
        {bell}
        <AccessMenu />
      </div>
    </header>
  );
}
