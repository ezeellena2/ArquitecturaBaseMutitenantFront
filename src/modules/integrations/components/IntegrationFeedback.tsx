import { MessageSquareText } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { SettingsItem } from "@/shared/ui/app/SettingsGroup";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { Pagination } from "@/shared/ui/Pagination";
import { Section } from "@/shared/ui/Section";
import { fetchIntegrationFeedback, integrationFeedbackKey, type IntegrationFeedbackRow } from "../api/credentials";

const filterKeys = [] as const;

export function IntegrationFeedback({ id }: { id: string }) {
  const { t } = useTranslation("integrations");
  const [open, setOpen] = useState<IntegrationFeedbackRow>();
  const { result, paginationProps } = usePagedQuery({
    prefix: "feedback", filterKeys, toQuery: ({ page, pageSize }) => ({ page, pageSize }),
    queryKey: (query) => integrationFeedbackKey(id, query), queryFn: (query) => fetchIntegrationFeedback(id, query), meta: { silent: true },
  });
  const kind = (row: IntegrationFeedbackRow) => t(`feedback.kinds.${row.kind}`);
  const columns: Column<IntegrationFeedbackRow>[] = [{ id: "kind", type: "text", mobile: "primary", header: t("feedback.kind"), value: kind }];
  return <Section title={t("feedback.title")} headingIcon={<MessageSquareText className="size-4" />} help={t("feedback.help")}>
    <DataTable preferList columns={columns} rows={result.data?.items ?? []} isLoading={result.isPending} rowKey={(row) => row.id}
      error={result.isError ? apiErrorMessage(result.error, t) : undefined} failure={result.error} onRetry={() => { void result.refetch(); }}
      emptyTitle={t("feedback.empty")} mobileRow={(row) => <SettingsItem title={kind(row)} onClick={() => setOpen(row)}
        detail={<>{row.tool}{row.tool ? " · " : null}<DateText value={row.createdAtUtc} kind="dateTime" /></>} />} />
    {paginationProps && paginationProps.totalPages > 1 ? <Pagination {...paginationProps} label={t("feedback.pagination")} /> : null}
    {open ? <FeedbackDialog row={open} title={kind(open)} onClose={() => setOpen(undefined)} /> : null}
  </Section>;
}

/** El comentario llega de un sistema externo: se muestra como texto, nunca como contenido de la página. */
function FeedbackDialog({ row, title, onClose }: { row: IntegrationFeedbackRow; title: string; onClose: () => void }) {
  const { t } = useTranslation(["integrations", "common"]);
  const restore = useRestoreFocusOnClose(true);
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent size="sm" aria-describedby={undefined} onCloseAutoFocus={restore}>
      <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
      <DialogBody>
        <p className="whitespace-pre-wrap wrap-anywhere">{row.detail}</p>
        <DetailGrid layout="summary" items={[
          { key: "tool", label: t("feedback.tool"), value: row.tool ? <code>{row.tool}</code> : <EmptyValue /> },
          { key: "date", label: t("feedback.date"), value: <DateText value={row.createdAtUtc} kind="dateTime" /> },
        ]} />
        <Banner>{t("feedback.notice")}</Banner>
      </DialogBody>
      <DialogFooter><DialogClose asChild><Button type="button" className="min-h-11 max-md:w-full">{t("common:actions.close")}</Button></DialogClose></DialogFooter>
    </DialogContent>
  </Dialog>;
}
