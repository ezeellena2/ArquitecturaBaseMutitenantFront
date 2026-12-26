import type { UseQueryResult } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef } from "react";
import { focusIdentity } from "@/shared/hooks/useListReturn";

/** La fila que se cambió, para devolverle el foco cuando la lista termina de releerse. */
interface ChangedRow { readonly id: string; readonly index: number; readonly trigger: HTMLElement | null }

type ListReading = Pick<UseQueryResult<{ readonly items: readonly { readonly id: string }[]; readonly totalCount: number }>,
  "data" | "error" | "isFetching" | "isPlaceholderData">;

/**
 * Guardar desde el ⋮ de una fila relee la lista, que mientras tanto queda inerte y suelta el foco: quien usa el teclado volvería al
 * principio de la página. Espera la página definitiva, incluso al retroceder una, y lo devuelve al ⋮ si la fila sigue; si no, a la
 * vecina, al buscador o a `lastResort`. Devuelve con qué avisar cuál se cambió, al cerrar su diálogo. Con otro abierto (`paused`), no lo mueve.
 */
export function useChangedRow(list: ListReading, paused: boolean, lastResort: () => HTMLElement | null) {
  const { data, error, isFetching, isPlaceholderData } = list;
  const changed = useRef<ChangedRow | null>(null);
  const restore = useEffectEvent(() => {
    const row = changed.current;
    if (!row || isFetching || isPlaceholderData) return;
    if (!error && !data?.items.length && data?.totalCount) return;
    changed.current = null;
    if (document.activeElement !== document.body || paused) return;
    // Solo el contenido: el panel de una carpeta, al lado, también tiene su buscador.
    const content = document.querySelector("main") ?? document;
    if (row.trigger?.isConnected) row.trigger.focus();
    else if (content.querySelector("button[data-detail-id]")) focusIdentity(row.id, row.index);
    else (content.querySelector<HTMLInputElement>("input[type=search]") ?? lastResort())?.focus();
  });
  useEffect(() => { restore(); }, [data, error, isFetching, isPlaceholderData, paused]);
  return (id: string, trigger: HTMLElement | null) => {
    changed.current = { id, trigger, index: Math.max(0, data?.items.findIndex((row) => row.id === id) ?? 0) };
  };
}
