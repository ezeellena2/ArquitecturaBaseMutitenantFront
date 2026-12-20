import { useId, useRef, useState, type ComponentType, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { useAppChrome } from "./app/AppChrome";
import { ButtonRing } from "./button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./dropdown-menu";
import { TextWithEmails } from "./format/EmailText";
import { MoreVerticalIcon } from "./icons";
import { InformativeTooltip } from "./InformativeTooltip";

export interface RowAction {
  label: string;
  accessibleName: string;
  icon: ComponentType<{ className?: string }>;
  /** Recibe el ⋮ de la fila: un diálogo que se abre desde acá le devuelve el foco al cerrar (la opción se va con el menú). */
  onSelect: (trigger: HTMLButtonElement | null) => void;
  destructive?: boolean;
  hidden?: boolean;
  /** Por qué no se puede usar ahora, cuando se puede resolver: la opción va apagada, en gris y sin texto debajo, con el
   *  motivo en un tooltip sobre ella («Criterio · Menús», 116 y 211). */
  disabledReason?: string;
}

/**
 * Una opción del menú ⋮ en la compu: apagada (`disabledReason`) sigue en el recorrido del teclado con `aria-disabled` y
 * `aria-describedby`, en gris (aunque sea de peligro) y con su motivo en un tooltip que el clic, el toque, Enter o
 * Espacio abren sin ejecutar ni cerrar el menú («Criterio · Menús», 116 y 211).
 */
export function ActionMenuItem({ id, label, accessibleName, icon: Icon, destructive = false, disabledReason, onSelect }: {
  id: string;
  label: string;
  accessibleName?: string;
  icon?: ComponentType<{ className?: string }>;
  destructive?: boolean;
  disabledReason?: string;
  onSelect: () => void;
}) {
  const off = disabledReason !== undefined;
  const content = Icon
    ? <span className="inline-flex items-center gap-2"><Icon className={cn("size-4", destructive && !off ? "text-current" : "text-[var(--t3)]")} />{label}</span>
    : label;
  const item = (
    <DropdownMenuItem aria-label={accessibleName} variant={destructive && !off ? "destructive" : "default"}
      aria-disabled={off || undefined} aria-describedby={off ? id : undefined}
      className={off ? "text-[var(--t3)] focus:bg-transparent focus:text-[var(--t3)] [&_svg:not([class*='text-'])]:text-[var(--t3)]" : undefined}
      onSelect={(event) => { if (off) event.preventDefault(); else onSelect(); }}>
      {content}
      {off ? <span id={id} hidden>{disabledReason}</span> : null}
    </DropdownMenuItem>
  );
  return off ? <InformativeTooltip side="left" text={disabledReason}>{item}</InformativeTooltip> : item;
}

/// El nombre del disparador incluye el dato de la fila: "Acciones de Tomás Acosta".
/// Las opciones sin permiso se omiten y las destructivas quedan separadas al final. En el teléfono, el ⋮ abre una hoja
/// desde abajo con el dato de la fila (`title`, por ejemplo «Sofía Herrera») de título. Mientras una opción que va directo a
/// la red espera su respuesta (`pending`), el ⋮ cambia su dibujo por el aro, lo anuncia con `aria-busy` y no se abre (115).
export function RowActions({ label, title, actions, pending = false, showMenuTitle }: { label: string; title?: string; showMenuTitle?: boolean; actions: readonly RowAction[]; pending?: boolean }): ReactNode {
  const trigger = useRef<HTMLButtonElement>(null);
  const reasonId = useId();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { phone } = useAppChrome();
  const visible = actions.filter((action) => !action.hidden);
  if (visible.length === 0) return null;

  const regular = visible.filter((action) => !action.destructive);
  const destructive = visible.filter((action) => action.destructive);
  const button = <button
    ref={trigger}
    type="button"
    aria-label={label}
    title={label}
    aria-haspopup={phone ? "dialog" : undefined}
    aria-expanded={phone ? sheetOpen : undefined}
    aria-busy={pending || undefined}
    onClick={phone ? () => { if (!pending) setSheetOpen(true); } : undefined}
    data-slot="row-actions"
    // En el teléfono (tableros M-Usuarios, M-Empresa y M-Configuracion, .ap-ib): el ⋮ de 20, casi negro, en un botón de 44;
    // en una fila sin círculo (M-Roles, M-Empresas), ListRow lo pasa a gris.
    className="inline-flex size-8 items-center justify-center rounded-[0.5rem] max-md:size-11 max-md:rounded-full max-md:text-[var(--t1)] border border-transparent bg-transparent text-[var(--t3)] hover:border-[var(--borde)] hover:bg-[var(--superficie)] hover:text-[var(--t1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]"
  >
    {pending ? <ButtonRing /> : <MoreVerticalIcon className="size-4.5 max-md:size-5" />}
  </button>;

  if (phone) return <>
    {button}
    <PhoneActionsSheet open={sheetOpen} onOpenChange={setSheetOpen} label={label} title={title ?? label} regular={regular} destructive={destructive} reasonId={reasonId}
      onSelect={(action) => { setSheetOpen(false); action.onSelect(trigger.current); }} />
  </>;

  return (
    <DropdownMenu open={menuOpen && !pending} onOpenChange={(open) => setMenuOpen(open && !pending)}>
      <DropdownMenuTrigger asChild>{button}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label={label}>
        {showMenuTitle && title ? <DropdownMenuLabel className="max-w-64 whitespace-normal wrap-anywhere"><TextWithEmails value={title} /></DropdownMenuLabel> : null}
        {regular.map((action, index) => <ActionMenuItem key={`${reasonId}-r${index}`} id={`${reasonId}-r${index}`} label={action.label}
          accessibleName={action.accessibleName} icon={action.icon} disabledReason={action.disabledReason} onSelect={() => action.onSelect(trigger.current)} />)}
        {regular.length > 0 && destructive.length > 0 ? <DropdownMenuSeparator /> : null}
        {destructive.map((action, index) => <ActionMenuItem key={`${reasonId}-d${index}`} id={`${reasonId}-d${index}`} label={action.label}
          accessibleName={action.accessibleName} icon={action.icon} destructive disabledReason={action.disabledReason} onSelect={() => action.onSelect(trigger.current)} />)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Lo que la hoja del teléfono necesita de una opción: su texto y, si va apagada, su motivo. */
export type PhoneSheetAction = Pick<RowAction, "label" | "accessibleName" | "disabledReason">;

/// Tableros M-Empresa («Invitación: acciones»), M-Cuenta-Metodo y M-Cuenta-Plat («Operador: acciones») (.ap-hoja
/// .ap-acciones): en el teléfono el ⋮ abre una hoja desde abajo, con el dato de la fila o de la ficha de título y sin ✕;
/// cada opción mide 54, con letra de 16,5 y una línea entre ellas; las de peligro van al final, en rojo, después de una
/// franja gris. Un toque afuera la cierra, como un menú. La usan RowActions y el ⋮ de la barra de una ficha o de una lista
/// (Page), sin íconos («Criterio · Menús», v136).
export function PhoneActionsSheet<T extends PhoneSheetAction>({ open, onOpenChange, label, title, regular, destructive, reasonId, onSelect }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  title: string;
  regular: readonly T[];
  destructive: readonly T[];
  reasonId: string;
  onSelect: (action: T) => void;
}) {
  // Tablero M-WA-Chats-Formulario (.ap-menu span.off): apagada, en gris y sin texto debajo; tocarla muestra su motivo en
  // un tooltip sobre ella, como en la compu (116 y 211), y el lector lo lee como su descripción.
  const option = (action: T, danger: boolean, id: string) => {
    const off = action.disabledReason !== undefined;
    const button = <button key={action.label} type="button" role="menuitem" aria-label={action.accessibleName}
      aria-disabled={off || undefined} aria-describedby={off ? id : undefined}
      onClick={off ? undefined : () => onSelect(action)}
      className={cn("flex min-h-13.5 w-full items-center border-t border-[var(--borde)] px-5 text-left text-[1.03125rem] first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--foco)]",
        off ? "cursor-default text-[var(--t3)]" : danger ? "text-[var(--peligro)]" : "text-[var(--t1)]")}>
      {action.label}
      {off ? <span id={id} hidden>{action.disabledReason}</span> : null}
    </button>;
    return off ? <InformativeTooltip key={action.label} text={action.disabledReason}>{button}</InformativeTooltip> : button;
  };
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent size="sm" showCloseButton={false} aria-describedby={undefined} onInteractOutside={() => onOpenChange(false)}>
      <DialogHeader><DialogTitle><TextWithEmails value={title} /></DialogTitle></DialogHeader>
      <div role="menu" aria-label={label} className="flex flex-col pb-[calc(2.125rem+env(safe-area-inset-bottom))]">
        {regular.map((action, index) => option(action, false, `${reasonId}-r${index}`))}
        {regular.length > 0 && destructive.length > 0 ? <div role="separator" className="h-2 border-t border-[var(--borde)] bg-[var(--s2)]" /> : null}
        {destructive.map((action, index) => option(action, true, `${reasonId}-d${index}`))}
      </div>
    </DialogContent>
  </Dialog>;
}
