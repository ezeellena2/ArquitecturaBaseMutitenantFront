import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { isStateConflict } from "@/shared/api/errorMessage";
import { isReauthenticationCancelled } from "@/shared/api/recentAuthentication";

/** El error pertenece al diálogo. Al cerrarlo, una concurrencia o un 409 de estado declarado por el caller relee
 * su raíz de consultas e informa `conflicted` a `onClose`; corregir un campo borra la franja, pero conserva esa
 * necesidad de relectura. Si luego la acción sale bien, `closeSucceeded` cierra sin marcar conflicto. */
export function useDialogFailure(
  onClose: (conflicted: boolean) => void,
  queryRoot: QueryKey,
  stateConflictCodes: readonly string[] = [],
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
      if (isStateConflict(error, stateConflictCodes)) stale.current = true;
      setFailure(error);
    },
    closeSucceeded: () => {
      stale.current = false;
      onClose(false);
    },
    close: () => {
      const conflicted = stale.current;
      if (conflicted) void queryClient.invalidateQueries({ queryKey: queryRoot });
      onClose(conflicted);
    },
  };
}
