import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAccessError } from "@/shared/api/accessErrorStore";
import { accountErrorCodes, accountPagePaths } from "@/shared/api/accountContract";
import { useHasUnsavedWork } from "@/shared/lib/unsavedWork";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { PageLoading } from "@/shared/ui/PageLoading";
import { requestLegalAcceptance, useLegalHold } from "./legalHold";
import { useSessionHold } from "./sessionHold";
import { currentUserQueryKey, useCurrentUser } from "./useCurrentUser";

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
  // Con algo sin guardar, la pantalla no se desmonta: el diálogo encima deja aceptar en otra pestaña sin perder lo escrito.
  const keepScreen = hasUnsaved || legalHold !== null || sessionHeld;
  const [legalReadFor, setLegalReadFor] = useState<typeof accessError>(null);

  useEffect(() => {
    if (!blocked || keepScreen) return;
    let current = true;
    // La aceptación no puede recibir el Me anterior: pending=[] la devolvería a la ruta bloqueada.
    void queryClient.invalidateQueries({ queryKey: currentUserQueryKey }).then(() => { if (current) setLegalReadFor(accessError); });
    return () => { current = false; };
  }, [accessError, blocked, keepScreen, queryClient]);

  useEffect(() => {
    if ((blocked || pendingLegal) && hasUnsaved && !sessionHeld && legalHold === null) {
      void requestLegalAcceptance();
    }
  }, [blocked, pendingLegal, hasUnsaved, sessionHeld, legalHold]);

  if (keepScreen && data) return <Outlet />;
  if (isPending || (blocked && (legalReadFor !== accessError || isFetching))) return <PageLoading />;
  // «Criterio · Avisos» (Pantalla de error): sin /api/me no se puede mostrar nada; «Reintentar» lo vuelve a pedir.
  if (!data || (blocked && isError)) return <LoadErrorPage standalone onRetry={() => { void refetch(); }} />;
  if (blocked || pendingLegal) return <Navigate to={accountPagePaths.acceptLegal} state={{ returnTo: location.pathname + location.search }} replace />;
  return <Outlet />;
}
