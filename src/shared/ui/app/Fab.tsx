import { Plus } from "lucide-react";
import { Link } from "react-router";

// Tableros M-* (.ap-fab): crear algo nuevo es un «+» de 56 abajo a la derecha, a 25 de la línea de arriba de la barra de
// abajo (68 de alto más la raya de inicio, que en el teléfono es el margen seguro). Con un aviso a la vista sube hasta quedar
// arriba de él (M-WA-Difusiones, `.ap:has(.f-snack) .ap-fab`); lo mide toastClearance.ts.
const fabClass = "fixed print:hidden right-4 bottom-[max(calc(5.8125rem+env(safe-area-inset-bottom)),calc(var(--sobre-los-avisos,0px)+0.8125rem))] transition-[bottom] motion-reduce:transition-none z-30 inline-flex size-14 items-center justify-center rounded-2xl border border-[var(--marca-boton-borde)] bg-[var(--marca-boton)] text-[var(--marca-boton-tx)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]";

/** Botón flotante «+» de creación rápida en el celular, que sube automáticamente sobre los avisos. */
export function Fab({ label, onClick, to }: { label: string; onClick?: () => void; to?: string }) {
  const icon = <Plus className="size-6.5" strokeWidth={2} aria-hidden="true" />;
  return to
    ? <Link to={to} aria-label={label} title={label} className={fabClass}>{icon}</Link>
    : <button type="button" aria-label={label} title={label} onClick={onClick} className={fabClass}>{icon}</button>;
}
