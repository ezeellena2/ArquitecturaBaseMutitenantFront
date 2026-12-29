/** Panel contextual del Asistente que reutiliza el espacio de conversación enviando la pantalla y el registro actuales. */
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Sparkles, SquarePen } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { permissionsOf } from "@/auth/usePermissions";
import { useResolvedAssistantContext, type ResolvedAssistantContext } from "@/shared/assistant-context/assistantContextStore";
import type { ModuleSidePanelProps } from "@/shared/modules/types";
import { useModuleRegistry } from "@/shared/modules/useModules";
import { Button } from "@/shared/ui/button";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { RowActions } from "@/shared/ui/RowActions";
import { Spinner } from "@/shared/ui/Spinner";
import { CloseIcon } from "@/shared/ui/icons";
import { activeOrganization } from "@/tenancy/access";
import { useProfiles } from "@/tenancy/useProfiles";
import type { AssistantStateResponse } from "../api/types";
import { AssistantWorkspace } from "../components/AssistantWorkspace";
import { isUnavailableConversation } from "../errors";
import { useAssistantSession } from "../hooks/useAssistantSession";
import { moduleLinkPath } from "../lib/assistantLinks";
import { assistantConversationTitle } from "../lib/conversationTitle";
import type { AssistantHomeProps } from "../pages/assistantHomeProps";

function ScreenReferenceChip({ resolved, detached, onDetach, onReattach }: {
  resolved: ResolvedAssistantContext;
  detached: boolean;
  onDetach: () => void;
  onReattach: () => void;
}) {
  const { t } = useTranslation("assistant");
  if (detached) {
    return (
      <div className="mx-3.5 mt-3 flex min-h-9.5 shrink-0 items-center gap-2 rounded-lg border border-dashed border-[var(--borde2)] bg-[var(--s2)] py-1.5 pl-3 pr-1.5 text-[0.8125rem] text-[var(--t2)]">
        <span className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{t("panel.noScreen")}</span>
        <button
          type="button"
          onClick={onReattach}
          className="relative inline-flex min-h-7.5 shrink-0 items-center rounded-md px-2 text-[0.8125rem] font-semibold text-[var(--marca-tx)] hover:bg-[var(--marca-t)] focus-visible:outline-2 focus-visible:outline-[var(--foco)] max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-1.75"
        >
          {t("panel.useThis")}
        </button>
      </div>
    );
  }
  return (
    <div className="mx-3.5 mt-3 flex min-h-9.5 shrink-0 items-center gap-2 rounded-lg bg-[var(--marca-t)] py-1.5 pl-3 pr-1.5 text-[0.8125rem] text-[var(--marca-tx)]">
      <span className="shrink-0">{t("panel.inScreen")}</span>
      <strong className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{resolved.chipLabel}</strong>
      <button
        type="button"
        aria-label={t("panel.detach")}
        onClick={onDetach}
        className="relative inline-flex size-7.5 shrink-0 items-center justify-center rounded-md text-current hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:outline-[var(--foco)] max-md:after:absolute max-md:after:-inset-1.75"
      >
        <CloseIcon className="size-4" />
      </button>
    </div>
  );
}

function PanelEmptyState({ resolved, detached, contextEnabled, personal, disabled, onAsk }: {
  resolved: ResolvedAssistantContext | null;
  detached: boolean;
  contextEnabled: boolean;
  personal: boolean;
  disabled: boolean;
  onAsk: (prompt: string) => void;
}) {
  const { t } = useTranslation("assistant");
  // Lo que se dice de la pantalla vale solo si la pregunta la lleva: con el contexto prendido y sin quitar la referencia.
  const screen = !detached && contextEnabled ? resolved : null;
  const title = screen?.leafName ? t("panel.askAbout", { name: screen.leafName }) : t("panel.askTitle");
  const subtitle = personal ? t("panel.askPersonalSubtitle") : screen ? t("panel.askSubtitle") : t("panel.askPlainSubtitle");
  const asks = screen?.asks.slice(0, 3) ?? [];
  return (
    <div className="flex flex-1 flex-col gap-4 overflow-auto px-4 py-5">
      <div className="mt-2">
        <span className="mb-3 inline-flex size-10.5 items-center justify-center rounded-[0.5625rem] bg-[var(--marca-t)] text-[var(--marca)]">
          <Sparkles className="size-5" aria-hidden="true" />
        </span>
        <h3 className="text-[1.1875rem] leading-snug font-bold tracking-[-0.02em] text-[var(--t1)]">{title}</h3>
        <p className="mt-1 text-[0.875rem] text-[var(--t2)]">{subtitle}</p>
      </div>
      {asks.length > 0 ? (
        <div className="flex flex-col gap-2">
          {asks.map((ask) => (
            <Button
              key={ask}
              type="button"
              variant="outline"
              disabled={disabled}
              onClick={() => onAsk(ask)}
              className="relative h-auto min-h-10.5 justify-start max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-0.5 gap-2.5 rounded-[0.5625rem] border-[var(--borde)] px-3.5 py-2 text-left text-[0.875rem] font-medium whitespace-normal text-[var(--t1)] hover:border-[var(--marca)] hover:bg-[var(--marca-t)]"
            >
              <Sparkles className="size-4 shrink-0 text-[var(--marca)]" aria-hidden="true" />
              <span>{ask}</span>
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function AssistantPanel({ me, onClose, onUnavailable }: ModuleSidePanelProps) {
  const { t, i18n } = useTranslation(["assistant", "common"]);
  const client = useQueryClient();
  const navigate = useNavigate();
  const registry = useModuleRegistry();
  const { profiles, status } = useProfiles();
  const [detached, setDetached] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const permissions = me.access === "platform" ? me.effectivePermissions.platform : me.effectivePermissions.organization;
  const current = useResolvedAssistantContext(me.access, i18n.language, permissions);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const routeAllowed = (path: string) => registry.some((module) =>
    module.routes.some((route) => route.path === path && route.access === me.access && route.guard(me) === "allowed"));
  const configurationPath = me.access === "platform" ? "/plataforma/asistente/configuracion" : "/org/asistente/configuracion";
  const usagePath = me.access === "platform" ? "/plataforma/asistente/uso" : "/org/asistente/uso";
  // El marco sigue montado cuando se retira un módulo o permiso. La dirección sola no habilita el contexto.
  const { hasFeature } = permissionsOf(me);
  const hasPermission = (permission: string) => permissions.includes(permission);
  const resolved = current
    && (!current.screen.module || hasFeature(current.screen.module))
    && (current.screen.alsoRequires ?? []).every(hasFeature)
    && current.screen.permissions.every(hasPermission)
    && (!current.screen.anyOfPermissions?.length || current.screen.anyOfPermissions.some(hasPermission)) ? current : null;

  const stateRef = useRef<AssistantStateResponse | undefined>(undefined);
  const resolvedRef = useRef(resolved);
  const detachedRef = useRef(detached);
  useLayoutEffect(() => {
    resolvedRef.current = resolved;
    detachedRef.current = detached;
  }, [resolved, detached]);

  const scope = useMemo(
    () => ({ access: me.access, userId: me.id, tenantId: me.activeTenantId ?? null }),
    [me.access, me.id, me.activeTenantId],
  );
  const homeProps: AssistantHomeProps = {
    enabled: true,
    aside: true,
    scope,
    getContext: () => stateRef.current?.context === false || detachedRef.current ? undefined : resolvedRef.current?.requestContext,
    onUnavailable: () => {
      void client.invalidateQueries({ queryKey: currentUserQueryKey });
      onUnavailable();
    },
    organizationName: activeOrganization(me)?.name,
    hasPermission,
    canOpenLink: (routeKey) => { const path = moduleLinkPath(routeKey); return path === null || routeAllowed(path); },
    organizationIds: me.access === "consumer" ? me.organizations.map((organization) => organization.id) : undefined,
    organizationNames: me.access === "consumer" ? Object.fromEntries(me.organizations.map((organization) => [organization.id, organization.name])) : undefined,
    onOpenOrganization: me.access === "consumer" ? (id) => profiles.find((profile) => profile.key === id)?.select() : undefined,
    onConfigure: routeAllowed(configurationPath) ? () => { onClose(); void navigate(configurationPath); } : undefined,
    onUsage: routeAllowed(usagePath) ? () => { onClose(); void navigate(usagePath); } : undefined,
    onPrivacy: () => { onClose(); void navigate("/privacidad"); },
  };

  const session = useAssistantSession(homeProps);
  useLayoutEffect(() => { stateRef.current = session.state; }, [session.state]);
  const { runtime, state, select, phone, openConversation } = session;

  if (status) return <div className="fixed inset-0 z-[100]">{status}</div>;
  if (!session.operations.active || session.unavailable) return null;

  // Una conversación que esta versión no puede leer lo dice en el hilo (0064 §6): no es que falló la carga.
  const loadFailed = runtime.state.isLoadingError || (runtime.detail.isLoadingError && !isUnavailableConversation(runtime.detail.error));
  const header = (
    <header className="flex min-h-12.5 shrink-0 items-center gap-1.5 border-b border-[var(--borde)] px-2.5 md:px-3">
      {phone ? (
        <Button type="button" variant="icon" size="icon" className="relative size-10 max-md:after:absolute max-md:after:-inset-0.75" aria-label={t("panel.backToScreen")} onClick={onClose}>
          <ChevronLeft className="size-5.5" aria-hidden="true" />
        </Button>
      ) : null}
      <h2 ref={headingRef} tabIndex={-1} className="flex min-w-0 flex-1 items-center gap-2 px-1 text-[0.96875rem] font-semibold outline-none">
        <Sparkles className="size-4.5 shrink-0 text-[var(--marca)]" aria-hidden="true" />
        <span className="[overflow-wrap:anywhere]">{t("title")}</span>
      </h2>
      <RowActions label={t("panel.options")} title={openConversation ? assistantConversationTitle(openConversation, t) : undefined} actions={[
        { label: t("history.new"), accessibleName: t("history.new"), icon: SquarePen, onSelect: () => select(null) },
        ...(openConversation ? session.actions(openConversation) : []),
      ]} />
      {!phone ? (
        <Button type="button" variant="icon" size="icon" className="size-9" aria-label={t("common:actions.close")} title={t("common:actions.close")} onClick={onClose}>
          <CloseIcon className="size-4.5" />
        </Button>
      ) : null}
    </header>
  );

  return (
    <section aria-label={t("title")} className="flex min-h-0 flex-1 flex-col text-[var(--t1)]">
      {header}
      {loadFailed ? (
        <LoadErrorPage screen={t("title")} onRetry={() => { void runtime.state.refetch(); if (session.selectedId) void runtime.detail.refetch(); }} />
      ) : !state ? (
        <p role="status" className="flex flex-1 items-center justify-center gap-2 px-5 py-6 text-[0.875rem] text-[var(--t2)]">
          <Spinner decorative className="inline-flex shrink-0 [&>span]:size-4" />
          {t("loading")}
        </p>
      ) : (
        <AssistantWorkspace
          props={homeProps}
          session={session}
          state={state}
          panel={{
            onClose,
            topSlot: state.context && resolved ? (
              <ScreenReferenceChip
                resolved={resolved}
                detached={detached}
                onDetach={() => setDetached(true)}
                onReattach={() => setDetached(false)}
              />
            ) : null,
            emptyState: (disabled) => (
              <PanelEmptyState
                resolved={resolved}
                detached={detached}
                contextEnabled={state.context}
                personal={me.access === "consumer"}
                disabled={disabled}
                onAsk={(prompt) => { void session.sendText(prompt); }}
              />
            ),
          }}
        />
      )}
    </section>
  );
}
