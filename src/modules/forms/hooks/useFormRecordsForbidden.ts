import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { ApiError } from "@/shared/api/ApiError";
import { getAccessError, publishAccessError } from "@/shared/api/accessErrorStore";
import { isOrganizationUnavailableError, isPermissionLossError } from "@/shared/api/errorMessage";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import type { MeResponse } from "@/shared/api/types";
import { formRecordsByFormQueryRoot, type FormRecordScope } from "../api/records";
import { canCreateFormRecords, canReadFormRecords } from "../registration";
import { clearFormRecordState } from "./useFormRecordViewState";

function isForbidden(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 403;
}

function isReadPermissionLoss(error: unknown): boolean {
  return isForbidden(error) && isPermissionLossError(error) && !isOrganizationUnavailableError(error);
}

/**
 * Si ya no puede ver las respuestas del formulario: lo dicen sus permisos recién leídos o el 403 de una lectura. Con eso la
 * pantalla se va, y lo que se estaba escribiendo no se guardó.
 */
export function lostFormRecordRead(queryClient: QueryClient, formId: string, scope: FormRecordScope): boolean {
  const me = queryClient.getQueryData<MeResponse>(currentUserQueryKey);
  if (me && !(scope === "all" ? canReadFormRecords(me) : canCreateFormRecords(me))) return true;
  return isReadPermissionLoss(getAccessError()) || queryClient.getQueryCache().findAll({ queryKey: formRecordsByFormQueryRoot(formId) })
    .some((query) => isReadPermissionLoss(query.state.error));
}

/** Un 403 retira todo: lo privado en memoria y las consultas guardadas del formulario. */
function purgeFormRecords(queryClient: QueryClient, scopeKey: string, formId: string): void {
  clearFormRecordState(scopeKey, formId);
  queryClient.removeQueries({ queryKey: formRecordsByFormQueryRoot(formId) });
}

/**
 * El 403 de las respuestas de un formulario (E15), una sola pieza para la planilla, el tablero, la vista rápida y la
 * pantalla completa. Devuelve el primer 403 de `errors`, si hay:
 * - Ese 403 retira todo (lo privado en memoria y las consultas guardadas del formulario) y lo publica.
 * - Al irse la pantalla, si alguna consulta del formulario quedó en 403, retira igual: el de una consulta principal
 *   (`blocksView`) cambia la pantalla entera (AppShell), y la pantalla puede irse antes de verlo.
 */
export function useFormRecordsForbidden(scopeKey: string, formId: string, errors: readonly unknown[]): ApiError | undefined {
  const queryClient = useQueryClient();
  const forbiddenError = errors.find(isForbidden);

  useEffect(() => {
    if (!forbiddenError || !formId) return;
    purgeFormRecords(queryClient, scopeKey, formId);
    publishAccessError(forbiddenError);
  }, [forbiddenError, scopeKey, formId, queryClient]);

  useEffect(() => () => {
    if (!formId) return;
    const denied = queryClient.getQueryCache().findAll({ queryKey: formRecordsByFormQueryRoot(formId) })
      .some((query) => isForbidden(query.state.error));
    if (denied) purgeFormRecords(queryClient, scopeKey, formId);
  }, [queryClient, scopeKey, formId]);

  return forbiddenError;
}
