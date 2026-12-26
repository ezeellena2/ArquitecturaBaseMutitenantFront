import { useEffect } from "react";
import { keepUnsavedWork } from "@/shared/lib/unsavedWork";

/// Lo que se perdería si la pantalla se va por su cuenta: mientras haya algo, se queda y avisa (`unsavedWork.ts`). Salir a
/// propósito no pregunta; para eso está `useUnsavedChangesGuard`.
export function useUnsavedWork(hasWork: boolean): void {
  useEffect(() => hasWork ? keepUnsavedWork() : undefined, [hasWork]);
}
