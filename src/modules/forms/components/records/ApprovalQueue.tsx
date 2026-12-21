import type { UseQueryResult } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import { useEffect, useEffectEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation } from "react-router";
import { apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { ListCard, type ListCardField } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { Page, type PageTabs } from "@/shared/ui/Page";
import { Pagination, type PaginationProps } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { SidePanel } from "@/shared/ui/SidePanel";
import { Surface } from "@/shared/ui/Surface";
import type { FormApprovalItem, FormRecordColumnsResponse, PagedFormApprovalItems } from "../../api/types";
import { approvalPosition, useFormApprovalReading } from "../../hooks/useFormApprovalReading";
import { useRecordArrowKeys } from "../../hooks/useRecordReading";
import { formRecordHeader } from "../../lib/formTabs";
import { approvalFullHref, recordLinkState } from "../../lib/recordFilters";
import { formatCustomerCell, formatRespondentName } from "../../lib/values";
import { formsPath } from "../../registration";
import { QuickView } from "./QuickView";
import { RecordLoadingBars } from "./RecordForm";
import { RecordNavButtons, RecordNavError } from "./RecordNavigation";
import { Workflow } from "./Workflow";

interface ApprovalQueueProps {
  formId: string;
  formName: string | undefined;
  recordCount: number | null | undefined;
  recordColumns: FormRecordColumnsResponse | undefined;
  canRead: boolean;
  scopeKey: string;
  taskId: string | null;
  openFirst: boolean;
  query: UseQueryResult<PagedFormApprovalItems>;
  pagination: PaginationProps | undefined;
  onSelect: (taskId: string | null) => void;
  views: ReactNode;
  tabs: (content: ReactNode) => PageTabs | undefined;
}

export function ApprovalQueue({ formId, formName, recordCount, recordColumns, canRead, scopeKey, taskId, openFirst, query, pagination, onSelect, views, tabs }: ApprovalQueueProps) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const reading = useFormApprovalReading(formId, taskId);
  const selectFirst = useEffectEvent(() => onSelect(query.data?.items[0]?.taskId ?? null));
  useEffect(() => {
    if (openFirst && !taskId && query.isSuccess && !query.isPlaceholderData) selectFirst();
  }, [openFirst, taskId, query.isSuccess, query.isPlaceholderData]);

  const who = (row: FormApprovalItem) => row.respondent ? formatRespondentName(row.respondent, t) : <EmptyValue />;
  const customer = (row: FormApprovalItem) => row.respondent ? formatCustomerCell(row.respondent.kind) : <EmptyValue />;
  const review = (row: FormApprovalItem) => (
    <span data-approval-link={row.taskId}>
      <RowActions label={t("forms:form.moreActions", { name: row.displayNumber })} title={row.displayNumber}
        actions={[{ label: t("forms:approval.review"), accessibleName: t("forms:approval.review"), icon: Eye,
          onSelect: () => onSelect(row.taskId) }]} />
    </span>
  );
  const number = (row: FormApprovalItem) => (
    <button type="button" className="font-mono font-semibold text-[var(--marca-tx)] hover:underline"
      onClick={() => onSelect(row.taskId)}>{row.displayNumber}</button>
  );
  const peopleColumns: Column<FormApprovalItem>[] = canRead ? [
    { id: "respondent", header: t("forms:records.columns.respondent"), type: "custom", cell: who },
    { id: "customer", header: t("forms:records.columns.respondentKind"), type: "custom", cell: customer },
  ] : [];
  const columns: Column<FormApprovalItem>[] = [
    { id: "number", header: t("forms:records.columns.number"), type: "custom", mobile: "primary", cell: number },
    ...peopleColumns,
    { id: "received", header: t("forms:records.columns.submittedAtUtc"), type: "dateTime", value: (row) => row.submittedAtUtc },
    { id: "role", header: t("forms:approval.role"), type: "text", value: (row) => row.roleName },
    { id: "actions", header: t("forms:forms.columns.actions"), type: "actions", cell: review },
  ];
  const mobileRow = (row: FormApprovalItem) => {
    const people: ListCardField[] = canRead ? [
      { label: t("forms:records.columns.respondent"), value: who(row) },
      { label: t("forms:records.columns.respondentKind"), value: customer(row) },
    ] : [];
    return <ListCard title={row.displayNumber} onClick={() => onSelect(row.taskId)} fields={[
      { label: t("forms:records.columns.submittedAtUtc"), value: <DateText value={row.submittedAtUtc} kind="dateTime" /> },
      ...people,
      { label: t("forms:approval.role"), value: row.roleName },
    ]} />;
  };

  const content = <div className="flex flex-col gap-3">
    {views}
    <Surface phoneFlush>
      <DataTable columns={columns} rows={query.data?.items ?? []} rowKey={(row) => row.taskId} mobileRow={mobileRow}
        isLoading={query.isPending} isFetching={query.isFetching}
        error={query.error ? t("forms:records.loadError") : undefined}
        errorDescription={query.error ? apiErrorMessage(query.error, t) : undefined} failure={query.error}
        onRetry={() => void query.refetch()} emptyTitle={t("forms:approval.noPending")} />
      {pagination && pagination.totalCount > 0 ? <Pagination {...pagination} /> : null}
    </Surface>
  </div>;
  const task = reading.detail.error ? undefined : reading.detail.data;
  const pageTabs = tabs(content);
  const subtitle = canRead
    ? recordCount == null ? undefined : t("forms:records.phoneSummaryTotal", countOf(format, recordCount))
    : query.data ? t("forms:approval.queueSubtitle", { n: format.formatInteger(query.data.totalCount) }) : undefined;
  return <>
    <Page title={task?.formName ?? formName ?? t("forms:approval.pending")} phoneBody="flush" tabs={pageTabs}
      {...formRecordHeader(t, format, recordColumns, subtitle)}
      backTo={{ to: formsPath, label: t("forms:form.backToList") }}>
      {pageTabs ? null : content}
    </Page>
    {taskId ? <ApprovalReview formId={formId} taskId={taskId} canRead={canRead} scopeKey={scopeKey}
      reading={reading} onSelect={onSelect} /> : null}
  </>;
}

function ApprovalReview({ formId, taskId, canRead, scopeKey, reading, onSelect }: {
  formId: string;
  taskId: string;
  canRead: boolean;
  scopeKey: string;
  reading: ReturnType<typeof useFormApprovalReading>;
  onSelect: (taskId: string | null) => void;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const location = useLocation();
  const { detail, position, previousItem, nextItem } = reading;
  const task = detail.error ? undefined : detail.data;
  const previousId = previousItem?.taskId ?? null;
  const nextId = nextItem?.taskId ?? null;
  const positionText = approvalPosition(position, format, t);
  const close = () => onSelect(null);
  const showRecord = canRead && task !== undefined && !phone;
  useRecordArrowKeys(!showRecord && !phone, previousId, nextId, onSelect);
  if (phone && canRead && task) {
    return <Navigate replace to={approvalFullHref(formId, task.recordId, taskId)} state={recordLinkState(task.displayNumber)} />;
  }
  if (showRecord) {
    return <QuickView scopeKey={scopeKey} formId={formId} recordId={task.recordId} knownNumber={task.displayNumber}
      currentSearch={location.search} apiSort={{}} apiFilters={undefined} onSelectRecord={onSelect} onClose={close} approval={{
        taskId, task, previousId, nextId, positionText, error: reading.error, retry: reading.retry,
      }} />;
  }
  return <SidePanel open onClose={close} label={task ? t("forms:recordDetail.dialogLabel", { number: task.displayNumber }) : t("forms:approval.review")}
    title={task?.displayNumber} headerActions={<>
      {reading.error && task ? <RecordNavError error={reading.error} onRetry={reading.retry} /> : null}
      <RecordNavButtons previousId={previousId} nextId={nextId} onSelect={onSelect} keyboardHint={!phone} touch={phone} />
    </>} closeTooltip={t("forms:recordDetail.closeTooltip")} footer={task ? positionText : undefined}
    returnFocusTo={() => document.querySelector<HTMLElement>(`[data-approval-link="${CSS.escape(taskId)}"] button`)}>
    {task ? <div className="space-y-3 py-3">
      <p className="text-sm font-medium">{task.roleName}</p>
      <DateText value={task.submittedAtUtc} kind="dateTime" />
      <Workflow key={task.taskId} formId={formId} task={task} canRead={false} onDecided={close} />
    </div> : isNotFoundError(detail.error) ? <EmptyState framed={false} title={t("forms:recordDetail.notFound")}
      action={<Button type="button" variant="outline" onClick={close}>{t("forms:recordDetail.backToGrid")}</Button>} />
      : detail.error ? <EmptyState framed={false} title={t("forms:recordDetail.loadError")} description={apiErrorMessage(detail.error, t)}
        action={<Button type="button" variant="outline" onClick={() => void detail.refetch()}>{t("common:actions.retry")}</Button>} />
      : <RecordLoadingBars className="py-1" />}
  </SidePanel>;
}
