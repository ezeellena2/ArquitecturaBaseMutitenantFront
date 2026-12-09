import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { IntegrationStackedRow } from "./IntegrationStackedRow";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DateText } from "@/shared/ui/format/DateText";
import { Pagination } from "@/shared/ui/Pagination";
import { Section } from "@/shared/ui/Section";
import { fetchIntegrationFeedback, integrationFeedbackKey, type IntegrationFeedbackRow } from "../api/credentials";

const filterKeys = [] as const;

export function IntegrationFeedback({ id }: { id: string }) {
  const { t } = useTranslation("integrations");
  const { result, paginationProps } = usePagedQuery({
    prefix: "feedback", filterKeys, toQuery: ({ page, pageSize }) => ({ page, pageSize }),
    queryKey: (query) => integrationFeedbackKey(id, query), queryFn: (query) => fetchIntegrationFeedback(id, query), meta: { silent: true },
  });
  const kind = (row: IntegrationFeedbackRow) => t(`feedback.kinds.${row.kind}`);
  const columns: Column<IntegrationFeedbackRow>[] = [
    { id: "kind", type: "text", mobile: "primary", header: t("feedback.kind"), value: kind },
    { id: "tool", type: "text", header: t("feedback.tool"), value: (row) => row.tool },
    { id: "detail", type: "text", header: t("feedback.detail"), value: (row) => row.detail },
    { id: "createdAtUtc", type: "dateTime", header: t("feedback.date"), value: (row) => row.createdAtUtc },
  ];
  return <Section title={t("feedback.title")} phone="loose" help={t("feedback.help")}>
    <DataTable columns={columns} rows={result.data?.items ?? []} isLoading={result.isPending} rowKey={(row) => row.id}
      error={result.isError ? apiErrorMessage(result.error, t) : undefined} failure={result.error} onRetry={() => { void result.refetch(); }}
      emptyTitle={t("feedback.empty")} mobileRow={(row) => <IntegrationStackedRow title={kind(row)} fields={[
        { label: t("feedback.tool"), value: row.tool ? <code>{row.tool}</code> : <EmptyValue />, compact: true },
        { label: t("feedback.date"), value: <DateText value={row.createdAtUtc} kind="dateTime" />, compact: true },
        { label: t("feedback.detail"), value: row.detail },
      ]} />} />
    {paginationProps && paginationProps.totalPages > 1 ? <Pagination {...paginationProps} label={t("feedback.pagination")} /> : null}
  </Section>;
}
