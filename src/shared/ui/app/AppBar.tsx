import { ChevronLeft } from "lucide-react";
import { createContext, useContext, useLayoutEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/shared/lib/utils";
import { useHostedNotices } from "./AppNotices";

const AppBarBellContext = createContext<ReactNode>(null);
const AppBarPanelContext = createContext<ReactNode>(null);

/** La campana de la barra (tableros M-Cuentas, M-WA-Chats, M-Mas-Plat…): la pone el marco y la barra la dibuja al final,
 *  en las pantallas de primer nivel, las que no llevan ‹. */
export const AppBarBellProvider = AppBarBellContext.Provider;

/** Acción del panel lateral contextual en la barra móvil (tablero M-IA-CtxRol): aparece antes de la campana en todas las pantallas admitidas. */
export const AppBarPanelProvider = AppBarPanelContext.Provider;

/** La letra más chica a la que baja el título de la barra para entrar entero. */
const smallestTitle = 16;

/// M-Filas-Base2 a 320 (174, el texto entero): el título baja la letra lo justo para entrar entero en el lugar que le dejan
/// las acciones, hasta 16 px; recién ahí se corta con «…». Se mide de nuevo cuando cambia el ancho de la barra.
function useFittedTitle(title: string, back: boolean) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const heading = ref.current;
    if (!heading) return;
    const fit = () => {
      heading.style.fontSize = "";
      // El tamaño de su clase: 20 con ‹ y 24 sin ella, en rem.
      const root = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      let size = (back ? 1.25 : 1.5) * root;
      while (size > smallestTitle && heading.scrollWidth > heading.clientWidth) {
        size -= 1;
        heading.style.fontSize = `${size}px`;
      }
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(fit);
    observer.observe(heading.parentElement ?? heading);
    return () => observer.disconnect();
  }, [title, back]);
  return ref;
}

// Tableros M-* (.ap-bar): barra de 60 (crece si la bajada ocupa dos renglones) debajo de la del teléfono. En una sección de la barra de abajo, el título grande
// de 24; en una pantalla interna, ‹ y el título de 20. Debajo, en gris, la organización o el camino. A la derecha, las
// acciones de la pantalla y, sin ‹, la campana. Debajo de la barra, lo que sigue pasando en toda la app (M-Avisos: sin
// conexión; la versión nueva va en la campana). Queda fija arriba y, con `viewport-fit=cover`, deja libre la barra de
// estado (.ap-est) con el margen seguro, como la de abajo la raya de inicio. En papel va solo el título, con su bajada: sin
// ‹, herramientas, acciones, campana ni la (i) (KAN-106).
export function AppBar({ title, titleHelp, titleAside, subtitle, back, actions, leading }: {
  title: string;
  /** La (i) de la ayuda de la pantalla, junto al título (116). */
  titleHelp?: ReactNode;
  /** Lo que va al lado del título y no es parte de su nombre: «Versión 4» después del número (M-FRM-Respuesta, .e15-ver). */
  titleAside?: ReactNode;
  subtitle?: ReactNode;
  back?: { to: string; label: string; state?: unknown };
  actions?: ReactNode;
  leading?: ReactNode;
}) {
  const notices = useHostedNotices();
  const bell = useContext(AppBarBellContext);
  const panelTrigger = useContext(AppBarPanelContext);
  const titleRef = useFittedTitle(title, Boolean(back));
  const heading = <h1 ref={titleRef} className={cn("truncate font-bold tracking-[-0.02em] text-[var(--t1)]", back ? "text-[1.25rem]" : "text-[1.5rem]", "leading-[1.15]")}>{title}</h1>;
  return <><header data-slot="app-bar" className={cn("sticky top-0 z-20 box-content flex min-h-15 shrink-0 items-center gap-1 bg-[var(--superficie)] pt-[env(safe-area-inset-top)] pr-1.5 print:[&>*:not([data-slot=app-bar-title])]:hidden", back ? "pl-1" : "pl-4")}>
    {back ? <Link to={back.to} state={back.state} aria-label={back.label} title={back.label} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--t1)] focus-visible:outline-2 focus-visible:outline-[var(--foco)]">
      <ChevronLeft className="size-6.5" strokeWidth={1.9} aria-hidden="true" />
    </Link> : null}
    {leading}
    <div data-slot="app-bar-title" className="min-w-0 flex-1 py-1.5">
      {/* .ap-bar h1 y .sub: el interlineado va después del tamaño, o tailwind-merge lo borra (y el título tomaba el 1.5 de
          la página: la bajada quedaba 4 a 6 px más abajo). La bajada, con el interlineado normal. */}
      {titleHelp ? <span className="flex min-w-0 items-center gap-1.5 print:[&>:not(h1)]:hidden">
        {heading}
        {titleHelp}
      </span> : titleAside ? <span className="flex min-w-0 items-baseline gap-2">
        {heading}
        {titleAside}
      </span> : heading}
      {subtitle ? <span className="block text-[0.78125rem] leading-[normal] font-medium text-[var(--t3)] [overflow-wrap:anywhere]">{subtitle}</span> : null}
    </div>
    {actions ? <div className="flex shrink-0 items-center">{actions}</div> : null}
    {panelTrigger}
    {back ? null : bell}
  </header>
  {notices ? <div data-slot="app-notices" className="shrink-0">{notices}</div> : null}</>;
}

/// Los íconos de la barra (buscar, filtrar, ⋮): botones redondos de 44, siempre con nombre.
export function AppIconButton({ label, className, children, ...props }: ComponentProps<"button"> & { label: string }) {
  return <button type="button" aria-label={label} title={label} className={cn("relative inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--t1)] hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:outline-[var(--foco)] [&_svg:not([class*='size-'])]:size-5.5", className)} {...props}>
    {children}
  </button>;
}
