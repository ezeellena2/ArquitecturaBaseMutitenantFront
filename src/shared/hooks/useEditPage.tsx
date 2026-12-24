import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { actionErrorMessage, isConcurrencyConflict, isPermissionLossError } from "@/shared/api/errorMessage";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { PhoneBand } from "@/shared/ui/app/PhoneBand";
import { Banner } from "@/shared/ui/Banner";
import { ConcurrencyBanner, type ConcurrencyTexts } from "@/shared/ui/ConcurrencyBanner";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { ErrorIcon } from "@/shared/ui/icons";
import { useAbandonOnLeave } from "./useAbandonOnLeave";
import type { SearchGroup } from "./useUnsavedChangesGuard";

export interface EditPageOptions {
  /** Retira operaciones del editor al intentar salir, aunque la guarda frene la navegación. */
  readonly onNavigationAttempt?: () => void;
  /** Grupos cuyo cambio en URL abandona el editor (por defecto sólo cambia de ruta). */
  readonly searchKeys?: readonly SearchGroup[];
  /** Lo escrito difiere de lo guardado. */
  readonly isDirty: boolean;
  /** El error del último guardado de la pantalla (no el de sus diálogos: esos van arriba de sus botones). */
  readonly error: unknown;
  /** «Ver lo nuevo»: vuelve a leer la ficha y suelta lo escrito. */
  readonly onSeeNew: () => void;
  /** «Seguir editando»: cierra el aviso del 409 y conserva lo escrito. */
  readonly onContinueEditing: () => void;
  /** El texto de la franja, si la feature traduce un código propio (su `errors.ts`); por defecto, `actionErrorMessage`. */
  readonly errorMessage?: (error: unknown) => string | null;
  /** El aviso del 409 si el tablero de la pantalla dibuja uno propio, con una sola salida (WA-Config-Base2). */
  readonly conflict?: ConcurrencyTexts;
}

export interface EditPage {
  readonly isBlocked: boolean;
  /** Comprueba la salida en curso dentro de callbacks y respuestas tardías, sin APIs internas del router. */
  readonly canAct: () => boolean;
  /** El cartel del 409 `General.ConcurrencyConflict`, para el `banner` de `Page`; en el teléfono, también la banda del
   * error de guardado, debajo de la barra (M-Usuario y M-Pagina-Org, v106). */
  readonly banner: ReactNode;
  /** La franja del error de guardado en la compu: todo salvo el 409 y lo que ya avisó el MutationCache (red, 5xx y 429).
   * En el teléfono va en `banner`. */
  readonly formError: ReactNode;
  /** «¿Salir sin guardar?» cuando una salida queda frenada por los cambios. */
  readonly leaveDialog: ReactNode;
  /** Deja pasar la próxima navegación sin preguntar: lo que sale después de guardar o de borrar. */
  readonly allowNextNavigation: () => void;
}

/// Lo común de una pantalla que edita algo que ya existe (tableros Avisos y «Criterio · Avisos y errores»): el cartel
/// del 409 debajo de la banda, la franja del error de guardado y la pregunta antes de salir con cambios. Cada error va en
/// un solo lugar. La banda nunca dice «Cambios sin guardar» (base de la 12): que «Guardar cambios» esté habilitado ya lo
/// dice («Criterio · Botones»).
export function useEditPage({ isDirty, error, onSeeNew, onContinueEditing, errorMessage, searchKeys, onNavigationAttempt, conflict: conflictTexts }: EditPageOptions): EditPage {
  const { t } = useTranslation("errors");
  const { phone } = useAppChrome();
  const guard = useAbandonOnLeave(isDirty, searchKeys, onNavigationAttempt);
  const conflict = isConcurrencyConflict(error);
  const permissionLost = isPermissionLossError(error);
  const seenPermissionLoss = useRef<unknown>(undefined);

  // 290 (Error-Org e4 y e5): un 403 de pérdida de permiso al guardar vuelve a leer la ficha y limpia el formulario.
  useEffect(() => {
    if (!permissionLost || seenPermissionLoss.current === error) return;
    seenPermissionLoss.current = error;
    onSeeNew();
  }, [error, onSeeNew, permissionLost]);

  const message = conflict || permissionLost ? null : errorMessage ? errorMessage(error) : actionErrorMessage(error, t);

  return {
    isBlocked: guard.isBlocked,
    canAct: guard.canAct,
    banner: <>
      <ConcurrencyBanner error={error} isDirty={isDirty} onSeeNew={onSeeNew} onContinueEditing={onContinueEditing} texts={conflictTexts} />
      {/* Tableros M-Usuario y M-Pagina-Org («Error al guardar»): en el teléfono, el error con el texto del back va en la
          banda de error debajo de la barra, donde va lo que sigue pasando («Criterio · Decisiones»). */}
      {phone && message ? <PhoneBand tone="danger" role="alert" icon={<ErrorIcon className="mt-0.5 size-4 shrink-0" strokeWidth={2} />}>
        <span className="min-w-0">{message}</span>
      </PhoneBand> : null}
    </>,
    // Tablero Usuario («Error al guardar», .w-cartel.o-prob): en la compu, el cartel de problema debajo de la banda.
    formError: message && !phone ? <Banner tone="danger">{message}</Banner> : null,
    leaveDialog: <ConfirmDialog
      open={guard.isBlocked}
      onOpenChange={(open) => { if (!open) guard.stay(); }}
      title={t("unsaved.title")}
      description={t("unsaved.description")}
      confirmLabel={t("unsaved.leave")}
      cancelLabel={t("unsaved.continueEditing")}
      destructive
      onConfirm={guard.leave}
    />,
    allowNextNavigation: guard.allowNextNavigation,
  };
}
