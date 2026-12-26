import * as React from "react"
import { cn } from "cn"
import { Tabs as TabsPrimitive } from "radix-ui"
import { NumberText } from "./format/NumberText"

// Tablero «Criterio · Marco», Pestañas: una por cada grupo de datos de una ficha, o dos vistas del mismo contenido; con
// un solo grupo, no hay barra. `Page` las arma con los grupos de `tabs`, para toda ficha.
// En la compu abren el contenido de la página, debajo de la banda (tablero Empresa);
// en el teléfono, en su banda blanca. El contorno y el fondo suave señalan la pestaña activa.
// Con el teclado, las flechas recorren las pestañas y Enter o Espacio abren la enfocada (`manual`). Si se abriera con solo
// tomar el foco, «Seguir editando» no dejaría seguir: el aviso le devuelve el foco a la pestaña tocada y volvería a salir.

// La pestaña que la persona acaba de abrir. Si con eso cambia la pantalla, o pasa por una carga, la fila que tenía el foco se
// va: la nueva lo retoma en la misma pestaña, para no recorrer todo otra vez con el teclado. Vale hasta lo próximo que haga la
// persona o hasta que vaya y vuelva por el historial, así entrar por un enlace no mueve el foco. Lo que conteste en un diálogo
// («Salir sin guardar») todavía es parte de abrirla.
let openedTab: string | undefined

function forgetOpenedTab(event: Event) {
  if (event.target instanceof Element && event.target.closest("[role=dialog]")) return
  openedTab = undefined
}

function rememberOpenedTab(value: string) {
  openedTab = value
  // Volver a sumar el mismo oyente no lo repite.
  for (const type of ["keydown", "pointerdown", "popstate"]) window.addEventListener(type, forgetOpenedTab, true)
}

function Tabs({
  className,
  onValueChange,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      activationMode="manual"
      onValueChange={(value) => { rememberOpenedTab(value); onValueChange?.(value) }}
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  )
}

/** Trae a la vista la pestaña activa, con 12 px de aire del lado del que venía cortada. */
function revealActive(list: HTMLElement) {
  const active = list.querySelector("[data-state=active]")
  if (!active) return
  const box = list.getBoundingClientRect()
  const tab = active.getBoundingClientRect()
  if (tab.right > box.right) list.scrollLeft += tab.right - box.right + 12
  else if (tab.left < box.left) list.scrollLeft -= box.left - tab.left + 12
}

// Si las pestañas no entran, se desplaza la fila sin ensanchar la página, y la activa queda siempre a la vista.
function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  const list = React.useRef<HTMLDivElement>(null)
  const shown = React.useRef<Element | null>(null)
  const sizes = React.useRef<{ observer: ResizeObserver; seen: WeakSet<Element> } | null>(null)
  React.useEffect(() => {
    // La letra, la cantidad y el ancho llegan después de abrir y corren la fila: se mide de nuevo cuando cambia un tamaño.
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => { if (list.current) revealActive(list.current) })
    sizes.current = { observer, seen: new WeakSet() }
    return () => { observer.disconnect(); sizes.current = null }
  }, [])
  React.useEffect(() => {
    if (!list.current) return
    if (sizes.current) for (const element of [list.current, ...list.current.querySelectorAll("[role=tab]")]) {
      // Volver a observar lo ya observado avisa de nuevo, y eso le sacaría a la persona su desplazamiento.
      if (sizes.current.seen.has(element)) continue
      sizes.current.seen.add(element)
      sizes.current.observer.observe(element)
    }
    const active = list.current.querySelector("[data-state=active]")
    // Solo al cambiar: si no, le sacaría a la persona el desplazamiento que hizo a mano.
    if (!active || active === shown.current) return
    shown.current = active
    revealActive(list.current)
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
  value,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  const trigger = React.useRef<HTMLButtonElement>(null)
  // Solo cuando la pestaña aparece, también si una carga la había escondido (Suspense): al pasar a otra de la misma fila, el foco
  // lo da el navegador.
  React.useLayoutEffect(() => {
    if (value === openedTab && trigger.current?.dataset.state === "active" && document.activeElement === document.body) {
      trigger.current.focus({ preventScroll: true })
    }
  }, [value])
  return (
    <TabsPrimitive.Trigger
      ref={trigger}
      value={value}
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
      className={cn("flex-1 rounded-[0.5rem] outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--foco)]", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabCount, TabsContent }
