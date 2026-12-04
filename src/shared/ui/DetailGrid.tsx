import { Fragment, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

export interface DetailGridItem {
  key: string;
  label: ReactNode;
  value: ReactNode;
  valueClassName?: string;
}

/**
 * La única pieza de datos de etiqueta y valor («Criterio · Tablas», decisión 291): una tabla de dos columnas con la columna
 * izquierda tintada (`1fr/2fr` en la compu, `2fr/3fr` en el teléfono). Con `flush` va de borde a borde dentro de una caja,
 * sección o tarjeta. Quien la usa entrega los rótulos traducidos y los datos ya formateados.
 */
export function DetailGrid({
  items,
  flush = false,
  phone = false,
  className,
  "aria-label": ariaLabel,
}: {
  items: readonly DetailGridItem[];
  flush?: boolean;
  phone?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  if (items.length === 0) return null;
  const padding = phone ? "px-2 py-1.5" : "px-3 py-2 max-md:px-2 max-md:py-1.5";
  return <dl
    aria-label={ariaLabel}
    className={cn(
      "m-0 grid gap-0 overflow-hidden bg-[var(--superficie)] text-[0.8125rem] leading-[1.4]",
      flush ? "rounded-none border-0" : "rounded-[0.25rem] border border-[var(--borde2)]",
      phone ? "grid-cols-[minmax(min-content,2fr)_3fr]" : "grid-cols-[minmax(min-content,1fr)_2fr] max-md:grid-cols-[minmax(min-content,2fr)_3fr]",
      className,
    )}
  >
    {items.map((item, index) => {
      const top = index > 0 ? "border-t border-[var(--borde)]" : undefined;
      return <Fragment key={item.key}>
        <dt className={cn("m-0 min-w-0 border-r border-[var(--borde)] bg-[var(--fila-alterna)] font-normal text-[var(--t2)] [overflow-wrap:anywhere]", padding, top)}>
          {item.label}
        </dt>
        <dd className={cn("m-0 min-w-0 text-[var(--t1)] [overflow-wrap:anywhere]", padding, top, item.valueClassName)}>
          {item.value}
        </dd>
      </Fragment>;
    })}
  </dl>;
}
