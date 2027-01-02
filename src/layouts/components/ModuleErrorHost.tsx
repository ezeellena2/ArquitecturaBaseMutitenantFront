import { useQueryClient } from "@tanstack/react-query";
import { Suspense, useLayoutEffect, useState, type ReactNode } from "react";
import { matchPath } from "react-router";
import { useTranslation } from "react-i18next";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import { registerServerErrorAction } from "@/shared/api/serverErrorAction";
import type { MeResponse } from "@/shared/api/types";
import type { ModuleErrorProps, ModuleOrigin, ModuleRegistration } from "@/shared/modules/types";
import { PageLoading } from "@/shared/ui/PageLoading";
import { businessNavigation } from "../navigation/business";
import { useModuleRegistry } from "@/shared/modules/useModules";
import { Spinner } from "@/shared/ui/Spinner";

/** Ofrece la acción sin perder la pantalla de origen. Una sesión anterior no puede reabrir su borrador. */
export function ModuleErrorHost({ pathname, search = "", covered, disabled, children }: {
  pathname?: string; search?: string; covered?: boolean; disabled?: boolean; children?: ReactNode;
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
    {me && owner && action && <ActiveHost key={JSON.stringify([me.id, me.activeTenantId, me.access, owner.id])}
      me={me} owner={owner} action={action} pathname={pathname} search={search} page={page} covered={covered} />}
  </>;
}

/** La última pantalla de afuera del módulo. Si se entró directo al módulo, su propia pantalla. Nace y muere con la identidad. */
function useOrigin(owner: ModuleRegistration, draftPath: string | undefined, pathname: string | undefined, search: string) {
  const [origin, remember] = useState<ModuleOrigin & { own: boolean }>();
  // «Más» es el menú del teléfono: se pasa por ahí para llegar a Soporte y no dice dónde estaba la persona.
  if (pathname && pathname !== businessNavigation.moreTo && !(draftPath && matchPath(draftPath, pathname)) && (origin?.pathname !== pathname || origin.search !== search)) {
    const own = owner.routes.some(route => matchPath(route.path, pathname));
    if (!own || !origin || origin.own) remember({ pathname, search, own });
  }
  return origin;
}

function ActiveHost({ me, owner, action, pathname, search, page, covered }: {
  me: MeResponse; owner: ModuleRegistration; action: NonNullable<ModuleRegistration["serverError"]>;
  pathname?: string; search: string; page: boolean; covered?: boolean;
}) {
  const client = useQueryClient();
  const { t } = useTranslation();
  const [report, setReport] = useState<{ panel: Pick<ModuleErrorProps, "traceId" | "returnFocus">; path?: string }>();
  const [retained, retain] = useState(false);
  const [kept, keep] = useState(false);
  const origin = useOrigin(owner, action.draftPath, pathname, search);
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
  function close() {
    setReport(undefined);
    retain(false);
  }
  function discard() {
    retain(false);
    keep(false);
    reset(value => value + 1);
  }
  // Un reporte abierto encima tiene su propio pedido: el borrador de la página sigue montado, sin mostrarse.
  return <>
    {(kept || !report && (page || retained)) && <Suspense fallback={page ? <PageLoading /> : null}>
      <action.Content key={revision} traceId={undefined} returnFocus={null} onClose={discard}
        draft={action.draftPath ? { page: true, covered: !!report, retain, keep, origin } : undefined} />
    </Suspense>}
    {report && <Suspense fallback={<Spinner />}>
      <action.Content {...report.panel} draft={action.draftPath ? { page: false, covered, retain } : undefined} onClose={close} />
    </Suspense>}
  </>;
}
