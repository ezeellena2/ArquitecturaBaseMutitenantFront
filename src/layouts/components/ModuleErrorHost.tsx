import { useQueryClient } from "@tanstack/react-query";
import { Suspense, useLayoutEffect, useState, type ReactNode } from "react";
import { matchPath } from "react-router";
import { useTranslation } from "react-i18next";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import { registerServerErrorAction } from "@/shared/api/serverErrorAction";
import type { MeResponse } from "@/shared/api/types";
import type { ModuleErrorProps, ModuleRegistration } from "@/shared/modules/types";
import { PageLoading } from "@/shared/ui/PageLoading";
import { useModuleRegistry } from "@/shared/modules/useModules";
import { Spinner } from "@/shared/ui/Spinner";

/** Ofrece la acción sin perder la pantalla de origen. Una sesión anterior no puede reabrir su borrador. */
export function ModuleErrorHost({ pathname, covered, disabled, children }: {
  pathname?: string; covered?: boolean; disabled?: boolean; children?: ReactNode;
}) {
  const { data: me } = useCurrentUser();
  const modules = useModuleRegistry();
  const owner = me && !disabled ? modules.find(item => item.serverError?.guard(me) === "allowed") : undefined;
  const action = owner?.serverError;
  const route = action?.draftPath && pathname && matchPath(action.draftPath, pathname)
    ? owner?.routes.find(item => item.path === action.draftPath) : undefined;
  // Si falta el permiso, la ruta normal conserva su 403 o 404. El resto del marco no cambia de identidad.
  const page = Boolean(me && route && route.access === me.access && route.guard(me) === "allowed");
  return <>
    {!page && children}
    {me && action && <ActiveHost key={JSON.stringify([me.id, me.activeTenantId, me.access, owner?.id])}
      me={me} action={action} pathname={pathname} page={page} covered={covered} />}
  </>;
}

function ActiveHost({ me, action, pathname, page, covered }: {
  me: MeResponse; action: NonNullable<ModuleRegistration["serverError"]>; pathname?: string; page: boolean; covered?: boolean;
}) {
  const client = useQueryClient();
  const { t } = useTranslation();
  const [report, setReport] = useState<{ panel: Pick<ModuleErrorProps, "traceId" | "returnFocus">; path?: string }>();
  const [retained, retain] = useState(false);
  const [revision, reset] = useState(0);
  if (report && !retained && (report.path !== pathname || covered)) setReport(undefined);
  useLayoutEffect(() => {
    if (report || retained || page || covered) return;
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
        if (allowed()) setReport({ panel: { traceId, returnFocus }, path: pathname });
      } };
    });
    return () => { current = false; unregister(); };
  }, [action, client, covered, me.access, me.activeTenantId, me.id, page, pathname, report, retained, t]);
  if (!page && !report && !retained) return null;
  function close() {
    setReport(undefined);
    retain(false);
    reset(value => value + 1);
  }
  return <Suspense fallback={report ? <Spinner /> : <PageLoading />}>
    <action.Content key={revision} {...(report?.panel ?? { traceId: undefined, returnFocus: null })}
      draft={action.draftPath ? { page: !report, covered, retain } : undefined} onClose={close} />
  </Suspense>;
}
