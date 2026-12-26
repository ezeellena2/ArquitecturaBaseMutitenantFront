import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAccessError } from "@/shared/api/accessErrorStore";
import { accountErrorCodes, accountPagePaths } from "@/shared/api/accountContract";
import { isDialogOpen } from "@/shared/lib/toastClearance";
import { useHasUnsavedWork } from "@/shared/lib/unsavedWork";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { PageLoading } from "@/shared/ui/PageLoading";
import { requestLegalAcceptance, useLegalHold } from "./legalHold";
import { useSessionHold } from "./sessionHold";
import { currentUserQueryKey, useCurrentUser } from "./useCurrentUser";

/**
 * Con términos nuevos sin aceptar, lleva a aceptarlos antes de mostrar la pantalla: el servidor ya no contesta otra cosa. Si hay
 * algo escrito, la pantalla se queda y los pide encima `LegalAcceptanceDialog`.
 */
export function LegalAcceptanceGate() {
  const location = useLocation();
  const queryClient = useQueryClient();
  const { data, isPending, isFetching, isError, refetch } = useCurrentUser();
  const accessError = useAccessError();
  const hasUnsaved = useHasUnsavedWork();
  const legalHold = useLegalHold();
  const sessionHeld = useSessionHold() !== null;
  const blocked = accessError?.code === accountErrorCodes.legalAcceptanceRequired;
  const pendingLegal = (data?.pendingLegalDocuments?.length ?? 0) > 0;
  // Con algo sin guardar o un diálogo abierto, la pantalla no se desmonta: el aviso encima deja aceptar en otra pestaña sin perder
  // lo escrito. Con el bloqueo ya publicado, el diálogo no cuenta: la persona eligió «Salir sin guardar» y sigue abierto detrás.
  const hasWork = hasUnsaved || !blocked && isDialogOpen();
  const keepScreen = hasWork || legalHold !== null || sessionHeld;
  const [legalReadFor, setLegalReadFor] = useState<typeof accessError>(null);

  useEffect(() => {
    if (!blocked || keepScreen) return;
    let current = true;
    // La aceptación no puede recibir el Me anterior: pending=[] la devolvería a la ruta bloqueada.
    void queryClient.invalidateQueries({ queryKey: currentUserQueryKey }).then(() => { if (current) setLegalReadFor(accessError); });
    return () => { current = false; };
  }, [accessError, blocked, keepScreen, queryClient]);

  useEffect(() => {
    if ((blocked || pendingLegal) && hasWork && !sessionHeld && legalHold === null) {
      void requestLegalAcceptance();
    }
  }, [blocked, pendingLegal, hasWork, sessionHeld, legalHold]);

  if (keepScreen && data) return <Outlet />;
  if (isPending || (blocked && (legalReadFor !== accessError || isFetching))) return <PageLoading />;
  // «Criterio · Avisos» (Pantalla de error): sin /api/me no se puede mostrar nada; «Reintentar» lo vuelve a pedir.
  if (!data || (blocked && isError)) return <LoadErrorPage standalone onRetry={() => { void refetch(); }} />;
  if (blocked || pendingLegal) return <Navigate to={accountPagePaths.acceptLegal} state={{ returnTo: location.pathname + location.search }} replace />;
  return <Outlet />;
}
