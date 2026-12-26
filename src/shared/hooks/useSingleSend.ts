import { useRef } from "react";

/**
 * Manda una sola vez aunque el botón se toque dos veces seguidas: el segundo toque puede llegar antes de que la pantalla dibuje
 * «Guardando…» y lo apague. Sin esto sale otro pedido, que vuelve con un conflicto o un 404 que no son de nadie.
 */
export function useSingleSend() {
  const sending = useRef(false);
  return async (send: () => Promise<void>) => {
    if (sending.current) return;
    sending.current = true;
    try {
      await send();
    } finally {
      sending.current = false;
    }
  };
}
