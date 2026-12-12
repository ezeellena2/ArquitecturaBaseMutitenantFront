import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import type { ModuleContentProps } from "@/shared/modules/types";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { homeOf } from "@/tenancy/access";
import { fetchFormSuggestions, formSuggestionsQueryKey } from "../api/suggestions";
import { FormSuggestionsSection } from "../components/suggestions/FormSuggestionsSection";
import { cachedFormSummary } from "../lib/formTabs";
import { canReadFormRecords, formsPath } from "../registration";

export function FormSuggestionsPage({ me }: ModuleContentProps) {
  const { id = "" } = useParams();
  const { t } = useTranslation("forms");
  const client = useQueryClient();
  const scope = me.activeTenantId;
  const query = useQuery({ queryKey: [...formSuggestionsQueryKey(id), scope], queryFn: ({ signal }) => fetchFormSuggestions(id, signal),
    enabled: Boolean(id), meta: { silent: true, blocksView: true } });
  useBreadcrumbLeaf(query.data?.source.name);
  const back = { to: formsPath, label: t("form.backToList") };
  const title = t("form.tabs.suggestions");
  if (!id || isNotFoundError(query.error)) return <NotFoundPage homePath={homeOf("business")} screen={title} back={back} />;
  if (query.isError && !query.data) return <LoadErrorPage screen={title} back={back} onRetry={() => { void query.refetch(); }} />;
  if (!query.data) return <Page title={title} backTo={back}><FormSkeleton zones={1} /></Page>;
  const count = canReadFormRecords(me) ? cachedFormSummary(client, id).recordCount : undefined;
  return <FormSuggestionsSection key={`${scope}:${id}`} id={id} me={me} data={query.data} recordCount={count}
    reload={async () => { const next = await query.refetch(); return next.isSuccess ? next.data : undefined; }} />;
}
