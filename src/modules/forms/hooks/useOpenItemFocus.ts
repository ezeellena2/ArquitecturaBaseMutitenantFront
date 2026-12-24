import { useEffect, useRef } from "react";
import { focusIdentity } from "@/shared/hooks/useListReturn";

/**
 * El foco cuando un elemento de la lista se abre en su propia vista, en la misma ruta: al abrir pasa a la vista (`editorRef`) y, al
 * volver, a su nombre en la lista.
 */
export function useOpenItemFocus(id: string | undefined, index: number) {
  const editorRef = useRef<HTMLDivElement>(null);
  const last = useRef<{ id: string; index: number } | null>(null);
  useEffect(() => {
    if (id !== undefined) {
      last.current = { id, index };
      editorRef.current?.focus();
    } else if (last.current) {
      focusIdentity(last.current.id, last.current.index);
      last.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir o cerrar; mover un elemento no roba el foco.
  }, [id]);
  return editorRef;
}
