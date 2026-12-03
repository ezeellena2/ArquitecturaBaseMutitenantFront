import type { ReactNode } from "react";

/// Cabecera de color con el saludo y la organización, y la hoja blanca redondeada debajo (M-Inicio-Org, M-Inicio-Miembro
/// y M-Error-Org «Sin permiso en Inicio»).
export function PhoneHomeSheet({ greeting, organizationName, bell, children }: {
  greeting: string;
  organizationName: string;
  bell?: ReactNode;
  children: ReactNode;
}) {
  return <div className="flex min-h-full flex-col">
    <div className="relative bg-[var(--marca)] pt-2.5 pr-17 pb-11.5 pl-5 text-[var(--superficie)]">
      {bell ? <div className="absolute top-2 right-4">{bell}</div> : null}
      <span className="block wrap-break-word text-[0.9375rem] leading-[normal] opacity-80">{greeting}</span>
      <h1 className="mt-0.5 wrap-break-word text-[1.75rem] leading-[1.15] font-bold tracking-[-0.02em]">{organizationName}</h1>
    </div>
    <div className="relative z-[1] -mt-6.5 flex flex-1 flex-col overflow-hidden rounded-t-[1.5rem] bg-[var(--superficie)]">
      {children}
    </div>
  </div>;
}
