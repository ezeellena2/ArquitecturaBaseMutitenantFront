/** Las flechas del teclado recorren una lista desde el panel abierto al costado, con las mismas excepciones en todos los módulos. */
import { useEffect, useEffectEvent } from "react";

type Move = (() => void) | null | undefined;

/**
 * ↑ y ↓ recorren la lista mientras el panel está abierto, salvo donde la flecha ya es de otro: un campo, una lista, un menú,
 * un desplegable, un reproductor o un diálogo encima.
 */
export function usePanelArrowKeys(enabled: boolean, onPrevious: Move, onNext: Move): void {
  const handle = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if (ownsArrowKeys(event.target)) return;
    const move = event.key === "ArrowUp" ? onPrevious : event.key === "ArrowDown" ? onNext : null;
    if (!move) return;
    event.preventDefault();
    move();
  });
  useEffect(() => {
    if (!enabled) return;
    const handleKeyDown = (event: KeyboardEvent) => handle(event);
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [enabled]);
}

function ownsArrowKeys(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(
    "input, textarea, select, video, audio, [contenteditable='true'], [role='listbox'], [role='menu'], [role='combobox'], [aria-modal='true'], [data-radix-popper-content-wrapper]",
  ) !== null;
}
