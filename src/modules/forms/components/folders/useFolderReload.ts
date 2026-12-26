import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { isConcurrencyConflict, isPermissionLossError } from "@/shared/api/errorMessage";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { invalidateFolderCaches } from "../../lib/folderNavigation";
import { isTargetGone } from "./folderErrors";

/**
 * «Volver a leer» en los diálogos de carpetas (CM2, CM4 y CM6, E26). El 409 de versión deja el conflicto, que se va solo con una
 * lectura buena: `adopt` la suma a lo que la persona cargó, que no se pierde. Si la lectura falla, dice por qué y se repite. Si
 * lo que se editaba ya no existe (`gone`), no queda más que cerrar.
 */
export function useFolderReload<T>(read: () => Promise<T>, adopt: (latest: T) => void) {
  const client = useQueryClient();
  const [state, setState] = useState<"current" | "changed" | "gone">("current");
  const reading = useMutation({
    mutationFn: read,
    meta: { handlesError: true },
    gcTime: 0,
    onSuccess: (latest) => {
      adopt(latest);
      setState("current");
    },
    onError: (error) => {
      setState("changed");
      failed(error);
    },
  });
  const wait = useRetryAfterOf(reading.error);

  /** Lo que un guardado que no salió dice de lo que se está editando. */
  function failed(error: unknown) {
    if (isConcurrencyConflict(error)) setState("changed");
    else if (isTargetGone(error)) {
      setState("gone");
      void invalidateFolderCaches(client);
    } else if (isPermissionLossError(error)) void client.invalidateQueries();
  }

  return {
    changed: state === "changed",
    gone: state === "gone",
    error: reading.error,
    pending: reading.isPending,
    wait,
    failed,
    /** Da lo leído, o `undefined` si no se pudo leer. */
    start: (): Promise<T | undefined> => reading.mutateAsync().catch(() => undefined),
  };
}

export type FolderReload = ReturnType<typeof useFolderReload>;
