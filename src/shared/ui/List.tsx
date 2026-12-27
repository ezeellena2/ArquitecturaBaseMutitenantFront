import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

// Tablero «Criterio · Tablas», Lista: para lo corto que vive dentro de una pantalla (hasta 10 elementos, sin
// filtros ni paginado; si pueden ser más, es una DataTable). Sin encabezado de columnas: la caja lleva su título.
export function List({ label, className, ...props }: ComponentProps<"ul"> & { label: string }) {
  return <ul aria-label={label} className={cn("m-0 list-none p-0", className)} {...props} />;
}

interface ListItemProps extends Omit<ComponentProps<"li">, "title"> {
  /** Ícono gris de 16 a la izquierda. */
  icon?: ReactNode;
  title: ReactNode;
  /** Lo que aclara la fila («Principal», «Sin verificar»), en gris y nunca una etiqueta: en la compu, a la derecha en la misma
   * fila (Criterio · Tablas, 25/10); en el teléfono, en una segunda línea. */
  detail?: ReactNode;
  /** A la derecha: a lo sumo un enlace que pide el estado y el ⋮. */
  children?: ReactNode;
}

// Filas de 44, con lo que aclara a la derecha; 16 a los costados; con algo a la derecha, 8, para que el ⋮ quede cerca del borde. Lo que
// nombra la fila va en 500 (tableros Cuenta, Configuración, Usuario y Página pública).
// En el teléfono (tableros M-Configuracion y M-Cuenta, .ap-it), la fila de la app: 56, sin ícono, la línea fina desde
// el texto y la acción de la fila en texto verde (roja si es de peligro).
export function ListItem({ icon, title, detail, children, className, ...props }: ListItemProps) {
  return <li className={cn("flex items-center gap-3 border-b border-[var(--borde)] py-1.5 pl-4 text-[0.8125rem] last:border-b-0", children ? "pr-2" : "pr-4",
    "max-md:relative max-md:min-h-14 max-md:border-0 max-md:py-2 max-md:pr-3.5 max-md:after:absolute max-md:after:right-0 max-md:after:bottom-0 max-md:after:left-4 max-md:after:h-px max-md:after:bg-[var(--borde)] max-md:last:after:hidden",
    "min-h-11", className)} {...props}>
    {icon ? <span className="inline-flex shrink-0 text-[var(--t3)] max-md:hidden [&_svg:not([class*='size-'])]:size-4">{icon}</span> : null}
    <span className="flex min-w-0 flex-1 flex-col leading-[1.35] md:flex-row md:items-center md:gap-3 max-md:gap-px max-md:leading-tight">
      <span className="font-medium text-[var(--t1)] [overflow-wrap:anywhere] md:min-w-0 md:flex-1 max-md:text-[0.96875rem]">{title}</span>
      {detail ? <span className={cn("text-[0.75rem] text-[var(--t3)] [overflow-wrap:anywhere] md:text-right max-md:text-[0.8125rem]", children ? "md:max-w-1/2" : "md:max-w-[calc(50%+0.25rem)]")}>{detail}</span> : null}
    </span>
    {children ? <span className="flex shrink-0 items-center justify-end gap-1 max-md:[&>[data-variant=outline]]:border-0 max-md:[&>[data-variant=outline]]:bg-transparent max-md:[&>[data-variant=outline]]:px-1.5 max-md:[&>[data-variant=outline]]:text-[0.9375rem] max-md:[&>[data-variant=outline]]:text-[var(--marca-tx)] max-md:[[data-enlaces]_&>[data-variant=outline]]:underline max-md:[&>[data-variant=danger]]:border-0 max-md:[&>[data-variant=danger]]:bg-transparent max-md:[&>[data-variant=danger]]:px-1.5 max-md:[&>[data-variant=danger]]:text-[0.9375rem] max-md:[&>[data-variant=danger]]:text-[var(--peligro)]">{children}</span> : null}
  </li>;
}
