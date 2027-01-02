/** Mantiene el vínculo del permiso con un único video hasta que se retira del pedido. */
import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { isPast } from "@/shared/time/serverClock";
import { RequestVideo, type VideoReceipt } from "./RequestVideo";

/** Recuerda, mientras viva el borrador, qué archivo ya se subió. Sin el archivo no queda nada. */
export type VideoReceipts = WeakMap<Blob, VideoReceipt>;

type Props = Omit<ComponentProps<typeof RequestVideo>, "onReady" | "uploaded"> & {
  receipts?: VideoReceipts;
  onGrantChange: (grantId: string | undefined) => void;
};

// El permiso completo pertenece al video montado, incluso si el almacenamiento se retira sin pulsar Quitar.
export function RequestVideoLink({ onGrantChange, receipts, ...props }: Props) {
  const clear = useRef<(() => void) | null>(null);
  const [uploaded] = useState(() => {
    const receipt = receipts?.get(props.file);
    return receipt && !isPast(receipt.expiresAtUtc) ? receipt : undefined;
  });
  const link = useRef(onGrantChange);
  useLayoutEffect(() => {
    const change = link.current;
    if (uploaded) {
      clear.current = () => change(undefined);
      change(uploaded.grantId);
    }
    return () => {
      clear.current?.();
      clear.current = null;
    };
  }, [uploaded]);
  return <RequestVideo {...props} uploaded={uploaded} onReady={receipt => {
    if (props.access.aborted) return;
    receipts?.set(props.file, receipt);
    clear.current = () => onGrantChange(undefined);
    onGrantChange(receipt.grantId);
  }} />;
}
