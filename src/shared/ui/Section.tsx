import { Plus } from "lucide-react";
import { createContext, useContext, useId, type ComponentType, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { useAppChrome } from "./app/AppChrome";
import { Button } from "./button";
import { InfoTip } from "./InfoTip";

type SectionPhone = "card" | "inset" | "untitled" | "loose";

interface SectionProps {
  title: string;
  /** Cabecera integrada de la variante V7B. */
  headingIcon?: ReactNode;
  /** A lo sumo una acción chica: «Agregar dominio», «Sumar empresa». Apagada por algo que no es obvio, `disabledReason` dice
   * por qué, como en `Button` (211). En la compu lleva el «+»; otra acción trae su dibujo en `icon` (el de reenviar, en
   * «Reenviar invitación»), y una que va directo a la red muestra que trabaja con `pending` (115). */
  action?: { label: string; onClick: () => void; disabled?: boolean; disabledReason?: string; icon?: ComponentType<{ className?: string; strokeWidth?: number }>;
    pending?: boolean; pendingLabel?: string };
  /** Lo que cuenta la caja, en gris a la derecha del título: «1 de 2 elegidos». */
  meta?: ReactNode;
  /** Solo en la compu: varios botones a la derecha del encabezado, cuando el tablero los dibuja ahí (FRM-Editor-Reglas:
   * «Historial», «Agregar regla» y «Guardar reglas»). En el teléfono la pantalla los pone donde dibuja su tablero. */
  tools?: ReactNode;
  /** La ayuda que sirve (116): una (i) junto al título, con su tooltip; es la descripción de la caja. */
  help?: string;
  /** Agrupa controles relacionados dentro de otro formulario. */
  role?: "group";
  /**
   * En el teléfono: `card` es una tarjeta blanca sobre gris (M-Pagina-Org, M-Usuario, M-Cuenta); `inset`, la tarjeta
   * dentro de una página blanca con margen (M-Configuracion, M-Rol); `untitled`, los campos sueltos sin título a la
   * vista (los datos de M-Configuracion y M-Rol); `loose`, el título gris arriba y los campos sueltos, sin tarjeta (M-FRM-Catalogo,
   * «El catálogo»).
   */
  phone?: SectionPhone;
  children: ReactNode;
}

const SectionPhoneContext = createContext<SectionPhone>("card");

/// Una caja por tema («Criterio · Formularios»): en la compu, con el título en el encabezado arena de 40 y la acción
/// chica a la derecha; en el teléfono (tableros M-*, .ap-gtit y .ap-grupo), el título gris arriba, la acción en texto
/// y debajo una tarjeta blanca o los campos sueltos.
export function Section({ title, headingIcon, action, meta, tools, help, role, phone = "card", children }: SectionProps) {
  const id = useId();
  const helpId = `${id}-help`;
  const describedBy = help ? helpId : undefined;
  // Con ayuda, la (i) va junto al título; sin ayuda, el título va solo, como siempre.
  const titled = (heading: ReactNode) => help ? <span className="inline-flex items-center gap-1">{heading}<InfoTip id={helpId} text={help} title={title} /></span> : heading;
  const chrome = useAppChrome();
  // Los íconos propios (`shared/ui/icons`) ya van escondidos para el lector.
  const ActionIcon = action?.icon;
  const actionIcon = ActionIcon ? <ActionIcon className="size-3.5" strokeWidth={2.25} /> : <Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} />;
  const body = <SectionPhoneContext.Provider value={phone}>{children}</SectionPhoneContext.Provider>;

  if (chrome.phone && !headingIcon) {
    if (phone === "untitled") return <section role={role} aria-labelledby={id} className="flex flex-col">
      <h2 id={id} className="sr-only">{title}</h2>
      {body}
    </section>;
    if (phone === "loose") return <section role={role} aria-labelledby={id} aria-describedby={describedBy} className="flex flex-col">
      {titled(<h2 id={id} className="mt-1.5 mb-2 px-1 text-[0.84375rem] leading-[normal] font-semibold text-[var(--t2)]">{title}</h2>)}
      {body}
    </section>;
    return <section role={role} aria-labelledby={id} aria-describedby={describedBy} className="flex flex-col">
      <div className={cn("mb-2 flex items-center justify-between gap-3 leading-[normal]", phone === "card" ? "mx-5 mt-4.5" : "mt-1.5")}>
        {titled(<h2 id={id} className="text-[0.84375rem] font-semibold text-[var(--t2)]">{title}</h2>)}
        {meta ? <span className="text-[0.84375rem] text-[var(--t3)]">{meta}</span> : null}
        {action ? <Button type="button" variant="link" onClick={action.onClick} disabled={action.disabled} disabledReason={action.disabledReason}
          pending={action.pending} pendingLabel={action.pendingLabel}
          className="text-[0.90625rem] font-semibold text-[var(--marca-tx)] disabled:opacity-45">{action.label}</Button> : null}
      </div>
      <div className={cn("overflow-hidden rounded-[0.875rem] bg-[var(--superficie)] shadow-[0_0_0_1px_var(--borde)]", phone === "card" ? "mx-4" : "")}>{body}</div>
    </section>;
  }

  // «Criterio · Formularios» (.caja2) y tableros Configuración y Página pública (.w-caja): la caja de un formulario lleva
  // borde y 12 de radio, sin sombra; la sombra suave es de las tablas (Surface).
  return <div className={cn("overflow-hidden rounded-[0.75rem] border border-[var(--borde)] bg-[var(--superficie)]", headingIcon && "rounded-2xl")}>
    <section role={role} aria-labelledby={id} aria-describedby={describedBy}>
      {/* «Criterio · Tablas» (.lista .cab) y tableros Cuenta, Usuario y Configuración (.w-cab): 16 a la izquierda y 4 a la
          derecha, con el botón chico a 4 del borde; lo que cuenta la caja, a 16 (4 y 12 suyos). */}
      <header className={headingIcon ? "flex min-h-13 flex-wrap items-center justify-between gap-x-2 border-b border-[var(--borde-cab)] bg-[var(--cab)] px-3 py-1 text-sm font-semibold md:px-5" : "flex min-h-10 items-center justify-between gap-3 border-b border-[var(--borde-cab)] bg-[var(--cab)] pr-1 pl-4 text-[0.8125rem] font-semibold text-[var(--t1)]"}>
        {titled(<h2 id={id} className={headingIcon ? "flex min-h-9 items-center gap-2" : undefined}>{headingIcon ? <span aria-hidden="true" className="text-[var(--marca-tx)]">{headingIcon}</span> : null}{title}</h2>)}
        {/* Tablero Rol (.w-cab > span): lo que cuenta la caja, en 13 y peso 500, gris claro. */}
        {meta ? <span className="pr-3 text-[0.8125rem] font-medium text-[var(--t2)]">{meta}</span> : null}
        {action ? <Button type="button" variant={headingIcon ? "link" : "outline"} className={headingIcon ? "min-h-11 text-[var(--marca-tx)]" : undefined} size="sm" onClick={action.onClick} disabled={action.disabled} disabledReason={action.disabledReason}
          pending={action.pending} pendingLabel={action.pendingLabel}>{actionIcon}{action.label}</Button> : null}
        {tools ? <span className="flex shrink-0 flex-wrap items-center justify-end gap-2 py-1.5 pr-1">{tools}</span> : null}
      </header>
      {body}
    </section>
  </div>;
}

/// Los campos de una caja de formulario («Criterio · Formularios», «Adentro de la caja»): en la compu, 16 arriba y 20 a
/// los costados y abajo. En el teléfono, 14 arriba y abajo y 16 a los costados en una tarjeta, o nada si los campos van
/// sueltos (`untitled`). El orden de los campos y su separación los pone quien la usa (`className`).
export function SectionFields({ className, children }: { className?: string; children: ReactNode }) {
  const { phone } = useAppChrome();
  const mode = useContext(SectionPhoneContext);
  return <div className={cn(phone ? (mode === "untitled" || mode === "loose" ? "p-0" : "px-4 py-3.5") : "px-5 pt-4 pb-5", className)}>{children}</div>;
}
