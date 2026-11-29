import { useCallback, useEffect, useRef } from "react";
import { type BlockerFunction, type Location, useBeforeUnload, useBlocker } from "react-router";

export interface UnsavedChangesGuard {
  /// Hay una salida frenada esperando respuesta: es cuando la pantalla muestra "¿Salir sin guardar?".
  readonly isBlocked: boolean;
  /// Se queda en la pantalla, con lo escrito. Va en el `onOpenChange(false)` del diálogo, así también se
  /// queda al cerrarlo con Escape o afuera.
  readonly stay: () => void;
  /// Sale, y lo escrito se pierde. Va en el `onConfirm` del diálogo.
  readonly leave: () => void;
  /// Deja pasar la próxima navegación sin preguntar. La usa el guardado antes de volver al listado: lo
  /// guardado ya no se pierde.
  readonly allowNextNavigation: () => void;
}

/// Si ir de `current` a `next` sale del editor: otra ruta, u otro valor en alguno de sus grupos `searchKeys` de la URL.
/// Es lo que avisa `onNavigationAttempt`; un editor lo usa también para saber si la navegación en curso es esa salida.
export function leavesEditor(current: Pick<Location, "pathname" | "search">, next: Pick<Location, "pathname" | "search">, searchKeys?: readonly string[]) {
  return current.pathname !== next.pathname || (searchKeys?.some((key) =>
    new URLSearchParams(current.search).get(key) !== new URLSearchParams(next.search).get(key)) ?? false);
}

/// Frena la salida de una pantalla con cambios sin guardar. Las del router (un enlace, las migas, el menú, el
/// Atrás del navegador) las frena `useBlocker` y la pantalla pregunta con su `ConfirmDialog`; recargar o
/// cerrar la pestaña no pasan por el router, así que ahí pregunta el navegador (`useBeforeUnload`).
///
/// Frena lo que sale del editor según `leavesEditor`: otra ruta, u otro valor en sus `searchKeys`. En la misma ruta, otro
/// cambio de la query string no se lleva lo escrito.
export function useUnsavedChangesGuard(isDirty: boolean, searchKeys?: readonly string[], onNavigationAttempt?: () => void): UnsavedChangesGuard {
  const allowNextRef = useRef(false);
  const leavingRef = useRef(false);

  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) => {
      const leaving = leavesEditor(currentLocation, nextLocation, searchKeys);
      // Retira operaciones privadas antes de que la navegación continúe o quede bloqueada.
      if (leaving) onNavigationAttempt?.();
      if (allowNextRef.current) {
        allowNextRef.current = false;

        return false;
      }

      return isDirty && leaving;
    },
    [isDirty, searchKeys, onNavigationAttempt],
  );

  const blocker = useBlocker(shouldBlock);

  useEffect(() => {
    if (blocker.state === "unblocked") {
      leavingRef.current = false;
    }
  }, [blocker.state]);

  useBeforeUnload(
    useCallback(
      (event: BeforeUnloadEvent) => {
        if (isDirty) {
          event.preventDefault();
        }
      },
      [isDirty],
    ),
  );

  return {
    isBlocked: blocker.state === "blocked",
    stay: () => {
      // `ConfirmDialog` llama a `onConfirm` y enseguida a `onOpenChange(false)`, en el mismo clic, así que
      // después de "Salir sin guardar" también llega acá, con el `blocker` del render anterior, todavía "blocked".
      // Su `reset()` no valida la transición: pisaría el "proceeding". Con el Atrás, `proceed()` vuelve a
      // mover el historial más tarde; si antes corrió un `reset()`, la salida se evalúa de nuevo con los
      // cambios puestos, "Salir sin guardar" no sale y el diálogo reaparece.
      if (leavingRef.current) {
        return;
      }

      if (blocker.state === "blocked") {
        blocker.reset();
      }
    },
    leave: () => {
      if (blocker.state === "blocked") {
        leavingRef.current = true;
        blocker.proceed();
      }
    },
    allowNextNavigation: () => {
      allowNextRef.current = true;
    },
  };
}
