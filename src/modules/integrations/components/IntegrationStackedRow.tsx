import type { ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/shared/lib/utils";
import { DetailGrid } from "@/shared/ui/DetailGrid";

interface IntegrationStackedField {
  label: string;
  value: ReactNode;
  compact?: boolean;
}

/** Los rótulos van arriba del valor en las filas móviles de Integraciones y Comentarios del agente del F0. */
export function IntegrationStackedRow({ title, fields, actions, to }: {
  title: string;
  fields: readonly IntegrationStackedField[];
  actions?: ReactNode;
  to?: string;
}) {
  const titleClass = "min-w-0 text-base font-semibold leading-[1.3] text-[var(--t1)] [overflow-wrap:anywhere]";
  return <li className="relative border-b border-[var(--borde)] bg-[var(--superficie)] px-4 py-3.5">
    <div className="flex items-start justify-between gap-2">
      {to ? <Link to={to} className={cn(titleClass, "after:absolute after:inset-0 focus-visible:outline-[var(--foco)]")}>{title}</Link>
        : <span className={titleClass}>{title}</span>}
      {actions ? <span className="relative z-10 -my-2 -mr-2 inline-flex">{actions}</span> : null}
    </div>
    <DetailGrid layout="stacked" className="mt-2" items={fields.map((field) => ({ ...field, key: field.label }))} />
  </li>;
}
