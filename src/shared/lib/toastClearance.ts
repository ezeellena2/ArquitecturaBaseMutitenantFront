/// Lo que ocupa abajo un pie fijo (la barra de acciones, la caja de escribir, el menú del teléfono) o la hoja abierta.
/// `Toaster` deja los avisos por encima, así nunca tapan un botón (tablero M-Avisos; en la compu, el pie de `Page`).
export const toastClearance = "var(--sobre-el-pie, 0px)";

/// El lugar que necesita un aviso con sus márgenes: si debajo de una caja que quedó a media pantalla hay más que esto (la
/// del Asistente en el Inicio), el aviso entra ahí y no sube. Uno de varias líneas pide lo que mide.
const usualRoom = 96;
const toastMargins = 29;
/// Lo que asoma cada aviso de atrás en la pila de sonner, que muestra tres como mucho.
const stackedToast = 14;
const visibleToasts = 3;

const footers = new Set<HTMLElement>();
const dialogs = new Set<HTMLElement>();
let toastCount = 0;

function publish(name: string, size: number) {
  const { style } = document.documentElement;
  const value = size > 0 ? `${Math.ceil(size)}px` : "";
  if (style.getPropertyValue(name) !== value) style.setProperty(name, value);
}

/// El de adelante en la pila de avisos, si hay.
const frontToast = () => toastCount > 0 ? document.querySelector("[data-sonner-toaster] [data-front=true]") : null;

/// Mide cuánto ocupan los pies que se ven.
export function measureToastClearance() {
  const { innerHeight } = window;
  const dialog = [...dialogs].findLast((element) => element.getBoundingClientRect().height > 0);
  // Mientras el diálogo entra o sale, su lugar no es el definitivo: se mide cuando termina (`animationend`) o se va.
  if (dialog?.getAnimations?.().some(({ playState }) => playState === "running")) return;
  const toastRoom = Math.max(usualRoom, (frontToast()?.getBoundingClientRect().height ?? 0) + toastMargins);
  // Con un diálogo abierto, los pies que quedaron atrás no se usan. La hoja del teléfono cuenta entera, para que se lea lo
  // que pregunta, salvo que no deje lugar arriba: ahí alcanza con su pie.
  const blocks = [...footers].filter((footer) => !dialog || dialog.contains(footer));
  if (dialog && dialog.getBoundingClientRect().top >= toastRoom) blocks.push(dialog);
  let clearance = 0;
  for (const block of blocks) {
    const { top, bottom, height } = block.getBoundingClientRect();
    if (height > 0 && top < innerHeight && innerHeight - bottom < toastRoom) clearance = Math.max(clearance, innerHeight - top);
  }
  publish("--sobre-el-pie", clearance);
  // Detrás de un diálogo, el «+» se queda donde está.
  if (!dialog) publish("--sobre-los-avisos", toastsHeight());
}

/// Hasta dónde llega la pila de avisos, con lo que tiene debajo. El «+» del teléfono sube por encima (`Fab`).
function toastsHeight() {
  const front = frontToast();
  const toaster = front?.closest("[data-sonner-toaster]");
  if (!front || !toaster) return 0;
  return window.innerHeight - toaster.getBoundingClientRect().bottom + front.getBoundingClientRect().height
    + stackedToast * (Math.min(toastCount, visibleToasts) - 1);
}

/// `Toaster` la llama con cada aviso que llega o se va, por si el pie cambió de lugar sin cambiar de tamaño.
export function placeToasts(count: number) {
  toastCount = count;
  measureToastClearance();
}

const events = ["resize", "scroll", "animationend"] as const;

function track(elements: Set<HTMLElement>, element: HTMLElement | null) {
  if (!element) return;
  if (footers.size + dialogs.size === 0) for (const event of events) window.addEventListener(event, measureToastClearance, { capture: true, passive: true });
  elements.add(element);
  const observer = new ResizeObserver(measureToastClearance);
  // También lo que lo contiene: la caja de escribir baja cuando crece lo que tiene arriba.
  for (let parent: HTMLElement | null = element; parent; parent = parent.parentElement) observer.observe(parent);
  measureToastClearance();
  return () => {
    observer.disconnect();
    elements.delete(element);
    if (footers.size + dialogs.size === 0) for (const event of events) window.removeEventListener(event, measureToastClearance, { capture: true });
    measureToastClearance();
  };
}

/// El `ref` de un pie fijo o de una caja de escribir. Mide el elemento porque su alto cambia: los botones bajan de
/// renglón, el texto crece y se suman archivos. `animationend`, por la hoja del teléfono, que entra desde abajo.
export function keepToastsAbove(footer: HTMLElement | null) {
  return track(footers, footer);
}

/// El `ref` de un diálogo, que ya trae `DialogContent`: mientras está abierto, manda sobre lo que quedó atrás.
export function trackDialog(dialog: HTMLElement | null) {
  return track(dialogs, dialog);
}

/// Si hay un diálogo abierto: lo que se completa ahí se iría con la pantalla (`useOrganizationReload`).
export function isDialogOpen(): boolean {
  return dialogs.size > 0;
}
