import * as React from "react"
import { cn } from "cn"

/// `refreshing` («Criterio · Tablas», Cuando vuelve a leer): la tabla avisa que trabaja (`aria-busy`). Su encabezado corre
/// la línea y su cuerpo queda atenuado y fuera de alcance, cada uno con su `refreshing`.
function Table({ className, refreshing, ...props }: React.ComponentProps<"table"> & { refreshing?: boolean }) {
  return (
    <div
      data-slot="table-container"
      // «Criterio · Tablas» (137): la tabla cierra abajo con la línea de su última fila, salvo que toque el borde de su caja.
      // Con un aviso (`TableNotice`), la caja da su ancho a la vista (`cqw`), que no crece con el de la tabla.
      className="relative w-full overflow-x-auto has-data-[slot=table-notice]:[container-type:inline-size] last:[&_tbody>tr:last-child]:border-b-0"
    >
      <table
        data-slot="table"
        aria-busy={refreshing || undefined}
        className={cn("w-full caption-bottom text-[0.8125rem]", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, refreshing, ...props }: React.ComponentProps<"thead"> & { refreshing?: boolean }) {
  return (
    <thead
      data-slot="table-header"
      data-refreshing={refreshing || undefined}
      className={cn("[&_tr]:border-b", refreshing && "tabla-relee", className)}
      {...props}
    />
  )
}

/// Mientras vuelve a leer, lo que estaba se ve atenuado y no se puede tocar ni enfocar (`inert`).
function TableBody({ className, refreshing, ...props }: React.ComponentProps<"tbody"> & { refreshing?: boolean }) {
  return (
    <tbody
      data-slot="table-body"
      inert={refreshing || undefined}
      className={cn(refreshing && "opacity-50", className)}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        // `group/fila`: una columna fija (`pinned`) repite el fondo de su fila con los mismos estados, así no se ve a través.
        "group/fila border-b transition-colors even:bg-[var(--fila-alterna)] hover:bg-[var(--fila-hover)] has-aria-expanded:bg-[var(--fila-hover)] data-[state=selected]:bg-[var(--marca-t)]",
        className
      )}
      {...props}
    />
  )
}

/// «Criterio · Tablas» (137): una columna fija al desplazar a lo ancho. Queda pegada a su lado, corrida lo que ocupan las
/// fijas que tiene antes de ese lado (`offset`, por ejemplo «3rem» o «0rem»), por encima de las que pasan debajo y con el fondo
/// de su fila sobre la superficie de la caja. La línea entre columnas la pone la tabla que la usa (`EditableTable` y `DataTable`).
type TablePinned = { side: "left" | "right"; offset: string }

interface PinnableColumn {
  readonly id: string
  readonly pinned?: "left" | "right"
  readonly width?: string
}

function pinnedWidthOf(column: PinnableColumn, owner: string): string {
  if (column.width == null) {
    throw new Error(`${owner}: la columna fija «${column.id}» tiene otra fija después y necesita width.`)
  }
  return column.width
}

function pinnedOffsetOf(before: readonly PinnableColumn[], owner: string): string {
  const widths = before.map((column) => pinnedWidthOf(column, owner))
  if (widths.length === 0) return "0px"
  return widths.length === 1 ? widths[0]! : `calc(${widths.join(" + ")})`
}

/// Dónde queda cada fija: corrida lo que ocupan las fijas que tiene antes, desde su lado.
function pinnedLayout(columns: readonly PinnableColumn[], owner = "Table"): (TablePinned | undefined)[] {
  const left = columns.filter((column) => column.pinned === "left").length
  const right = columns.filter((column) => column.pinned === "right").length
  if (columns.slice(0, left).some((column) => column.pinned !== "left")
    || columns.slice(columns.length - right).some((column) => column.pinned !== "right")) {
    throw new Error(`${owner}: las columnas fijas van juntas, al principio o al final.`)
  }
  return columns.map((column, index) => {
    if (column.pinned == null) return undefined
    const before = column.pinned === "left" ? columns.slice(0, index) : columns.slice(index + 1)
    return { side: column.pinned, offset: pinnedOffsetOf(before, owner) }
  })
}

/// «Criterio · Tablas» (137): una línea fina entre columnas, también en las fijas. La línea entre la última fija de la
/// izquierda y la primera que pasa debajo queda del lado de la fija, para que no se vaya al desplazar.
const pinnedColumnLines = {
  head: {
    left: "shadow-[inset_1px_0_0_var(--borde-cab)]",
    right: "shadow-[inset_-1px_0_0_var(--borde-cab)]",
    both: "shadow-[inset_1px_0_0_var(--borde-cab),inset_-1px_0_0_var(--borde-cab)]",
  },
  cell: {
    left: "shadow-[inset_1px_0_0_var(--borde)]",
    right: "shadow-[inset_-1px_0_0_var(--borde)]",
    both: "shadow-[inset_1px_0_0_var(--borde),inset_-1px_0_0_var(--borde)]",
  },
} as const

function pinnedLineOf(index: number, lastLeft: number): keyof typeof pinnedColumnLines.cell | undefined {
  const ownsLeft = index > 0 && index !== lastLeft + 1
  const ownsRight = index === lastLeft
  if (ownsLeft && ownsRight) return "both"
  if (ownsLeft) return "left"
  return ownsRight ? "right" : undefined
}

/// El elemento que toma el foco en una celda que pasa debajo de las fijas queda a la vista entero, entre ellas.
function keepFocusedCellInView(event: React.FocusEvent<HTMLTableElement>) {
  const target = event.target instanceof Element ? event.target : null
  const cell = target?.closest("td, th")
  const box = event.currentTarget.parentElement
  if (!target || !cell || !box || cell.hasAttribute("data-pinned") || !cell.parentElement) return
  const pinned = (side: "left" | "right") => [...cell.parentElement!.children].filter((other) => other.getAttribute("data-pinned") === side)
    .map((other) => other.getBoundingClientRect())
  const boxRect = box.getBoundingClientRect()
  const start = Math.max(boxRect.left, ...pinned("left").map((rect) => rect.right))
  const end = Math.min(boxRect.right, ...pinned("right").map((rect) => rect.left))
  // La celda entera si entra entre las fijas; si es más ancha, lo que tomó el foco, que así no se va de la vista.
  const cellRect = cell.getBoundingClientRect()
  const rect = cellRect.right - cellRect.left <= end - start ? cellRect : target.getBoundingClientRect()
  if (rect.left < start) box.scrollLeft -= start - rect.left
  else if (rect.right > end) box.scrollLeft += Math.min(rect.right - end, rect.left - start)
}

/// El fondo de una fija: la superficie de la caja y, encima, el de su fila (`TableRow`, colores opacos del tema), en el mismo orden.
const pinnedCellBackground = "sticky z-2 bg-[var(--superficie)] group-even/fila:bg-[var(--fila-alterna)] group-hover/fila:bg-[var(--fila-hover)] group-has-aria-expanded/fila:bg-[var(--fila-hover)] group-data-[state=selected]/fila:bg-[var(--marca-t)] group-data-[open]/fila:bg-[var(--marca-t)]"

function pinnedStyle(pinned: TablePinned | undefined, style: React.CSSProperties | undefined): React.CSSProperties | undefined {
  return pinned ? { ...style, [pinned.side]: pinned.offset } : style
}

function TableHead({ className, pinned, style, ...props }: React.ComponentProps<"th"> & { pinned?: TablePinned }) {
  return (
    <th
      data-slot="table-head"
      data-pinned={pinned?.side}
      style={pinnedStyle(pinned, style)}
      className={cn(
        "min-h-10 bg-[var(--cab)] px-2 py-1 text-left align-middle font-semibold whitespace-normal text-[0.8125rem] text-[var(--t2)] [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        pinned && "sticky z-3",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, pinned, style, ...props }: React.ComponentProps<"td"> & { pinned?: TablePinned }) {
  return (
    <td
      data-slot="table-cell"
      data-pinned={pinned?.side}
      style={pinnedStyle(pinned, style)}
      className={cn(
        "p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        pinned && pinnedCellBackground,
        className
      )}
      {...props}
    />
  )
}

/// Lo que dice una tabla sin filas (vacía, sin coincidencias, con error o en la primera carga), debajo de sus encabezados.
/// Ocupa lo que se ve de la tabla y no su ancho total, y queda quieto al desplazarla: en una planilla ancha, centrado en el
/// total, caía fuera de la ventana.
function TableNotice({ colSpan, className, children }: { colSpan: number; className?: string; children: React.ReactNode }) {
  return (
    <TableRow className="border-b-0 hover:bg-transparent">
      <TableCell colSpan={colSpan} className={cn("p-0 whitespace-normal", className)}>
        <div data-slot="table-notice" className="sticky left-0 h-full w-[100cqw]">{children}</div>
      </TableCell>
    </TableRow>
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
  TableNotice,
  pinnedLayout,
  pinnedColumnLines,
  pinnedLineOf,
  keepFocusedCellInView,
}
export type { TablePinned }
