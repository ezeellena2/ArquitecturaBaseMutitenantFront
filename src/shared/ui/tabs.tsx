import * as React from "react"
import { cn } from "cn"
import { Tabs as TabsPrimitive } from "radix-ui"
import { NumberText } from "./format/NumberText"

// Tablero «Criterio · Marco», Pestañas: una por cada grupo de datos de una ficha, o dos vistas del mismo contenido; con
// un solo grupo, no hay barra. `Page` las arma con los grupos de `tabs`, para toda ficha.
// En la compu abren el contenido de la página, debajo de la banda (tablero Empresa);
// en el teléfono, en su banda blanca. El contorno y el fondo suave señalan la pestaña activa.

function Tabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  )
}

// Si las pestañas no entran, se desplaza la fila sin ensanchar la página, y la activa queda siempre a la vista.
function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  const list = React.useRef<HTMLDivElement>(null)
  const shown = React.useRef<Element | null>(null)
  React.useEffect(() => {
    const active = list.current?.querySelector<HTMLElement>("[data-state=active]") ?? null
    // Solo al cambiar: si no, le sacaría a la persona el desplazamiento que hizo a mano.
    if (!list.current || !active || active === shown.current) return
    shown.current = active
    const box = list.current.getBoundingClientRect()
    const tab = active.getBoundingClientRect()
    if (tab.right > box.right) list.current.scrollLeft += tab.right - box.right
    else if (tab.left < box.left) list.current.scrollLeft -= box.left - tab.left
  })
  return (
    <TabsPrimitive.List
      ref={list}
      data-slot="tabs-list"
      className={cn("inline-flex h-11 w-full items-center justify-start gap-1.5 overflow-x-auto bg-transparent p-0 text-[0.875rem] max-md:grid max-md:h-[3.15625rem] max-md:auto-cols-[minmax(max-content,1fr)] max-md:grid-flow-col max-md:gap-1 max-md:[scrollbar-width:none]", className)}
      {...props}
    />
  )
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[0.5rem] border border-transparent px-3 text-[0.875rem] font-medium whitespace-nowrap text-[var(--t2)] transition-colors hover:bg-[var(--s3)] hover:text-[var(--t1)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--foco)] disabled:pointer-events-none disabled:opacity-50 max-md:h-11 max-md:px-3.5 max-md:text-[0.9375rem] max-md:font-semibold",
        "data-[state=active]:border-[var(--marca)] data-[state=active]:bg-[var(--marca-t)] data-[state=active]:font-semibold data-[state=active]:text-[var(--marca-tx)]",
        className
      )}
      {...props}
    />
  )
}

/** La cantidad de una pestaña: en gris, al lado del nombre, sin etiqueta; un número, con los separadores de la cultura. */
function TabCount({ children }: { children: React.ReactNode }) {
  // El espacio separa el número del nombre para el lector de pantalla («Miembros 6»); en pantalla lo separa el gap.
  return <>{" "}<span data-slot="tab-count" className="font-normal text-[var(--t3)] max-md:font-medium">{typeof children === "number" ? <NumberText value={children} /> : children}</span></>
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1 outline-none", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabCount, TabsContent }
