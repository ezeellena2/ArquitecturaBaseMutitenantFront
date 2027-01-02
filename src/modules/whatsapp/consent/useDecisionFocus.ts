/** Al cortar, permitir o reintentar se va el botón que tenía el foco: pasa al que lo reemplaza o, si no hay otro, a la caja. */
import { useCallback, useEffect, useRef, useState } from "react";

export function useDecisionFocus() {
  const box = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLElement | null>(null);
  const [moves, setMoves] = useState(0);
  useEffect(() => {
    const focused = document.activeElement;
    // Si mientras tanto la persona fue a otro lado, el foco queda ahí.
    if (moves === 0 || (focused && focused !== document.body && !focused.matches(":disabled"))) return;
    (next.current ?? box.current)?.focus();
  }, [moves]);
  return {
    box,
    /** El botón que reemplaza al que se tocó. */
    nextRef: useCallback((node: HTMLElement | null) => { next.current = node; }, []),
    moveFocus: useCallback(() => setMoves((count) => count + 1), []),
  };
}
