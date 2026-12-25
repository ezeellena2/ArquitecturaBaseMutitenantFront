/// Lo que se perdería si la pantalla se va. Lo anota `useUnsavedChangesGuard` mientras hay cambios sin guardar, y al terminar
/// la sesión decide si la pantalla se queda (`auth/sessionHold.ts`).
const pending = new Set<object>();

/** Anota algo sin guardar hasta que se llama a lo que devuelve. */
export function keepUnsavedWork(): () => void {
  const work = {};
  pending.add(work);
  return () => { pending.delete(work); };
}

export function hasUnsavedWork(): boolean {
  return pending.size > 0;
}

/** La persona ya eligió salir sin guardar: el navegador no se lo vuelve a preguntar. */
export function discardUnsavedWork(): void {
  pending.clear();
}
