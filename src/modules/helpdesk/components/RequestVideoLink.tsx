/** Mantiene el vínculo del permiso con un único video hasta que se retira del pedido. */
import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { RequestVideo } from "./RequestVideo";

// El permiso completo pertenece al video montado, incluso si el almacenamiento se retira sin pulsar Quitar.
export function RequestVideoLink({ onGrantChange, ...props }: Omit<ComponentProps<typeof RequestVideo>, "onReady"> & { onGrantChange: (grantId: string | undefined) => void }) {
  const clear = useRef<(() => void) | null>(null);
  useLayoutEffect(() => () => {
    clear.current?.();
    clear.current = null;
  }, []);
  return <RequestVideo {...props} onReady={id => {
    if (props.access.aborted) return;
    clear.current = () => onGrantChange(undefined);
    onGrantChange(id);
  }} />;
}
