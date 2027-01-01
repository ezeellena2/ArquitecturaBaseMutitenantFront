/** Solo «De todos» puede abrir una falla. La dirección no habilita una conversación ni sustituye el permiso. */
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { sessionSignal } from "@/auth/sessionScope";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { readAllAccess } from "../access";
import { helpdeskQueryRoot } from "../api/helpdesk";
import { fetchSystemFailure } from "../api/incidents";
import { DetailPanel, type PanelNavigation } from "./RequestPanel";
import { SystemFailureSummary } from "./SystemFailureSummary";

export function SystemFailurePanel({ id, ...navigation }: PanelNavigation & { id: string }) {
  const { data: me, isSuccess, fetchStatus, refetch: refreshProfile } = useCurrentUser();
  const { t } = useTranslation(["helpdeskRequests", "common"]);
  const accountId = me?.id;
  const organizationId = me?.activeTenantId;
  const allowed = isSuccess && !!accountId && !!organizationId && readAllAccess(me) === "allowed";
  useEffect(() => {
    if (!allowed) return;
    const check = () => {
      if (document.visibilityState === "visible") void refreshProfile();
    };
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [allowed, refreshProfile]);
  const query = useQuery({
    queryKey: [...helpdeskQueryRoot, "incident", accountId, organizationId, id],
    queryFn: async ({ signal }) => {
      if (!allowed) throw new DOMException("", "AbortError");
      const scope = AbortSignal.any([signal, sessionSignal()]);
      const summary = await fetchSystemFailure(id, scope);
      scope.throwIfAborted();
      // El permiso puede haber cambiado en otra sesión después de que el servidor emitió el 200.
      let profile = await refreshProfile();
      scope.throwIfAborted();
      // Si al recuperar foco se inició una lectura más reciente, esperar esa misma consulta.
      if (profile.isFetching) profile = await refreshProfile({ cancelRefetch: false });
      scope.throwIfAborted();
      if (!profile.isSuccess || profile.fetchStatus !== "idle" || profile.data.id !== accountId ||
        profile.data.activeTenantId !== organizationId || readAllAccess(profile.data) !== "allowed") {
        throw new DOMException("", "AbortError");
      }
      return { ...summary, accountId, organizationId };
    },
    enabled: allowed, gcTime: 0, staleTime: 0, retry: false,
    meta: { silent: true, refreshesScreenOnForbidden: true },
  });
  const wait = useRetryAfterOf(query.error);
  if (!allowed) return null;
  const denied = query.error instanceof ApiError && [401, 403, 404].includes(query.error.status);
  return <DetailPanel {...navigation} label={t("systemFailure.title")}>
    <div className="min-w-0 max-md:p-4">
      {query.isSuccess && query.isFetchedAfterMount && fetchStatus === "idle" ? <SystemFailureSummary view="all" summary={query.data} />
        : query.isError ? <FormError message={denied ? t("systemFailure.missing") : <>
          {t("systemFailure.failed")}
          <Button type="button" variant="link" disabled={query.isFetching || wait.isRunning} onClick={() => void query.refetch()}>
            {wait.label || t("common:actions.retry")}
          </Button>
        </>} /> : <FormSkeleton />}
    </div>
  </DetailPanel>;
}
