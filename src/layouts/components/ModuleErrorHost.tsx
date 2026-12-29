import { useQueryClient } from "@tanstack/react-query";
import { Suspense, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import { registerServerErrorAction } from "@/shared/api/serverErrorAction";
import type { MeResponse } from "@/shared/api/types";
import type { ModuleErrorProps } from "@/shared/modules/types";
import { useModuleRegistry } from "@/shared/modules/useModules";
import { Spinner } from "@/shared/ui/Spinner";

/** Ofrece la acción sin perder la pantalla de origen. Una sesión anterior no puede reabrir su borrador. */
export function ModuleErrorHost() {
  const { data: me } = useCurrentUser();
  const modules = useModuleRegistry();
  const action = me && modules.find(item => item.serverError?.guard(me) === "allowed")?.serverError;
  return me && action ? <ActiveHost key={JSON.stringify([me.id, me.activeTenantId, me.access])} me={me} /> : null;
}

function ActiveHost({ me }: { me: MeResponse }) {
  const client = useQueryClient();
  const { t } = useTranslation();
  const action = useModuleRegistry().find(item => item.serverError?.guard(me) === "allowed")?.serverError;
  const [report, setReport] = useState<Omit<ModuleErrorProps, "onClose">>();
  useLayoutEffect(() => {
    if (!action || report) return;
    let current = true;
    const allowed = () => {
      const profile = client.getQueryData<MeResponse>(currentUserQueryKey);
      return current && profile?.id === me.id && profile.activeTenantId === me.activeTenantId
        && profile.access === me.access && action.guard(profile) === "allowed"
        && !document.querySelector('[role="dialog"], [role="alertdialog"], dialog[open]');
    };
    const unregister = registerServerErrorAction(client, traceId => {
      if (!allowed()) return undefined;
      const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      return { label: t(action.labelKey), onClick: () => {
        if (allowed()) setReport({ traceId, returnFocus });
      } };
    });
    return () => { current = false; unregister(); };
  }, [action, client, me.access, me.activeTenantId, me.id, report, t]);
  if (!action || !report) return null;
  return <Suspense fallback={<Spinner />}><action.Content {...report} onClose={() => setReport(undefined)} /></Suspense>;
}
