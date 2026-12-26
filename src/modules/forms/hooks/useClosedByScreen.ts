import { useCallback, useEffect, useEffectEvent, useRef } from "react";

/**
 * Avisa si la pantalla se va sola y se lleva lo que se estaba escribiendo: sin eso, quien perdió un permiso no se entera de que
 * no se guardó. Quien sale a propósito llama antes a lo que devuelve: ya sabe por qué se cierra.
 */
export function useClosedByScreen(notify: () => void): () => void {
  const onPurpose = useRef(false);
  const closed = useEffectEvent(() => { if (!onPurpose.current) notify(); });
  useEffect(() => () => closed(), []);
  return useCallback(() => { onPurpose.current = true; }, []);
}
