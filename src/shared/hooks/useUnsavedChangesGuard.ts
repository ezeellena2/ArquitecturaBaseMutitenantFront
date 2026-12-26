import { useCallback, useEffect, useRef } from "react";
import { type BlockerFunction, type Location, useBeforeUnload, useBlocker } from "react-router";
import { isLegalHeld, useLegalHold } from "@/auth/legalHold";
import { isSessionHeld, useSessionHold } from "@/auth/sessionHold";
import { hasUnsavedWork } from "@/shared/lib/unsavedWork";
import { useUnsavedWork } from "./useUnsavedWork";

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

/// Un grupo de la URL que separa editores: una clave de la query string, o una función que dice en qué editor cae la URL
/// (varias pestañas de un mismo formulario dan el mismo valor, así pasar de una a otra no lo abandona).
export type SearchGroup = string | ((search: URLSearchParams) => string);

/// Si ir de `current` a `next` sale del editor: otra ruta, u otro valor en alguno de sus grupos `searchKeys` de la URL.
/// Es lo que avisa `onNavigationAttempt`; un editor lo usa también para saber si la navegación en curso es esa salida.
export function leavesEditor(current: Pick<Location, "pathname" | "search">, next: Pick<Location, "pathname" | "search">, searchKeys?: readonly SearchGroup[]) {
  if (current.pathname !== next.pathname) return true;
  const [from, to] = [new URLSearchParams(current.search), new URLSearchParams(next.search)];
  return searchKeys?.some((group) => typeof group === "string" ? from.get(group) !== to.get(group) : group(from) !== group(to)) ?? false;
}

/// Frena la salida de una pantalla con cambios sin guardar. Las del router (un enlace, las migas, el menú, el
/// Atrás del navegador) las frena `useBlocker` y la pantalla pregunta con su `ConfirmDialog`; recargar o
/// cerrar la pestaña no pasan por el router, así que ahí pregunta el navegador (`useBeforeUnload`).
///
/// Frena lo que sale del editor según `leavesEditor`: otra ruta, u otro valor en sus `searchKeys`. En la misma ruta, otro
/// cambio de la query string no se lleva lo escrito.
///
/// Si la sesión termina con cambios, o se publican términos nuevos, la pantalla se queda hasta que la persona vuelva a ingresar
/// (`auth/sessionHold.ts`) o los acepte (`auth/legalHold.ts`). Mientras tanto, Atrás no hace nada: esa pregunta va primero, y una
/// segunda la dejaría sin poder tocarse.
export function useUnsavedChangesGuard(isDirty: boolean, searchKeys?: readonly SearchGroup[], onNavigationAttempt?: () => void): UnsavedChangesGuard {
  const allowNextRef = useRef(false);
  const leavingRef = useRef(false);
  const askingRef = useRef(false);
  const ignoredRef = useRef(false);
  const sessionHeld = useSessionHold() !== null;
  const legalHeld = useLegalHold() !== null;
  const held = sessionHeld || legalHeld;

  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) => {
      if ((isSessionHeld() || isLegalHeld()) && !allowNextRef.current) {
        // Si la pregunta ya estaba abierta, espera debajo y vuelve al seguir.
        ignoredRef.current = !askingRef.current;

        return true;
      }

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
    askingRef.current = blocker.state === "blocked" && !ignoredRef.current;
    if (blocker.state === "unblocked") {
      leavingRef.current = false;
    } else if (blocker.state === "blocked" && ignoredRef.current) {
      ignoredRef.current = false;
      blocker.reset();
    }
  }, [blocker]);

  useUnsavedWork(isDirty);

  useBeforeUnload(
    useCallback(
      (event: BeforeUnloadEvent) => {
        if (isDirty && hasUnsavedWork()) {
          event.preventDefault();
        }
      },
      [isDirty],
    ),
  );

  return {
    isBlocked: blocker.state === "blocked" && !held,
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
