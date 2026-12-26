import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import type { ModuleContentProps } from "@/shared/modules/types";
import { fetchFormSuggestions, formSuggestionsQueryKey } from "../api/suggestions";
import { FormTabStatus } from "../components/FormTabStatus";
import { FormSuggestionsSection } from "../components/suggestions/FormSuggestionsSection";
import { cachedFormSummary } from "../lib/formTabs";
import { canReadFormRecords } from "../registration";

/// Qué formulario ofrece WhatsApp después de responder este: lee lo guardado y monta el editor, `FormSuggestionsSection`.
export function FormSuggestionsPage({ me }: ModuleContentProps) {
  const { id = "" } = useParams();
  const { t } = useTranslation("forms");
  const client = useQueryClient();
  const scope = me.activeTenantId;
  const query = useQuery({ queryKey: [...formSuggestionsQueryKey(id), scope], queryFn: ({ signal }) => fetchFormSuggestions(id, signal),
    enabled: Boolean(id), meta: { silent: true, blocksView: true } });
  useBreadcrumbLeaf(query.data?.source.name);
  if (!query.data || isNotFoundError(query.error)) return <FormTabStatus id={id} title={t("form.tabs.suggestions")} query={query} />;
  const count = canReadFormRecords(me) ? cachedFormSummary(client, id).recordCount : undefined;
  return <FormSuggestionsSection key={`${scope}:${id}`} id={id} me={me} data={query.data} recordCount={count}
    reload={async () => { const next = await query.refetch(); return next.isSuccess ? next.data : undefined; }} />;
}
