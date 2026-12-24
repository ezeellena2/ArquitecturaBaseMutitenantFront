import { useCallback, useRef } from "react";
import { useUnsavedChangesGuard, type SearchGroup } from "./useUnsavedChangesGuard";

/** Se conecta al único useBlocker de useEditPage: retira el recorrido antes de decidir la salida. */
export function useAbandonOnLeave(isDirty: boolean, searchKeys?: readonly SearchGroup[], abandon?: () => void) {
  const leaving = useRef(false);
  const onNavigationAttempt = useCallback(() => {
    leaving.current = true;
    abandon?.();
  }, [abandon]);
  const guard = useUnsavedChangesGuard(isDirty, searchKeys, onNavigationAttempt);
  return {
    ...guard,
    canAct: () => !leaving.current,
    stay: () => { leaving.current = false; guard.stay(); },
    allowNextNavigation: () => { leaving.current = false; guard.allowNextNavigation(); },
  };
}
