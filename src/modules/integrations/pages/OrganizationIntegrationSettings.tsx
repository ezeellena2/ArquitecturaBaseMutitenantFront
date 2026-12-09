import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Section } from "@/shared/ui/Section";
import { toastSuccess } from "@/shared/ui/sonner";
import { credentialsKey, fetchIntegrationList, integrationListKey, type IntegrationCredentialCreated } from "../api/credentials";
import { IntegrationCredentialActions } from "../components/IntegrationCredentialActions";
import { useCredentialRowActions, type CredentialAction } from "../lib/useCredentialRowActions";
import { IntegrationList } from "../components/IntegrationList";
import { IntegrationSecretDialog } from "../components/IntegrationSecretDialog";
import { integrationDetailPath, newCredentialPath } from "../paths";

const filterKeys = [] as const;

export function OrganizationIntegrationSettings() {
  const { t } = useTranslation("integrations");
  const navigate = useNavigate();
  const client = useQueryClient();
  const [action, setAction] = useState<CredentialAction | null>(null);
  const [secret, setSecret] = useState<{ credential: IntegrationCredentialCreated; trigger?: HTMLElement | null }>();
  const rowActions = useCredentialRowActions(setAction);
  const { result, paginationProps } = usePagedQuery({
    prefix: "integrations", filterKeys, toQuery: ({ page, pageSize }) => ({ page, pageSize }),
    queryKey: integrationListKey, queryFn: fetchIntegrationList, meta: { silent: true },
  });
  function refresh() { void client.invalidateQueries({ queryKey: credentialsKey() }); }
  return <>
    <Section title={t("title")} phone="inset" action={{ label: t("create"), onClick: () => { void navigate(newCredentialPath); } }}>
      <IntegrationList rows={result.data?.items ?? []} loading={result.isPending}
        error={result.isError ? apiErrorMessage(result.error, t) : undefined} failure={result.error} onRetry={() => { void result.refetch(); }}
        open={(row) => integrationDetailPath(row.id)}
        actions={(row) => <RowActions title={row.name} label={t("rowActions", { name: row.name })} actions={rowActions(row)} />} />
      {paginationProps && paginationProps.totalPages > 1 ? <Pagination {...paginationProps} label={t("pagination")} /> : null}
    </Section>
    {action ? <IntegrationCredentialActions action={action} onClose={() => setAction(null)}
      onSecret={(credential) => { setSecret({ credential, trigger: action.trigger }); refresh(); }}
      onRevoked={() => { toastSuccess(t("revoke.removed", { name: action.row.name })); refresh(); }} /> : null}
    {secret ? <IntegrationSecretDialog credential={secret.credential} rotated returnFocusTo={secret.trigger} onClose={() => setSecret(undefined)} /> : null}
  </>;
}
