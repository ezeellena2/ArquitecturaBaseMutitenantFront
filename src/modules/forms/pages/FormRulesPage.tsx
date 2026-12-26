import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import type { ModuleContentProps } from "@/shared/modules/types";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { homeOf } from "@/tenancy/access";
import { fetchFormRules, formRulesQueryKey } from "../api/workflow";
import { FormBandLoading } from "../components/FormBandLoading";
import { RulesSection } from "../components/rules/RulesSection";
import { cachedFormSummary } from "../lib/formTabs";
import { canReadFormRecords, formsPath } from "../registration";

/// Las reglas de un formulario: lee las guardadas y decide entre cargando, error o editor. Lo que se escribe vive en `RulesSection`.
export function FormRulesPage({ me }: ModuleContentProps) {
  const { id = "" } = useParams();
  const { t } = useTranslation("forms");
  const client = useQueryClient();
  const query = useQuery({ queryKey: formRulesQueryKey(id), queryFn: ({ signal }) => fetchFormRules(id, signal),
    enabled: Boolean(id), meta: { silent: true, blocksView: true } });
  useBreadcrumbLeaf(query.isSuccess ? query.data.name : undefined);
  const back = { to: formsPath, label: t("form.backToList") };
  const title = t("rules.title");
  if (!id || isNotFoundError(query.error)) return <NotFoundPage homePath={homeOf("business")} back={back} />;
  // Si falla una relectura, las reglas que se estaban editando siguen a la vista.
  if (query.isError && !query.data) return <LoadErrorPage screen={title} back={back} onRetry={() => { void query.refetch(); }} />;
  if (!query.data) return <FormBandLoading id={id} title={title} />;
  const count = canReadFormRecords(me) ? cachedFormSummary(client, id).recordCount : undefined;
  return <RulesSection key={id} id={id} me={me} data={query.data} recordCount={count}
    reload={async () => { const next = await query.refetch(); return next.isSuccess ? next.data : undefined; }} />;
}
