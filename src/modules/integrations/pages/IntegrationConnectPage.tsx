import { useQuery } from "@tanstack/react-query";
import { Plug, RefreshCw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useListReturn } from "@/shared/hooks/useListReturn";
import { Button } from "@/shared/ui/button";
import { DateText } from "@/shared/ui/format/DateText";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Page } from "@/shared/ui/Page";
import { PageLoading } from "@/shared/ui/PageLoading";
import { Section } from "@/shared/ui/Section";
import { credentialKey, credentialsKey, fetchIntegrationCredential, fetchIntegrationList, fetchIntegrationTools, integrationListKey } from "../api/credentials";
import { ConnectionRecipe } from "../components/ConnectionRecipe";
import { IntegrationTools } from "../components/IntegrationTools";
import { integrationStackClass } from "../lib/layout";
import { integrationDetailPath, integrationListPath, newCredentialPath } from "../paths";

const firstPage = { page: 1, pageSize: 10 };
const meta = { silent: true, blocksView: true };

/** Consulta administrativa del servidor entrante. Solo se elige una credencial, nunca se solicita su secreto. */
export function IntegrationConnectPage() {
  const { t } = useTranslation("integrations");
  const [params] = useSearchParams();
  const origin = params.get("credentialId") || undefined;
  const [id, select] = useState(origin);
  const listBack = useListReturn(integrationListPath);
  const back = origin ? { to: integrationDetailPath(origin), label: t("columns.credential") } : { ...listBack, label: t("title") };
  useBreadcrumbLeaf(t("connect.title"));
  const list = useQuery({ queryKey: integrationListKey(firstPage), queryFn: ({ signal }) => fetchIntegrationList(firstPage, undefined, signal),
    enabled: !id, meta });
  const credential = useQuery({ queryKey: credentialKey(id ?? ""), queryFn: ({ signal }) => fetchIntegrationCredential(id ?? "", signal),
    enabled: Boolean(id), meta });
  const tools = useQuery({ queryKey: [...credentialsKey(), "tools", id ?? null],
    queryFn: ({ signal }) => fetchIntegrationTools(id, signal), meta, gcTime: 0 });
  const source = id ? credential : list;
  if (source.isPending || tools.isPending) return <PageLoading />;
  if (source.isError || tools.isError || !tools.data) return <LoadErrorPage back={back} screen={t("connect.title")}
    onRetry={() => { void source.refetch(); void tools.refetch(); }} />;
  const empty = !id && list.data?.totalCount === 0;
  return <Page title={t("connect.title")} phoneBody="gray" phoneSubtitle={t("title")} backTo={back}
    cover={{ leading: <Plug className="size-5" /> }} summary={t("connect.subtitle")}>
    <div className={integrationStackClass}>
      {id && credential.data && <Section title={t("connect.live")}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <strong>{credential.data.name}</strong>
            <p className="text-[var(--t2)]">{t("connect.last")} {tools.data.lastUsedAtUtc
              ? <DateText kind="dateTime" value={tools.data.lastUsedAtUtc} /> : t("neverUsed")}</p>
          </div>
          <Button className="max-md:w-full" type="button" variant="outline" pending={tools.isFetching} pendingLabel={t("connect.refreshing")}
            onClick={() => { void tools.refetch(); }}><RefreshCw />{t("connect.refresh")}</Button>
        </div>
      </Section>}
      <ConnectionRecipe address={tools.data.address === "/mcp" ? new URL("/mcp", location.origin).href : tools.data.address} empty={empty} />
      {empty ? <FirstCredential /> : <IntegrationTools tools={tools.data.tools} credential={id ? credential.data : undefined} onChange={select} />}
    </div>
  </Page>;
}

function FirstCredential() {
  const { t } = useTranslation("integrations");
  return <>
    <Section title={t("connect.empty")}>
      <div className="space-y-3 p-4">
        <p>{t("connect.emptyHelp")}</p>
        <Button asChild className="max-md:w-full"><Link to={newCredentialPath}>{t("connect.create")}</Link></Button>
      </div>
    </Section>
    <Section title={t("connect.steps")}>
      <ol className="grid list-decimal gap-4 px-8 py-4 md:grid-cols-3 md:gap-8">
        {(["first", "second", "third"] as const).map((step) => <li key={step}>
          <strong>{t(`connect.${step}`)}</strong><p className="text-[var(--t2)]">{t(`connect.${step}Help`)}</p>
        </li>)}
      </ol>
    </Section>
  </>;
}
