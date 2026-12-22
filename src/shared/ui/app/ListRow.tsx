import { useId, type ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/shared/lib/utils";
import { Avatar } from "../Avatar";
import { DetailGrid } from "../DetailGrid";
import { PhoneIcon } from "../icons";

// Tableros M-* (.ap-fila): filas de borde a borde con hasta tres líneas, con la altura normal de la letra; la línea fina
// de abajo arranca donde empieza el texto si hay un círculo a la izquierda. Un texto largo baja de renglón y la fila crece,
// sin «…» (174). A la derecha del nombre, un dato chico
// («1 usuario», «27/09 10:42»). El ⋮ va solo si la fila tiene acciones; tocar la fila abre su ficha. Con el círculo de
// una persona (M-Usuarios y M-Empresa, .w-conv), el círculo va arriba, el correo en gris claro y la tercera línea en 12,5.
export function ListRow({ leading, title, meta, lines = [], trailing, to, onClick, className }: {
  leading?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  lines?: readonly ReactNode[];
  trailing?: ReactNode;
  to?: string;
  onClick?: () => void;
  className?: string;
}) {
  const person = Boolean(leading);
  const body = <>
    {leading}
    <span className="flex min-w-0 flex-1 flex-col gap-0.5 pr-2.5 leading-[normal]">
      {/* Por debajo de 360 (el teléfono de 320), el dato de la derecha baja debajo del título: si no, lo aprieta y lo corta. */}
      <span className="flex items-start justify-between gap-2 max-[22.5rem]:flex-col max-[22.5rem]:gap-0.5">
        <span className="min-w-0 flex-1 text-[0.96875rem] font-medium text-[var(--t1)] [overflow-wrap:anywhere]">{title}</span>
        {meta ? <span className="shrink-0 pt-0.5 text-[0.78125rem] text-[var(--t3)]">{meta}</span> : null}
      </span>
      {lines[0] ? <span className={cn("min-w-0 text-[0.875rem] [overflow-wrap:anywhere]", person ? "text-[var(--t3)]" : "text-[var(--t2)]")}>{lines[0]}</span> : null}
      {lines[1] ? <span className={cn("min-w-0 text-[var(--t3)] [overflow-wrap:anywhere]", person ? "text-[0.78125rem]" : "text-[0.8125rem]")}>{lines[1]}</span> : null}
    </span>
  </>;
  const bodyClass = cn("flex min-w-0 flex-1 gap-3.5 text-left", person ? "items-start" : "items-center");
  // Tableros M-Roles y M-Empresas (.ap-fila .ap-ib): en una fila sin círculo, el ⋮ va gris y 4 más afuera, a 14 del texto
  // (que guarda 10 más suyos: «1 usuario» queda a 24 del ⋮). En la de una persona (.w-conv) el texto llega a 14 del ⋮ con
  // esos 10 suyos.
  return <li className={cn("relative flex items-center gap-1 py-3 pr-1.5 pl-4 after:absolute after:right-0 after:bottom-0 after:h-px after:bg-[var(--borde)]",
    leading ? "after:left-18.5" : "gap-3.5 after:left-4 [&>[data-slot=row-actions]]:-mr-1 [&>[data-slot=row-actions]]:text-[var(--t2)]", className)}>
    {to ? <Link to={to} className={bodyClass}>{body}</Link>
      : onClick ? <button type="button" onClick={onClick} className={bodyClass}>{body}</button>
        : <span className={bodyClass}>{body}</span>}
    {trailing}
  </li>;
}

export interface ListCardField {
  /** El nombre del dato, el mismo que el encabezado de su columna en la compu. */
  label: string;
  value: ReactNode;
  /** Un dato largo (una fecha y hora, un motivo, varias personas) ocupa las dos columnas. */
  wide?: boolean;
}

// Tableros M-Filas-Base2, M-Usuarios-Base2 y Criterio-Tablas (.b2-tj, 263 y 291): en el teléfono, la fila de una lista es una
// tarjeta con el nombre en 16 y sus datos en la pieza común `DetailGrid` (2fr/3fr), sin datos unidos con «·» debajo del nombre.
// El ⋮ va arriba a la derecha, con 44 para tocar; tocar la tarjeta abre su ficha.
export function ListCard({ leading, title, fields, layout, trailing, footer, to, state, onClick, className }: {
  leading?: ReactNode;
  title: ReactNode;
  fields: readonly ListCardField[];
  layout?: "table" | "stacked";
  trailing?: ReactNode;
  /** Acción de la fila debajo de sus datos, por encima del área que abre la ficha. */
  footer?: ReactNode;
  to?: string;
  /** Lo que viaja en la navegación y no en la dirección (de dónde se llega a la ficha). */
  state?: unknown;
  onClick?: () => void;
  className?: string;
}) {
  const titleClass = cn("text-base leading-[1.3] font-semibold text-[var(--t1)] [overflow-wrap:anywhere]", layout === "stacked" && trailing && "pr-9");
  const heading = to
    ? <Link to={to} state={state} className={cn(titleClass, "after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-[var(--foco)]")}>{title}</Link>
    : <span className={titleClass}>{title}</span>;
  const body = <>
    {leading ? <span className="shrink-0">{leading}</span> : null}
    <span className={layout === "stacked" ? "contents" : "flex min-w-0 flex-1 flex-col"}>
      {heading}
      {fields.length > 0 ? <DetailGrid
        phone layout={layout}
        className={cn("mt-2", trailing && layout !== "stacked" ? "-mr-9" : undefined, layout === "stacked" && "col-span-2 mt-0 gap-x-2 [&_dt]:text-xs [&_dd]:mt-1 [&_dd]:text-sm")}
        items={fields.map((field) => ({ key: field.label, label: field.label, value: field.value, compact: !field.wide }))}
      /> : null}
    </span>
  </>;
  const bodyClass = layout === "stacked"
    ? "grid min-w-0 grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-left"
    : "flex min-w-0 gap-3.5 text-left";
  return <li className={cn("relative border-b border-[var(--borde)] bg-[var(--superficie)] py-3 pl-4", trailing && layout !== "stacked" ? "pr-13" : "pr-4", className)}>
    {onClick && !to ? <button type="button" onClick={onClick} className={cn(bodyClass, "w-full")}>{body}</button>
      : <span className={bodyClass}>{body}</span>}
    {footer ? <div className="relative z-10 mt-3 w-fit">{footer}</div> : null}
    {trailing ? <span className="absolute top-1 right-1 z-10 inline-flex [&>[data-slot=row-actions]]:text-[var(--t2)]">{trailing}</span> : null}
  </li>;
}

/** El disparador de consulta y el menú de acciones son controles hermanos. */
export function CompactPhoneRow({ identity, summary, trailing }: {
  identity: ReactNode;
  summary?: ReactNode;
  trailing?: ReactNode;
}) {
  return <li className="flex min-h-14 items-center gap-2 border-b border-[var(--borde)] py-1 pr-1 pl-3 last:border-none">
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
      {identity}
      <span className="ml-auto min-w-0 text-right text-xs wrap-anywhere empty:hidden">{summary}</span>
    </div>
    {trailing}
  </li>;
}

export function CompactIdentity({ id, leading, title, status, onOpen, label }: {
  label?: string;
  id: string;
  leading: ReactNode;
  title: ReactNode;
  status?: ReactNode;
  onOpen: (trigger: HTMLButtonElement) => void;
}) {
  const statusId = useId();
  return <div className="flex min-w-0 flex-[1_1_10rem] flex-wrap items-center gap-1.5">
    <button type="button" aria-haspopup="dialog" aria-label={label} aria-describedby={status ? statusId : undefined} data-detail-id={id} onClick={(event) => onOpen(event.currentTarget)}
      className="flex min-h-11 max-w-fit min-w-0 flex-[1_1_10rem] items-center gap-2 rounded-md text-left text-sm font-semibold text-[var(--t1)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--foco)]">
      {leading}<span className="min-w-0 wrap-anywhere">{title}</span>
    </button>
    {status ? <span id={statusId} className="inline-flex max-w-full shrink-0">{status}</span> : null}
  </div>;
}

/// El cuadrado de una persona en una fila (`Avatar`, en la marca); una invitación sin nombre, en gris: «@» si es por correo
/// y el teléfono si es por teléfono (M-Usuarios).
export function RowAvatar({ name, invitation, phone }: { name: string; invitation?: boolean; phone?: boolean }) {
  if (invitation && phone) return <Avatar size="row" muted initials="" icon={<PhoneIcon className="size-5" />} />;
  return <Avatar size="row" muted={invitation} initials={invitation ? "@" : name.trim().charAt(0).toUpperCase()} />;
}
