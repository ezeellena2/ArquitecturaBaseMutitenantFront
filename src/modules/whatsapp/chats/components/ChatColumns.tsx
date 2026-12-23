import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { ChevronLeftIcon } from "@/shared/ui/icons";
import { Page } from "@/shared/ui/Page";
import { Surface } from "@/shared/ui/Surface";

/** El menú lateral también cambia el ancho útil. Medir antes de abrir o marcar leído el primer hilo. */
export function ChatLayout({ children }: { children: (single: boolean) => ReactNode }) {
  const { phone } = useAppChrome();
  const panel = useRef<HTMLDivElement>(null);
  const [single, setSingle] = useState<boolean>();
  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;
    const measure = () => {
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setSingle(element.clientWidth > 0 && element.clientWidth < 40 * rem);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [phone]);
  if (phone) return children(true);
  return <div className="h-full min-h-0 bg-[var(--s2)] p-4 lg:px-6 lg:py-5">
    <div ref={panel} className="flex h-full min-h-0 gap-3 lg:gap-4">{single !== undefined ? children(single) : null}</div>
  </div>;
}

/** Con una sola columna, la ruta del hilo sustituye la lista. */
export function ChatColumns({ title, summary, label, list, children, single, back }: {
  title: string; summary: ReactNode; label: string; list: ReactNode; children?: ReactNode;
  single: boolean; back: { to: string; label: string };
}) {
  const { phone } = useAppChrome();
  const inbox = <>
    <div data-slot="page-cover" className="relative isolate flex min-h-15 shrink-0 flex-col justify-center gap-1 px-4 py-3 text-[var(--superficie)] md:min-h-22">
      {!phone ? <h1 className="titulo-pagina text-2xl font-bold leading-tight">{title}</h1> : null}
      <div className="text-[0.8125rem] font-medium wrap-anywhere">{summary}</div>
    </div>
    <Surface className="@container flex min-h-0 flex-col overflow-hidden md:flex-1">{list}</Surface>
  </>;
  if (phone) return <Page title={title} phoneBody="gray">
    <div className="flex flex-col gap-3 p-3">{inbox}</div>
  </Page>;
  return <>
    {!single || !children ? <aside aria-label={label} className={single ? "flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto" : "flex min-w-0 flex-col gap-3 w-[41%] max-w-[30rem] overflow-y-auto"}>{inbox}</aside> : null}
    {children ? <Surface className="flex min-w-0 flex-1 flex-col overflow-hidden">
      {single ? <Button asChild variant="outline" size="sm" className="m-2 self-start"><Link to={back.to}><ChevronLeftIcon aria-hidden="true" className="size-4" />{back.label}</Link></Button> : null}
      <div className="flex min-h-0 flex-1">{children}</div>
    </Surface> : null}
  </>;
}
