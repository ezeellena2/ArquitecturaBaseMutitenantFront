import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { isNotFoundError, isStateConflict } from "@/shared/api/errorMessage";
import { isReauthenticationCancelled } from "@/shared/api/recentAuthentication";

/** El error pertenece al diálogo. Al cerrarlo, una concurrencia o un 409 de estado declarado por el caller relee
 * su raíz de consultas e informa `conflicted` a `onClose`; corregir un campo borra la franja, pero conserva esa
 * necesidad de relectura. Si luego la acción sale bien, `closeSucceeded` cierra sin marcar conflicto. Con `queryRoot`
 * en `null` no invalida nada: relee quien recibe `onClose(true)`, por ejemplo solo si no hay cambios sin guardar, que una
 * relectura podría llevarse (la ficha de un usuario, KAN-129). Con `notFound`, un 404 también es un conflicto: lo que el
 * diálogo nombra ya no existe (otra persona lo borró) y lo que lo mostraba quedó viejo (el ciclo de vida de un formulario, E17). */
export function useDialogFailure(
  onClose: (conflicted: boolean) => void,
  queryRoot: QueryKey | null,
  stateConflictCodes: readonly string[] = [],
  { notFound = false }: { readonly notFound?: boolean } = {},
) {
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<unknown>();
  const stale = useRef(false);

  return {
    failure,
    clear: () => setFailure(undefined),
    fail: (error: unknown) => {
      // Cancelar «Confirmá que sos vos» deja el diálogo como estaba.
      if (isReauthenticationCancelled(error)) return;
      if (isStateConflict(error, stateConflictCodes) || (notFound && isNotFoundError(error))) stale.current = true;
      setFailure(error);
    },
    // Cerrar se lleva el error y el conflicto: un diálogo de una pantalla que sigue montada (la de un usuario) vuelve a
    // abrir limpio.
    closeSucceeded: () => {
      stale.current = false;
      setFailure(undefined);
      onClose(false);
    },
    close: () => {
      const conflicted = stale.current;
      stale.current = false;
      setFailure(undefined);
      if (conflicted && queryRoot) void queryClient.invalidateQueries({ queryKey: queryRoot });
      onClose(conflicted);
    },
  };
}
