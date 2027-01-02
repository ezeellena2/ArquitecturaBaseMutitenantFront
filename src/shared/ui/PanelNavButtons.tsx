/** Anterior y siguiente de lo que se lee al costado de una lista. Cada módulo aporta sus nombres y adónde va cada flecha. */
import { cn } from "@/shared/lib/utils";
import { ArrowNextIcon, ArrowPreviousIcon } from "./icons";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip";

export interface PanelNavTarget {
  readonly label: string;
  readonly tooltip: string;
  /** Nulo en un borde de la lista o mientras se ubica la fila. */
  readonly onSelect: (() => void) | null;
}

/**
 * Sin una de las dos, la flecha se apaga con `aria-disabled` y no con `disabled`: así no suelta el foco, y quien recorre con
 * Enter sigue en la misma flecha. `touch`, en el teléfono, las agranda para tocarlas.
 */
export function PanelNavButtons({ previous, next, touch = false }: {
  readonly previous: PanelNavTarget; readonly next: PanelNavTarget; readonly touch?: boolean;
}) {
  const arrows = [
    { key: "previous", Icon: ArrowPreviousIcon, ...previous },
    { key: "next", Icon: ArrowNextIcon, ...next },
  ];
  return (
    <TooltipProvider>
      {arrows.map(({ key, Icon, label, tooltip, onSelect }) => (
        <Tooltip key={key}>
          <TooltipTrigger asChild>
            <button type="button" aria-label={label} aria-disabled={onSelect ? undefined : true} onClick={() => onSelect?.()}
              className={cn("inline-flex shrink-0 items-center justify-center border border-[var(--borde2)] bg-[var(--superficie)] text-[var(--t1)] hover:bg-[var(--s2)] aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-[var(--superficie)]",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]",
                touch ? "size-11 rounded-[0.625rem]" : "size-8 rounded-[0.5rem]")}>
              <Icon strokeWidth={2} className="size-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom">{tooltip}</TooltipContent>
        </Tooltip>
      ))}
    </TooltipProvider>
  );
}
