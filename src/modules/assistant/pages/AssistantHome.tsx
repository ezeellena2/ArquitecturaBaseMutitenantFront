import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { ApiError } from "@/shared/api/ApiError";
import { ForbiddenPage } from "@/shared/ui/ForbiddenPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Spinner } from "@/shared/ui/Spinner";
import { Surface } from "@/shared/ui/Surface";
import { homeOf } from "@/tenancy/access";
import { AssistantWorkspace } from "../components/AssistantWorkspace";
import { useAssistantSession } from "../hooks/useAssistantSession";
import { isUnavailableConversation } from "../errors";
import type { AssistantHomeProps } from "./assistantHomeProps";
export type { AssistantHomeProps } from "./assistantHomeProps";

/// La entrada al Asistente en cualquier acceso. Decide qué va si está apagado, sin permiso, cargando o con error; la conversación la
/// arma `AssistantWorkspace`. La `key` empieza de cero al cambiar de perfil, así nada pasa de una organización a otra.
export function AssistantHome(props: AssistantHomeProps) {
  if (!props.enabled) return null;
  return <AssistantSession key={`${props.scope.access}:${props.scope.tenantId}:${props.scope.userId}`} {...props} />;
}

function AssistantSession(props: AssistantHomeProps) {
  const { t } = useTranslation("assistant");
  const session = useAssistantSession(props);
  const { operations, unavailable, runtime, scope, selectedId, state } = session;
  if (!operations.active || unavailable && props.onUnavailable) return null;
  // Una conversación que esta versión no puede leer (0064 §6) no es un error de la pantalla: el hilo lo dice y se borra.
  const error = runtime.state.error ?? (isUnavailableConversation(runtime.detail.error) ? null : runtime.detail.error);
  if (error instanceof ApiError && error.status === 403) return <ForbiddenPage homePath={homeOf(scope.access)} />;
  if (error instanceof ApiError && error.status === 404) return <NotFoundPage homePath={homeOf(scope.access)} />;
  // Si falla una relectura, lo que ya se ve sigue a la vista, con lo escrito en la caja.
  if (error && (runtime.state.isLoadingError || runtime.detail.isLoadingError)) return <AssistantCoreStatus {...props} title={t("title")} status={<LoadErrorPage screen={t("title")} onRetry={() => { void runtime.state.refetch(); if (selectedId) void runtime.detail.refetch(); }} />} />;
  if (!state) return <AssistantCoreStatus {...props} title={t("title")} status={<p role="status" className="flex items-center gap-2 px-5 py-6 text-[0.875rem] text-[var(--t2)]"><Spinner decorative className="inline-flex shrink-0 [&>span]:size-4" />{t("loading")}</p>} />;
  return <AssistantWorkspace props={props} session={session} state={state} />;
}

function AssistantCoreStatus({ title, banner, welcome, children: core, status }: { title: string; banner?: ReactNode; welcome?: ReactNode; children?: ReactNode; status?: ReactNode }) {
  // El núcleo conserva su bienvenida y pendientes mientras State espera o falla.
  if (!core && !welcome && !banner) return status;
  return <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-auto pb-4 lg:pb-5">{banner}{welcome}<Surface className="shrink-0 overflow-hidden"><section aria-label={title}>
    <h2 className="flex min-h-13 items-center border-b border-[var(--borde)] px-5 text-[0.9375rem] font-semibold">{title}</h2>{status}
  </section></Surface>{core}</div>;
}
