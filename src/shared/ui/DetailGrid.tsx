import { Fragment, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

export interface DetailGridItem {
  key: string;
  label: ReactNode;
  value: ReactNode;
  valueClassName?: string;
  /** En la variante apilada, comparte el renglón con otro dato compacto. */
  compact?: boolean;
}

/** Más letras que cualquier palabra común («Internacionalización», 20). */
const longWord = /\S{21}/;

/**
 * La única pieza de datos de etiqueta y valor («Criterio · Tablas», decisión 291): una tabla de dos columnas con la columna
 * izquierda tintada (`1fr/2fr` en la compu, `2fr/3fr` en el teléfono). Con `flush` va de borde a borde dentro de una caja,
 * sección o tarjeta. La variante apilada conserva la semántica de etiqueta y valor en las filas móviles de Integraciones.
 * Quien la usa entrega los rótulos traducidos y los datos ya formateados.
 */
export function DetailGrid({
  items,
  flush = false,
  phone = false,
  layout = "table",
  wholeLabels = false,
  className,
  "aria-label": ariaLabel,
}: {
  items: readonly DetailGridItem[];
  flush?: boolean;
  phone?: boolean;
  layout?: "table" | "stacked" | "summary";
  /** La palabra más larga de un rótulo ensancha su columna en vez de partirse. Una sin espacios de más de 20 letras se parte
   * igual, para no dejar sin lugar al valor. */
  wholeLabels?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  if (items.length === 0) return null;
  // Consulta breve. Al no entrar un valor junto al rótulo pasa a la línea siguiente.
  if (layout === "summary") return <dl aria-label={ariaLabel} className={cn("divide-y divide-[var(--borde)] border-t border-[var(--borde)] text-sm", className)}>
    {items.map(({ key, label, value, valueClassName }) => <div key={key} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3">
      <dt className="text-[var(--t2)]">{label}</dt>
      <dd className={cn("min-w-0 text-right font-medium wrap-anywhere", valueClassName)}>{value}</dd>
    </div>)}
  </dl>;
  if (layout === "stacked") return <dl aria-label={ariaLabel} className={cn("m-0 grid grid-cols-2 gap-x-3 gap-y-2.5", className)}>
    {items.map(({ key, label, value, valueClassName, compact }) => <div key={key} className={cn("min-w-0", !compact && "col-span-2")}>
      <dt className="text-[0.8125rem] text-[var(--t2)]">{label}</dt>
      <dd className={cn("min-w-0 text-[0.9375rem] leading-[1.3] [overflow-wrap:anywhere]", valueClassName)}>{value}</dd>
    </div>)}
  </dl>;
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
        {/* Con `anywhere`, el `min-content` de la columna mide una letra; con `break-word`, la palabra más larga. */}
        <dt className={cn("m-0 min-w-0 border-r border-[var(--borde)] bg-[var(--fila-alterna)] font-normal text-[var(--t2)]",
          wholeLabels && typeof item.label === "string" && !longWord.test(item.label) ? "wrap-break-word" : "[overflow-wrap:anywhere]", padding, top)}>
          {item.label}
        </dt>
        <dd className={cn("m-0 min-w-0 text-[var(--t1)] [overflow-wrap:anywhere]", padding, top, item.valueClassName)}>
          {item.value}
        </dd>
      </Fragment>;
    })}
  </dl>;
}
