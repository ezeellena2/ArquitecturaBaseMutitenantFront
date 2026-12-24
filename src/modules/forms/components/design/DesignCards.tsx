import { ChevronRight } from "lucide-react";
import { useId, type ComponentType, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { InformativeTooltip } from "@/shared/ui/InformativeTooltip";
import { Section } from "@/shared/ui/Section";

export interface DesignCardRow {
  readonly key: string;
  readonly icon: ComponentType<{ className?: string }>;
  readonly title: string;
  readonly detail: ReactNode;
  readonly destructive?: boolean;
  /** Por qué no se puede usar ahora: la fila va apagada, con su motivo en un tooltip (211). */
  readonly disabledReason?: string;
  /** Recibe la fila: el diálogo que abre le devuelve el foco al cerrar. */
  readonly onSelect: (trigger: HTMLButtonElement) => void;
}

/** Una tarjeta de «Diseño» (lienzo V4B-Editor): filas con ícono, nombre, lo que hay hoy y ›. Sin filas, no se dibuja. */
export function DesignCard({ title, icon: Icon, rows }: { title: string; icon: ComponentType<{ className?: string }>; rows: readonly DesignCardRow[] }) {
  if (rows.length === 0) return null;
  return <Section title={title} headingIcon={<Icon className="size-4" />}>
    <ul aria-label={title} className="m-0 list-none p-0">{rows.map(({ key, ...row }) => <DesignRow key={key} {...row} />)}</ul>
  </Section>;
}

function DesignRow({ icon: Icon, title, detail, destructive = false, disabledReason, onSelect }: Omit<DesignCardRow, "key">) {
  const id = useId();
  const off = disabledReason !== undefined;
  const button = <button type="button" aria-label={title} aria-describedby={`${id}-detail${off ? ` ${id}-reason` : ""}`}
    aria-disabled={off || undefined} onClick={off ? undefined : (event) => onSelect(event.currentTarget)}
    className={cn("flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--foco)] md:px-5",
      off ? "cursor-default opacity-55" : "hover:bg-[var(--s2)]")}>
    <span aria-hidden="true" className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
      destructive ? "bg-[var(--peligro-t)] text-[var(--peligro-tx)]" : "bg-[var(--marca-t)] text-[var(--marca-tx)]")}><Icon className="size-4" /></span>
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="text-sm font-semibold wrap-anywhere">{title}</span>
      <span id={`${id}-detail`} className="text-xs wrap-anywhere text-[var(--t2)]">{detail}</span>
    </span>
    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-[var(--t3)]" />
  </button>;
  return <li className="border-b border-[var(--borde)] last:border-b-0">
    {off ? <><InformativeTooltip text={disabledReason}>{button}</InformativeTooltip><span id={`${id}-reason`} hidden>{disabledReason}</span></> : button}
  </li>;
}
