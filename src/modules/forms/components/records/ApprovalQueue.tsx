import type { UseQueryResult } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation } from "react-router";
import { apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePanelArrowKeys } from "@/shared/hooks/usePanelArrowKeys";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { ListRow } from "@/shared/ui/app/ListRow";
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
import type { FormApprovalDetail, FormApprovalItem, FormRecordColumnsResponse, PagedFormApprovalItems } from "../../api/types";
import { approvalPosition, useFormApprovalReading } from "../../hooks/useFormApprovalReading";
import { formRecordHeader } from "../../lib/formTabs";
import { approvalFullHref, recordLinkState } from "../../lib/recordFilters";
import { formatCustomerCell, formatRespondentName } from "../../lib/values";
import { formsPath } from "../../registration";
import { QuickView } from "./QuickView";
import { RecordLoadingBars } from "./RecordForm";
import { RecordNavButtons, RecordNavError } from "./RecordNavigation";
import { Datum } from "./RecordPhoneRow";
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

/** La cola de respuestas por aprobar de un formulario, con la respuesta al costado y las flechas para pasar a la siguiente. */
export function ApprovalQueue({ formId, formName, recordCount, recordColumns, canRead, scopeKey, taskId, openFirst, query, pagination, onSelect, views, tabs }: ApprovalQueueProps) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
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
    <button type="button" className="font-semibold tabular-nums text-[var(--marca-tx)] hover:underline"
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
  // G075: el número y, abajo, quién y cuándo, cada uno con el nombre de su columna. El rol y si es cliente se ven al abrirla.
  const mobileRow = (row: FormApprovalItem) => <ListRow onClick={() => onSelect(row.taskId)}
    title={<span data-approval-row={row.taskId} className="font-semibold tabular-nums">{row.displayNumber}</span>}
    lines={[<span key="data" className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      {canRead && row.respondent ? <Datum label={t("forms:records.columns.respondent")}>{formatRespondentName(row.respondent, t)}</Datum> : null}
      <Datum label={t("forms:records.columns.submittedAtUtc")}><DateText value={row.submittedAtUtc} kind="dateTime" /></Datum>
    </span>]} />;

  const content = <div className="flex flex-col gap-3">
    {views ? <div className="px-3 pt-3 md:w-105 md:max-w-full md:p-0">{views}</div> : null}
    <Surface className="max-md:mx-3 max-md:overflow-hidden max-md:rounded-2xl first:max-md:mt-3 max-md:[&_li:last-child]:after:hidden">
      <DataTable preferList={narrow} columns={columns} rows={query.data?.items ?? []} rowKey={(row) => row.taskId} mobileRow={mobileRow}
        isLoading={query.isPending} isFetching={query.isFetching}
        error={query.error ? t("forms:records.loadError") : undefined}
        errorDescription={query.error ? apiErrorMessage(query.error, t) : undefined} failure={query.error}
        onRetry={() => void query.refetch()} emptyTitle={t("forms:approval.noPending")} />
      {pagination && pagination.totalCount > 0 ? <Pagination {...pagination} /> : null}
    </Surface>
  </div>;
  const { task } = reading;
  useBreadcrumbLeaf(task?.formName ?? formName);
  const pageTabs = tabs(content);
  const count = canRead
    ? recordCount == null ? undefined : t("forms:records.phoneSummaryTotal", countOf(format, recordCount))
    : query.data ? t("forms:approval.queueSubtitle", { n: format.formatInteger(query.data.totalCount) }) : undefined;
  const { cover, summary } = formRecordHeader(t, format, recordColumns, count);
  return <>
    <Page title={task?.formName ?? formName ?? t("forms:approval.pending")} phoneBody="gray" tabs={pageTabs}
      // Sin nada que decir, la banda guarda su lugar solo mientras carga: si la cola falló, no se dibuja.
      cover={cover} summary={summary ?? (query.isError ? null : undefined)}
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
  // La tarea que se está corrigiendo o decidiendo no se retira por una relectura: se llevaría lo escrito. Al elegir otra,
  // manda la elegida.
  const [held, setHeld] = useState<FormApprovalDetail | null>(null);
  const gone = isNotFoundError(detail.error);
  const task = held?.taskId.toLowerCase() === taskId.toLowerCase() ? held : reading.task;
  const previousId = previousItem?.taskId ?? null;
  const nextId = nextItem?.taskId ?? null;
  const positionText = approvalPosition(position, format, t);
  const close = () => onSelect(null);
  const showRecord = canRead && task !== undefined && !phone;
  usePanelArrowKeys(!showRecord && !phone, previousId ? () => onSelect(previousId) : null, nextId ? () => onSelect(nextId) : null);
  if (phone && canRead && task) {
    return <Navigate replace to={approvalFullHref(formId, task.recordId, taskId, location.search)} state={recordLinkState(task.displayNumber)} />;
  }
  if (showRecord) {
    return <QuickView scopeKey={scopeKey} formId={formId} recordId={task.recordId} knownNumber={task.displayNumber}
      currentSearch={location.search} apiSort={{}} apiFilters={undefined} onSelectRecord={onSelect} onClose={close} approval={{
        taskId, task, previousId, nextId, positionText, error: reading.error, retry: reading.retry, onHold: setHeld,
      }} />;
  }
  return <SidePanel open onClose={close} label={task ? t("forms:recordDetail.dialogLabel", { number: task.displayNumber }) : t("forms:approval.review")}
    title={task?.displayNumber}
    headerActions={<RecordNavButtons previousId={previousId} nextId={nextId} onSelect={onSelect} keyboardHint={!phone} touch={phone} />}
    subheader={reading.error && task ? <RecordNavError error={reading.error} onRetry={reading.retry} /> : undefined}
    closeTooltip={t("forms:recordDetail.closeTooltip")} footer={task ? positionText : undefined}
    returnFocusTo={() => document.querySelector<HTMLElement>(`[data-approval-link="${CSS.escape(taskId)}"] button`)
      ?? document.querySelector(`[data-approval-row="${CSS.escape(taskId)}"]`)?.closest("button") ?? null}>
    {task ? <div className="space-y-3 py-3">
      <p className="text-sm font-medium">{task.roleName}</p>
      <DateText value={task.submittedAtUtc} kind="dateTime" />
      <Workflow key={task.taskId} formId={formId} task={task} canRead={false} onDeciding={setHeld} onDecided={close} />
    </div> : gone ? <EmptyState framed={false} title={t(detail.data ? "forms:workflow.alreadyDecided" : "forms:approval.notPending")}
      action={<Button type="button" variant="outline" onClick={close}>{t("forms:recordDetail.backToGrid")}</Button>} />
      : detail.error ? <EmptyState framed={false} title={t("forms:recordDetail.loadError")} description={apiErrorMessage(detail.error, t)}
        action={<Button type="button" variant="outline" onClick={() => void detail.refetch()}>{t("common:actions.retry")}</Button>} />
      : <RecordLoadingBars className="py-1" />}
  </SidePanel>;
}
