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
import { fetchFormRules, formRulesQueryKey } from "../api/workflow";
import { RulesSection } from "../components/rules/RulesSection";
import { cachedFormSummary } from "../lib/formTabs";
import { canReadFormRecords, formsPath } from "../registration";

export function FormRulesPage({ me }: ModuleContentProps) {
  const { id = "" } = useParams();
  const { t } = useTranslation("forms");
  const client = useQueryClient();
  const query = useQuery({ queryKey: formRulesQueryKey(id), queryFn: ({ signal }) => fetchFormRules(id, signal),
    enabled: Boolean(id), meta: { silent: true, blocksView: true } });
  useBreadcrumbLeaf(query.isSuccess ? query.data.name : undefined);
  const back = { to: formsPath, label: t("form.backToList") };
  const title = t("rules.title");
  if (!id || isNotFoundError(query.error)) return <NotFoundPage homePath={homeOf("business")} screen={title} back={back} />;
  if (query.isError) return <LoadErrorPage screen={title} back={back} onRetry={() => { void query.refetch(); }} />;
  if (!query.data) return <Page title={title} backTo={back}><FormSkeleton zones={1} /></Page>;
  const count = canReadFormRecords(me) ? cachedFormSummary(client, id).recordCount : undefined;
  return <RulesSection key={id} id={id} me={me} data={query.data} recordCount={count}
    reload={async () => { const next = await query.refetch(); return next.isSuccess ? next.data : undefined; }} />;
}
