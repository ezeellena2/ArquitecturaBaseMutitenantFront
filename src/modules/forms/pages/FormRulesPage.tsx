import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import type { ModuleContentProps } from "@/shared/modules/types";
import { fetchFormRules, formRulesQueryKey } from "../api/workflow";
import { FormTabStatus } from "../components/FormTabStatus";
import { RulesSection } from "../components/rules/RulesSection";
import { cachedFormSummary } from "../lib/formTabs";
import { canReadFormRecords } from "../registration";

/// Las reglas de un formulario: lee las guardadas y monta el editor, `RulesSection`.
export function FormRulesPage({ me }: ModuleContentProps) {
  const { id = "" } = useParams();
  const { t } = useTranslation("forms");
  const client = useQueryClient();
  const query = useQuery({ queryKey: formRulesQueryKey(id), queryFn: ({ signal }) => fetchFormRules(id, signal),
    enabled: Boolean(id), meta: { silent: true, blocksView: true } });
  useBreadcrumbLeaf(query.isSuccess ? query.data.name : undefined);
  if (!query.data || isNotFoundError(query.error)) return <FormTabStatus id={id} title={t("rules.title")} query={query} />;
  const count = canReadFormRecords(me) ? cachedFormSummary(client, id).recordCount : undefined;
  return <RulesSection key={id} id={id} me={me} data={query.data} recordCount={count}
    reload={async () => { const next = await query.refetch(); return next.isSuccess ? next.data : undefined; }} />;
}
