/** Un renglón del permiso (IA-CtxCuenta): qué teléfono, qué pasa con él y su botón. */
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

export function ConsentRow({ title, detail, long = false, children }: {
  title: string; detail: string;
  /** El texto del botón es largo: en el teléfono baja a su propio renglón. */
  long?: boolean;
  children?: ReactNode;
}) {
  return <div className={cn("flex items-center gap-4 border-b border-[var(--borde)] px-4 py-3.5 last:border-b-0 md:px-5", long && "max-md:flex-col max-md:items-start max-md:gap-3")}>
    <div className="min-w-0 flex-1 wrap-anywhere">
      <p className="text-[0.875rem] font-semibold text-[var(--t1)] max-md:text-[0.9375rem]">{title}</p>
      <p className="mt-0.5 max-w-140 text-[0.8125rem] text-[var(--t2)] max-md:text-[0.84375rem]">{detail}</p>
    </div>
    {children ? <div className="shrink-0 max-md:[&>*]:h-11">{children}</div> : null}
  </div>;
}
