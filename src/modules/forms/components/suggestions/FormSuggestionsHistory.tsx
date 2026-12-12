import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { DateText } from "@/shared/ui/format/DateText";
import { Pagination } from "@/shared/ui/Pagination";
import { Section, SectionFields } from "@/shared/ui/Section";
import { fetchSuggestionRevision, fetchSuggestionRevisions, formSuggestionRevisionKey, formSuggestionRevisionsKey } from "../../api/suggestions";

const filters = [] as const;

export function FormSuggestionsHistory({ id }: { id: string }) {
  const { t } = useTranslation(["forms", "errors", "common"]);
  const format = useFormat();
  const [revision, select] = useState<number>();
  const { result, paginationProps } = usePagedQuery({ filterKeys: filters, prefix: "history",
    toQuery: ({ page, pageSize }) => ({ page, pageSize }), queryKey: (query) => formSuggestionRevisionsKey(id, query),
    queryFn: (query) => fetchSuggestionRevisions(id, query), meta: { silent: true },
  });
  const read = useQuery({ queryKey: formSuggestionRevisionKey(id, revision ?? 0), enabled: revision !== undefined,
    queryFn: ({ signal }) => fetchSuggestionRevision(id, revision ?? 0, signal), meta: { silent: true } });
  if (result.isPending) return <FormSkeleton zones={1} />;
  if (result.isError) return <FormError message={apiErrorMessage(result.error, t)} />;
  return <div className="flex flex-col gap-3">
    {result.data.items.map((item) => <div className="grid grid-cols-1 gap-1 md:grid-cols-3 md:items-center" key={item.revision}>
      <Button type="button" variant="link" className="justify-self-start" aria-pressed={item.revision === revision} onClick={() => select(item.revision)}>
        {t("forms:rules.revision", { n: format.formatInteger(item.revision) })}
      </Button>
      <DateText value={item.savedAtUtc} kind="dateTime" /><span>{item.savedBy}</span>
    </div>)}
    {paginationProps ? <Pagination {...paginationProps} /> : null}
    {read.isError ? <FormError message={apiErrorMessage(read.error, t)} /> : null}
    {read.data?.suggestions.map((item) => {
      const saved = read.data;
      const destination = saved.selectedDestinations.find(({ id }) => id === item.destinationId);
      return <Section key={item.id} title={destination?.name ?? t("forms:suggestions.unnamed")}>
        <SectionFields className="grid gap-2">
          <p>{t(`forms:suggestions.modes.${item.mode}.label`)}</p>
          {item.conditions.map((condition, index) => <p key={index}>{saved.source.questions.find(({ fieldId }) => fieldId === condition.fieldId)?.label}
            {" · "}{t(`forms:rules.operators.${condition.operator}`)}</p>)}
          {item.mappings.map((mapping) => <p key={mapping.toFieldId}>
            {t("forms:suggestions.mappingSummary", { source: saved.source.questions.find(({ fieldId }) => fieldId === mapping.fromFieldId)?.label,
              target: destination?.selectedQuestions.find(({ id }) => id === mapping.toFieldId)?.label })}
          </p>)}
        </SectionFields>
      </Section>;
    })}
  </div>;
}
