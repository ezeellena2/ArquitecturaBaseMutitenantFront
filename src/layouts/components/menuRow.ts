// Tinta compacta. La misma fila en el menú y su panel, con el color del contexto y espacio para dos líneas.
const rowBase = "menu-opcion flex min-h-[2.57rem] items-center gap-2.5 rounded-[0.5rem] px-3 py-2 text-sm leading-[1.3] tracking-[-0.01em] [overflow-wrap:anywhere]";

export const menuRowClass = (active: boolean) => `${rowBase} ${active
  ? "menu-activo bg-[var(--lado-hover)] font-semibold text-[var(--marca-tx)]"
  : "font-medium text-[var(--lado-t2)] hover:bg-[var(--lado-hover)] hover:text-[var(--t1)]"}`;

/// El grupo que se despliega en el lugar («Gestión de usuarios»), en negrita y en el color del texto.
export const menuGroupClass = `${rowBase} font-semibold text-[var(--t1)] hover:bg-[var(--lado-hover)]`;

/// Los ítems del lateral tienen el mismo espacio que Administración. La línea se desvanece en los extremos.
export const menuListClass = "menu-lista flex flex-col";
export const sidebarItemClass = "relative px-2 py-3.5";
export const panelItemClass = "px-2.5 py-2";

/// La flecha que cierra un panel abierto junto al menú («Criterio · Menús», decisión 292): blanca y redonda, con
/// borde gris y sin sombra (173), sobre el borde derecho del panel, junto a la primera opción. Cierra solo el panel; el menú queda como estaba.
export const panelEdgeButtonClass = "absolute -right-3.75 top-18 z-30 flex size-7.5 items-center justify-center rounded-full border border-[var(--borde2)] bg-[var(--superficie)] text-[var(--t1)] hover:text-[var(--marca)] focus-visible:outline-2 focus-visible:outline-[var(--foco)]";
