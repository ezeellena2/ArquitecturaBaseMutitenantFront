import { featureOn } from "@/shared/modules/featureOn";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { platformAuditQueryRoot } from "@/shared/api/resourceOptions";
import { useRetryAfterCountdown } from "@/shared/api/useRetryAfterCountdown";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import type { ModulePlatformOrganizationTabProps } from "@/shared/modules/types";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FilterBar } from "@/shared/ui/FilterBar";
import { FormError } from "@/shared/ui/FormError";
import { Section } from "@/shared/ui/Section";
import { toastSuccess } from "@/shared/ui/sonner";
import { credentialsKey, fetchIntegrationList, integrationListKey, type IntegrationCredentialCreated, type IntegrationScope } from "../api/credentials";
import { IntegrationCredentialActions } from "../components/IntegrationCredentialActions";
import { IntegrationCredentialEditor } from "../components/IntegrationCredentialEditor";
import { IntegrationList } from "../components/IntegrationList";
import { IntegrationSecretDialog } from "../components/IntegrationSecretDialog";
import { integrationStatuses, toIntegrationListQuery } from "../lib/listQuery";
import { useCredentialRowActions, type CredentialAction } from "../lib/useCredentialRowActions";
import { useIntegrationCredentialEditor } from "../lib/useIntegrationCredentialEditor";

const filterKeys = ["status"] as const;
const all = "all";

/** Permite al operador administrar credenciales con los permisos de Plataforma y el motivo requerido. */
export function PlatformIntegrationTab(props: ModulePlatformOrganizationTabProps) {
  const manage = props.me.effectivePermissions.platform.includes("platform.integrations.manage");
  const key = [props.me.id, props.organization.id, props.feature && featureOn(props.feature), manage].join(":");
  return <IntegrationTabContent {...props} key={key} manage={manage} />;
}

function IntegrationTabContent({ organization, feature, manage }: ModulePlatformOrganizationTabProps & { manage: boolean }) {
  const { t } = useTranslation(["integrations", "common"]);
  const client = useQueryClient();
  const scope = { tenantId: organization.id };
  const [creating, setCreating] = useState(false);
  const [action, setAction] = useState<CredentialAction | null>(null);
  const [secret, setSecret] = useState<{ credential: IntegrationCredentialCreated; rotated?: boolean; trigger?: HTMLElement | null }>();
  const rowActions = useCredentialRowActions(setAction, true);
  const list = usePagedQuery({
    prefix: "integrations", filterKeys, enabled: !feature || featureOn(feature), toQuery: toIntegrationListQuery,
    queryKey: (query) => integrationListKey(query, scope), queryFn: (query) => fetchIntegrationList(query, scope), meta: { silent: true },
  });
  const { filters, query, result } = list;
  const disabled = !!feature && !featureOn(feature) || result.error instanceof ApiError && result.error.code === "Integrations.ModuleDisabled";
  if (disabled && (creating || action || secret)) {
    setCreating(false);
    setAction(null);
    setSecret(undefined);
  }
  const disabledReason = disabled ? t("platform.moduleDisabled", { organization: organization.name }) : undefined;
  function refresh() {
    void client.invalidateQueries({ queryKey: credentialsKey(scope) });
    void client.invalidateQueries({ queryKey: platformAuditQueryRoot });
  }
  return <>
    <div className="max-md:mx-3 max-md:mb-3">
      <Section title={t("title")} headingIcon={<KeyRound className="size-4" />} action={manage ? { label: t("platform.create"), onClick: () => setCreating(true),
        disabled, disabledReason } : undefined}>
        <div className="p-3 md:px-4">
          {disabled ? <Banner tone="warning">{disabledReason}</Banner>
            : <p className="text-[0.8125rem] text-[var(--t2)]">{t("platform.description", { organization: organization.name })}</p>}
        </div>
        {disabled ? null : <>
          <FilterBar className="rounded-none border-0 pt-0 md:px-4" phoneTools="compact" screen={t("title")} label={t("platform.filters")} filters={[{
            key: "status", label: t("platform.anyStatus"), menuLabel: t("columns.status"), value: query.status ?? "", active: query.status !== undefined,
            onChange: (value) => filters.setFilter("status", value === all ? undefined : value),
            options: [all, ...integrationStatuses].map((status) => ({ value: status, label: t(`tabs.${status}`) })),
          }]} clearLabel={t("common:actions.clear")} onClear={filters.clear} />
          <IntegrationList list={list} scope={scope} actions={manage ? rowActions : undefined} filtered={query.status !== undefined} onClear={filters.clear} />
        </>}
      </Section>
    </div>
    {manage && !disabled && creating ? <PlatformCreateDialog scope={scope} onClose={() => setCreating(false)} onSecret={(credential) => {
      setCreating(false); setSecret({ credential }); refresh();
    }} /> : null}
    {manage && !disabled && action ? <IntegrationCredentialActions action={action} scope={scope} onClose={() => setAction(null)}
      onSecret={(credential) => { setSecret({ credential, rotated: true, trigger: action.trigger }); refresh(); }}
      onRevoked={() => { toastSuccess(t("revoke.removed", { name: action.row.name })); refresh(); }} /> : null}
    {manage && !disabled && secret ? <IntegrationSecretDialog platform credential={secret.credential} rotated={secret.rotated} returnFocusTo={secret.trigger}
      onClose={() => setSecret(undefined)} /> : null}
  </>;
}

function PlatformCreateDialog({ scope, onClose, onSecret }: {
  scope: IntegrationScope;
  onClose: () => void;
  onSecret: (credential: IntegrationCredentialCreated) => void;
}) {
  const { t } = useTranslation(["integrations", "common"]);
  const restore = useRestoreFocusOnClose();
  const formId = useId();
  const limit = useRetryAfterCountdown();
  const editor = useIntegrationCredentialEditor({ scope, onSecret, limit });
  return <Dialog open onOpenChange={(open) => { if (!open && !editor.pending) onClose(); }}>
    <DialogContent onCloseAutoFocus={restore} showCloseButton={!editor.pending}>
      <DialogHeader><DialogTitle>{t("platform.createTitle")}</DialogTitle></DialogHeader>
      <DialogBody>
        <IntegrationCredentialEditor editor={editor} formId={formId} scope={scope}>
          <FormError message={editor.errorMessage(editor.failure)} />
        </IntegrationCredentialEditor>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={editor.pending} onClick={onClose}>{t("common:actions.cancel")}</Button>
        <Button type="submit" form={formId} disabled={limit.isRunning} pending={editor.pending}>{limit.label ?? t("form.create")}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
