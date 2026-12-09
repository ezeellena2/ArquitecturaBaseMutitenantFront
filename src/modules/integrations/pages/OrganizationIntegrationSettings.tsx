import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { SettingsGroup, SettingsItem } from "@/shared/ui/app/SettingsGroup";
import { Page } from "@/shared/ui/Page";
import { Button } from "@/shared/ui/button";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Section } from "@/shared/ui/Section";
import { toastSuccess } from "@/shared/ui/sonner";
import { credentialsKey, fetchIntegrationList, integrationListKey, type IntegrationCredentialCreated } from "../api/credentials";
import { IntegrationCredentialActions } from "../components/IntegrationCredentialActions";
import { useCredentialRowActions, type CredentialAction } from "../lib/useCredentialRowActions";
import { IntegrationList } from "../components/IntegrationList";
import { IntegrationSecretDialog } from "../components/IntegrationSecretDialog";
import { integrationDetailPath, integrationListPath, integrationSettingsPath, newCredentialPath } from "../paths";

const filterKeys = [] as const;

export function OrganizationIntegrationSettings() {
  const { phone } = useAppChrome();
  return phone ? <MobileIntegrationEntry /> : <OrganizationIntegrationInventory />;
}

function MobileIntegrationEntry() {
  const { t } = useTranslation("integrations");
  const format = useFormat();
  const list = { page: 1, pageSize: 10 };
  const expired = { ...list, status: "expired" as const };
  const total = useQuery({ queryKey: integrationListKey(list), queryFn: () => fetchIntegrationList(list), meta: { silent: true } });
  const expiredRows = useQuery({ queryKey: integrationListKey(expired), queryFn: () => fetchIntegrationList(expired), meta: { silent: true } });
  const count = total.data?.totalCount;
  const expiredCount = expiredRows.data?.totalCount;
  return <section aria-label={t("title")}>
    <h2 className="mb-2 text-[0.84375rem] font-semibold text-[var(--t2)]">{t("title")}</h2>
    <SettingsGroup label={t("title")} className="mx-0">
      <SettingsItem to={integrationListPath} label={t("title")}
        title={count === undefined || format.isLoading ? t("title") : t("mobileCount", countOf(format, count))}
        detail={expiredCount && !format.isLoading ? t("mobileExpiredCount", countOf(format, expiredCount)) : undefined} />
    </SettingsGroup>
  </section>;
}

export function OrganizationIntegrationListPage() {
  const { t } = useTranslation("integrations");
  useBreadcrumbLeaf(t("title"));
  return <OrganizationIntegrationInventory standalone />;
}

export function OrganizationIntegrationInventory({ standalone = false, children }: { standalone?: boolean; children?: ReactNode }) {
  const { t } = useTranslation(["integrations", "settings"]);
  const { phone, hideBottomNav } = useAppChrome();
  useEffect(() => {
    if (!phone || !standalone) return;
    hideBottomNav(true);
    return () => hideBottomNav(false);
  }, [hideBottomNav, phone, standalone]);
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
  const create = { label: t("create"), onClick: () => { void navigate(newCredentialPath); } };
  const list = <>
      <IntegrationList rows={result.data?.items ?? []} loading={result.isPending}
        error={result.isError ? apiErrorMessage(result.error, t) : undefined} failure={result.error} onRetry={() => { void result.refetch(); }}
        open={(row) => integrationDetailPath(row.id)}
        actions={(row) => <RowActions title={row.name} label={t("rowActions", { name: row.name })} actions={rowActions(row)} />} />
      {paginationProps && paginationProps.totalPages > 1 ? <Pagination {...paginationProps} label={t("pagination")} /> : null}
    </>;
  return <>
    {standalone ? <Page title={t("title")} phoneBody="flush" phoneSubtitle={t("settings:title")} backTo={{ to: integrationSettingsPath, label: t("settings:title") }} fab={create}
      actions={phone ? undefined : <Button onClick={create.onClick}>{create.label}</Button>}>{list}</Page>
      : <Section title={t("title")} phone="inset" action={create}>{list}</Section>}
    {children}
    {action ? <IntegrationCredentialActions action={action} onClose={() => setAction(null)}
      onSecret={(credential) => { setSecret({ credential, trigger: action.trigger }); refresh(); }}
      onRevoked={() => { toastSuccess(t("revoke.removed", { name: action.row.name })); refresh(); }} /> : null}
    {secret ? <IntegrationSecretDialog credential={secret.credential} rotated returnFocusTo={secret.trigger} onClose={() => setSecret(undefined)} /> : null}
  </>;
}
