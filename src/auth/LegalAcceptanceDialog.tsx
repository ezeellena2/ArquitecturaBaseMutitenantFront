import { useContext, useEffect, useEffectEvent } from "react";
import { useTranslation } from "react-i18next";
import { AuthContext } from "react-oidc-context";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/shared/api/ApiError";
import { clearAccessError, getAccessError, publishAccessError } from "@/shared/api/accessErrorStore";
import { accountErrorCodes, accountPaths } from "@/shared/api/accountContract";
import { api } from "@/shared/api/httpClient";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import type { MeResponse } from "@/shared/api/types";
import { isDialogOpen } from "@/shared/lib/toastClearance";
import { discardUnsavedWork, hasUnsavedWork } from "@/shared/lib/unsavedWork";
import { parseAccess } from "@/tenancy/access";
import { siteOfHost } from "@/tenancy/publicSite";
import { HoldScreenDialog } from "./HoldScreenDialog";
import { sessionSignal } from "./sessionScope";
import { acceptLegalHref, holdLegalAcceptance, registerLegalAcceptanceHost, useLegalHold, type LegalCheckOutcome } from "./legalHold";

/// «Actualizamos los términos» encima de lo que se estaba escribiendo, que queda detrás tal cual. Va en los providers de la app.
export function LegalAcceptanceDialog() {
  const { t } = useTranslation();
  const auth = useContext(AuthContext);
  const client = useQueryClient();
  const hold = useLegalHold();

  const openHold = useEffectEvent((): Promise<boolean> | null => {
    // Lo que se completa en un diálogo no se anota: también se iría con la pantalla.
    if (!hasUnsavedWork() && !isDialogOpen() || siteOfHost(globalThis.location.host).kind === "storefront") return null;
    const cached = client.getQueryData<MeResponse>(currentUserQueryKey);
    const profile = auth?.user?.profile;
    const access = parseAccess(profile?.access ?? cached?.access);
    const account = profile?.sub ?? cached?.id;
    if (!access || !account) return null;
    // Personal también tiene un espacio activo. Solo Plataforma carece de él.
    const tenant = access === "platform" ? null : profile?.tenant_id ?? cached?.activeTenantId;
    const signal = sessionSignal();

    const check = async (): Promise<LegalCheckOutcome> => {
      try {
        const me = await api.get<MeResponse>(accountPaths.me, { signal });
        signal.throwIfAborted();
        if (me.id !== account) return "otherAccount";
        if (me.access !== access || (me.activeTenantId ?? null) !== tenant) return "error";
        client.setQueryData(currentUserQueryKey, me);
        if ((me.pendingLegalDocuments?.length ?? 0) === 0) {
          if (getAccessError()?.code === accountErrorCodes.legalAcceptanceRequired) clearAccessError();
          return "accepted";
        }
        return "pending";
      } catch {
        return "error";
      }
    };

    return holdLegalAcceptance({
      access,
      account,
      acceptHref: acceptLegalHref(access),
      check,
      onLeave: () => {
        discardUnsavedWork();
        if (getAccessError()?.code !== accountErrorCodes.legalAcceptanceRequired) {
          publishAccessError(ApiError.client(403, accountErrorCodes.legalAcceptanceRequired));
        }
      },
    });
  });
  // Una sola vez: renovar la sesión cambia `auth`, y volver a anotarse cortaría la espera, con el pedido que tiene que seguir.
  useEffect(() => registerLegalAcceptanceHost(() => openHold()), []);

  if (!hold) return null;

  return <HoldScreenDialog
    legalAcceptance
    title={t("legalHold.title")}
    description={t("legalHold.description")}
    failureMessage={hold.failure && t(`legalHold.${hold.failure}`)}
    leaveLabel={t("legalHold.leave")}
    actionLabel={t("legalHold.accept")}
    actionHref={hold.acceptHref}
    onLeave={hold.leave}
  />;
}
