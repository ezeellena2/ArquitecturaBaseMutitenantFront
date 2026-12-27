import { BrandSelector } from "./BrandSelector";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { AccessMenu } from "@/tenancy/AccessMenu";

interface TopbarProps {
  breadcrumbs?: ReactNode;
  /** Acción contextual del panel lateral de un módulo (antes de la campana, tablero IA-CtxRol). */
  panelTrigger?: ReactNode;
  /** La campana (tableros Campana y Campana-Plat): entre las migas y tu menú. */
  bell?: ReactNode;
}

/// La barra de arriba de la compu. En el teléfono no existe: la app lleva su barra con el título (tableros M-*). Si no entra
/// en un renglón ocupa dos o tres, y le pasa su alto al marco (`--alto-barra`): lo que una pantalla abre al costado
/// (`SidePanel`) empieza debajo y no tapa al Asistente, la campana ni tu menú.
export function Topbar({ breadcrumbs, panelTrigger, bell }: TopbarProps) {
  const barRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar?.parentElement || typeof ResizeObserver === "undefined") return;
    const frame = bar.parentElement;
    const observer = new ResizeObserver(() => { frame.style.setProperty("--alto-barra", `${bar.getBoundingClientRect().height}px`); });
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);
  return (
    <header ref={barRef} className="app-topbar flex min-h-[3.71rem] shrink-0 items-center justify-between gap-3 border-b border-[var(--lado-borde)] bg-[var(--superficie)] px-5.5 text-[var(--t1)] print:hidden">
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
