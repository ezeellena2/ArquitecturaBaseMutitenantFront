import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { activeOrganization } from "@/tenancy/access";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { SettingsGroup, SettingsItem } from "@/shared/ui/app/SettingsGroup";
import { Button } from "@/shared/ui/button";
import { FilterBar } from "@/shared/ui/FilterBar";
import { Page } from "@/shared/ui/Page";
import { Section } from "@/shared/ui/Section";
import { toastSuccess } from "@/shared/ui/sonner";
import { Surface } from "@/shared/ui/Surface";
import { credentialsKey, fetchIntegrationList, integrationListKey, type IntegrationCredentialCreated } from "../api/credentials";
import { IntegrationCredentialActions } from "../components/IntegrationCredentialActions";
import { IntegrationList } from "../components/IntegrationList";
import { IntegrationSecretDialog } from "../components/IntegrationSecretDialog";
import { integrationStatuses, toIntegrationListQuery } from "../lib/listQuery";
import { useCredentialRowActions, type CredentialAction } from "../lib/useCredentialRowActions";
import { integrationConnectPath, integrationListPath, integrationSettingsPath, newCredentialPath } from "../paths";

const filterKeys = ["status"] as const;
const all = "all";

/** Configuración muestra solo la entrada: el listado tiene su propia página, igual en la compu y en el teléfono. */
export function OrganizationIntegrationSettings() {
  const { t } = useTranslation("integrations");
  const format = useFormat();
  const list = { page: 1, pageSize: 10 };
  const expired = { ...list, status: "expired" as const };
  const total = useQuery({ queryKey: integrationListKey(list), queryFn: () => fetchIntegrationList(list), meta: { silent: true } });
  const expiredRows = useQuery({ queryKey: integrationListKey(expired), queryFn: () => fetchIntegrationList(expired), meta: { silent: true } });
  const count = total.data?.totalCount;
  const expiredCount = expiredRows.data?.totalCount;
  return <Section title={t("title")} headingIcon={<KeyRound className="size-4" />}>
    <SettingsGroup label={t("title")} className="mx-0 rounded-none shadow-none">
      <SettingsItem to={integrationListPath} label={t("title")}
        title={count === undefined || format.isLoading ? t("title") : t("mobileCount", countOf(format, count))}
        detail={expiredCount && !format.isLoading ? t("mobileExpiredCount", countOf(format, expiredCount)) : undefined} />
    </SettingsGroup>
  </Section>;
}

export function OrganizationIntegrationListPage() {
  const { t } = useTranslation(["integrations", "settings", "common"]);
  useBreadcrumbLeaf(t("title"));
  const { phone } = useAppChrome();
  const { data: account } = useCurrentUser();
  const organization = activeOrganization(account)?.name;
  const client = useQueryClient();
  const [action, setAction] = useState<CredentialAction | null>(null);
  const [secret, setSecret] = useState<{ credential: IntegrationCredentialCreated; trigger?: HTMLElement | null }>();
  const rowActions = useCredentialRowActions(setAction);
  const list = usePagedQuery({
    filterKeys, toQuery: toIntegrationListQuery, queryKey: integrationListKey, queryFn: fetchIntegrationList, meta: { silent: true, blocksView: true },
  });
  const { filters, pagination, query, result } = list;
  const origin = useListOrigin(result.isSuccess && !result.isPlaceholderData && !result.isFetching);
  function refresh() { void client.invalidateQueries({ queryKey: credentialsKey() }); }
  const create = <Button asChild variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] text-[var(--marca-tx)] max-md:px-3 max-md:text-xs">
    <Link to={newCredentialPath} state={origin("")} aria-label={t("create")}>{t("createShort")}</Link>
  </Button>;
  const content = <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
    <div className="px-4 pt-3">
      <Button asChild variant="outline" className="max-md:w-full"><Link to={integrationConnectPath} state={origin("")}>{t("connect.title")}</Link></Button>
    </div>
    <FilterBar className="rounded-none border-0 md:p-4" phoneTools="inline" label={t("search")} searchLabel={t("search")}
      searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch} filters={[]}
      clearLabel={t("common:actions.clear")} onClear={() => pagination.setSearch("")} />
    <IntegrationList list={list} origin={origin} actions={rowActions} filtered={Boolean(query.status || pagination.search)} onClear={filters.clear} />
  </Surface>;
  return <>
    <Page title={t("title")} summary={[organization, t("incoming")].filter(Boolean).join(" · ")} phoneBody="gray" phoneSubtitle={t("settings:title")}
      backTo={phone ? { to: integrationSettingsPath, label: t("settings:title") } : undefined}
      cover={{ leading: <KeyRound className="size-5" />, phoneAction: create }} actions={phone ? undefined : create}
      tabs={{ label: t("columns.status"), value: query.status ?? all, onValueChange: (value) => filters.setFilter("status", value === all ? undefined : value),
        items: [all, ...integrationStatuses].map((status) => ({ value: status, label: t(`tabs.${status}`), content })) }} />
    {action ? <IntegrationCredentialActions action={action} onClose={() => setAction(null)}
      onSecret={(credential) => { setSecret({ credential, trigger: action.trigger }); refresh(); }}
      onRevoked={() => { toastSuccess(t("revoke.removed", { name: action.row.name })); refresh(); }} /> : null}
    {secret ? <IntegrationSecretDialog credential={secret.credential} rotated returnFocusTo={secret.trigger} onClose={() => setSecret(undefined)} /> : null}
  </>;
}
