import type { ReactNode } from "react";
import { Link } from "react-router";
import { keepToastsAbove } from "@/shared/lib/toastClearance";
import { cn } from "@/shared/lib/utils";
import { Avatar } from "../Avatar";
import { NumberText } from "../format/NumberText";

export interface BottomNavItem {
  key: string;
  label: string;
  to: string;
  /** El ícono de la sección, de 24, como en los tableros (la casita de Inicio es `AppHomeIcon`). */
  icon?: ReactNode;
  /** «Más» lleva la inicial de la persona en lugar de un ícono. */
  avatar?: string;
  avatarMuted?: boolean;
  /** El contador sobre el ícono (M-WA-Chats: los chats sin tomar). */
  badge?: ReactNode;
  active: boolean;
}

/// El contador de una sección de la barra (`.ap-nav .b` de los tableros): verde, blanco, de 18, arriba a la derecha del ícono.
export function BottomNavBadge({ count }: { count: number }) {
  return <span data-slot="bottom-nav-badge" className="absolute -top-0.75 right-1 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-[0.5625rem] bg-[var(--marca)] px-1.25 text-[0.6875rem] leading-none font-bold text-[var(--superficie)]">
    <NumberText value={count} />
  </span>;
}

// Tableros M-* (.ap-nav, `1fr`): hasta cuatro secciones y «Más», en partes iguales. Una palabra que no entra en la suya
// («Organizaciones») toma el lugar que les sobra a las otras en vez de partirse; ninguna baja de 44. En un
// teléfono de 320 cada una toma su ancho y las letras van apenas más chicas y juntas, para que «Organizaciones» y «Recuperaciones»
// entren enteras en la misma barra; si aun así no entran, se parten con guion antes que ensanchar la página. La elegida, en verde sobre una píldora clara.
export function BottomNav({ label, items }: { label: string; items: readonly BottomNavItem[] }) {
  return <nav ref={keepToastsAbove} aria-label={label} data-slot="bottom-nav"
    className="grid shrink-0 grid-flow-col auto-cols-[minmax(min-content,1fr)] max-[22.5rem]:auto-cols-auto border-t border-[var(--borde)] bg-[var(--superficie)] px-1 max-[22.5rem]:px-0 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] print:hidden">
    {items.map((item) => {
      return <Link key={item.key} to={item.to} aria-current={item.active ? "page" : undefined}
        className={cn("flex min-h-11 min-w-11 flex-col items-center gap-1 text-[0.71875rem] font-medium text-[var(--t2)] focus-visible:outline-2 focus-visible:outline-[var(--foco)]", item.active && "font-semibold text-[var(--marca-tx)]")}>
        <span aria-hidden="true" className={cn("relative inline-flex h-7.5 w-full max-w-14 items-center justify-center rounded-[0.9375rem]", item.active && "bg-[var(--marca-t)]")}>
          {item.avatar
            ? <Avatar size="nav" initials={item.avatar} muted={item.avatarMuted} className={item.active ? "shadow-[0_0_0_2px_var(--superficie),0_0_0_4px_var(--marca)]" : undefined} />
            : item.icon ?? null}
          {item.badge ?? null}
        </span>
        <span className="max-w-full text-center leading-tight max-[22.5rem]:text-[0.6875rem] max-[22.5rem]:tracking-tight max-[22.5rem]:hyphens-auto max-[22.5rem]:wrap-anywhere">{item.label}</span>
        {/* El ícono no se lee: la cantidad se repite para el lector, después del rótulo («Chats 2»). */}
        {item.badge ? <>{" "}<span className="sr-only">{item.badge}</span></> : null}
      </Link>;
    })}
  </nav>;
}
