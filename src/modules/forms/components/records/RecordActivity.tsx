import { useId, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { FormError } from "@/shared/ui/FormError";
import { LoadMore } from "@/shared/ui/LoadMore";
import { RowActions } from "@/shared/ui/RowActions";
import { StatusDot } from "@/shared/ui/StatusDot";
import { useFormat } from "@/shared/format/useFormat";
import type { FormRecordWorkflow } from "../../api/types";
import { SourceDocumentLink } from "../../documents/components/SourceDocumentLink";
import type { RecordDeliveryHistory } from "../../hooks/useRecordWorkflow";
import { recordActivityEvents, type RecordActivityDetail } from "../../lib/recordForm";
import { useWorkflowActivity, type ActivityMoment, type ActivityRow } from "./WorkflowActivity";

interface ActivityProps {
  readonly detail: RecordActivityDetail;
  readonly formId?: string;
  readonly workflow?: FormRecordWorkflow;
  readonly deliveryHistory?: RecordDeliveryHistory;
}

const moments: readonly ActivityMoment[] = ["Received", "Corrected", "Approval", "Approved", "Rejected", "Voided"];

/**
 * La actividad de una respuesta (267) en la vista rápida (tablero FRM-Respuesta, «Actividad») y en el teléfono
 * (M-FRM-Respuesta): la banda del momento, «Al recibirla», y un recuadro por renglón, con «Qué pasó» arriba y los demás
 * datos con su nombre (`DetailGrid`, 291): la mandó, si salió de un envío, y la respondió, las dos por su canal y «Hecho».
 * El pedido de ubicación incluye el texto del mensaje.
 */
function Activity({ detail, formId, workflow, deliveryHistory, table = false }: ActivityProps & { readonly table?: boolean }) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const activity = useWorkflowActivity(formId, detail, workflow, deliveryHistory?.items);
  const retry = useRetryAfterOf(deliveryHistory?.error);
  const hasDocumentPass = workflow?.activity.some((event) => event.kind === "DocumentPass") ?? false;
  const events: ActivityRow[] = [
    ...recordActivityEvents(detail, t).filter((event) => !hasDocumentPass || (event.key !== "passedFromDocument" && event.key !== "answered"))
      .map((event): ActivityRow => ({ ...event, moment: "Received",
      detail: event.key === "automaticallyLoaded" && detail.sourceDocument
        ? <><SourceDocumentLink {...detail.sourceDocument} /><br />{t("forms:recordDetail.activity.automaticallyLoadedDetail")}</>
        : event.key === "passedFromDocument" && detail.sourceDocument ? <SourceDocumentLink {...detail.sourceDocument} /> : event.detail,
      status: <StatusDot tone="success" label={t("forms:recordDetail.activity.statusDone")} /> })), ...activity.rows,
  ];
  const groups = moments.map((moment) => ({ key: moment, title: t(`forms:workflow.moment.${moment}`), rows: events.filter((event) => event.moment === moment) }))
    .filter(({ rows }) => rows.length > 0);

  return <>
    {workflow?.ruleRevision != null ? <p className="px-3 py-2 text-sm text-[var(--t2)]">{t("forms:workflow.revision", { n: format.formatInteger(workflow.ruleRevision) })}</p> : null}
    {table ? <RecordActivityTable groups={groups} /> : <div className="flex flex-col gap-2">
      {groups.map(({ key, title, rows }) => <section key={key} aria-label={title} className="flex flex-col gap-2">
        <span className="mt-0.5 text-[0.78125rem] font-semibold text-[var(--t2)]">{title}</span>
        {rows.map((event) => <div key={event.key} className="overflow-hidden rounded-[0.625rem] border border-[var(--borde)] bg-[var(--superficie)]">
          <div className="flex items-center justify-between gap-2 px-3 pt-2.5 pb-2 text-[0.875rem] font-semibold text-[var(--t1)]">
            <span className="wrap-break-word">{event.what}</span><ActivityActions event={event} />
          </div>
          <DetailGrid flush className="border-t border-[var(--borde)]" items={[
            { key: "date", label: t("forms:recordDetail.activity.columns.date"), value: <DateText value={event.atUtc} kind="date" />, valueClassName: "tabular-nums" },
            { key: "time", label: t("forms:recordDetail.activity.columns.time"), value: <DateText value={event.atUtc} kind="time" />, valueClassName: "tabular-nums" },
            { key: "who", label: t("forms:recordDetail.activity.columns.who"), value: event.who ?? <EmptyValue /> },
            { key: "channel", label: t("forms:recordDetail.activity.columns.channel"), value: event.channel ?? <EmptyValue /> },
            { key: "detail", label: t("forms:recordDetail.activity.columns.detail"), value: event.detail ?? <EmptyValue /> },
            { key: "status", label: t("forms:recordDetail.activity.columns.status"), value: event.status },
          ]} />
        </div>)}
      </section>)}
    </div>}
    {deliveryHistory && (deliveryHistory.error ? <div className="flex flex-wrap items-center justify-center gap-3 border-t border-[var(--borde)] px-4 py-2">
      <FormError message={apiErrorMessage(deliveryHistory.error, t)} />
      <Button type="button" variant="outline" disabled={retry.isRunning || deliveryHistory.isLoading} onClick={deliveryHistory.loadMore}>
        {retry.label ?? t("common:actions.retry")}
      </Button>
    </div> : <LoadMore hasMore={deliveryHistory.hasMore} isLoading={deliveryHistory.isLoading} onLoadMore={deliveryHistory.loadMore} />)}
    {activity.dialogs}
  </>;
}

function ActivityActions({ event }: { readonly event: ActivityRow }) {
  const { t } = useTranslation("forms");
  const name = typeof event.who === "string" ? event.who : event.what;
  return event.actions?.length ? <RowActions label={t("forms:form.moreActions", { name })}
    title={name} actions={event.actions} pending={event.pending} /> : null;
}

export function RecordActivity(props: ActivityProps) {
  return <Activity {...props} />;
}

/**
 * La actividad renglón por renglón en la compu (267, tablero FRM-Respuesta-Completa, .e15-act): una tabla de ocho
 * columnas, con la línea fina entre ellas (137) y «—» donde no aplica, y la banda del momento como renglón que separa. No
 * ordena: el orden lo dan los momentos. Las acciones irán en el ⋮ del renglón (261); al recibirla no hay.
 */
function RecordActivityTable({ groups }: { readonly groups: readonly { key: string; title: string; rows: readonly ActivityRow[] }[] }) {
  const { t } = useTranslation("forms");
  const columns = useMemo<Column<ActivityRow>[]>(() => [
    { id: "date", header: t("forms:recordDetail.activity.columns.date"), type: "date", minWidth: "8rem", className: "tabular-nums", value: (event) => event.atUtc },
    { id: "time", header: t("forms:recordDetail.activity.columns.time"), type: "time", minWidth: "5rem", className: "tabular-nums", value: (event) => event.atUtc },
    { id: "what", header: t("forms:recordDetail.activity.columns.what"), type: "custom", mobile: "primary", minWidth: "9rem", className: "font-medium", cell: (event) => event.what },
    { id: "who", header: t("forms:recordDetail.activity.columns.who"), type: "custom", minWidth: "10rem", cell: (event) => event.who ?? <EmptyValue /> },
    { id: "channel", header: t("forms:recordDetail.activity.columns.channel"), type: "text", minWidth: "7rem", value: (event) => event.channel },
    { id: "detail", header: t("forms:recordDetail.activity.columns.detail"), type: "custom", minWidth: "11rem", cell: (event) => event.detail ?? <EmptyValue /> },
    { id: "status", header: t("forms:recordDetail.activity.columns.status"), type: "custom", minWidth: "7.5rem", cell: (event) => event.status },
    { id: "actions", header: t("forms:recordDetail.activity.columns.actions"), type: "custom", minWidth: "6rem", cell: (event) => <ActivityActions event={event} /> },
  ], [t]);

  return (
    <DataTable
      columns={columns}
      rows={groups.flatMap(({ rows }) => rows)}
      rowKey={(event) => event.key}
      rowGroups={groups.map(({ key, title, rows }) => ({ key, rows, header: <span className="text-[0.8125rem] font-semibold text-[var(--t2)]">{title}</span> }))}
    />
  );
}

/**
 * «Actividad» en la pantalla completa (163 y 267), abierta y sin plegar, debajo de las zonas: en la compu, en su recuadro
 * con la banda arena y la tabla de ocho columnas; en el teléfono, con su título y un recuadro por renglón (M-FRM-Respuesta).
 */
export function RecordActivitySection(props: ActivityProps) {
  const { t } = useTranslation("forms");
  const { phone } = useAppChrome();
  const headingId = useId();
  const title = t("forms:recordDetail.activity.title");

  if (phone) {
    return (
      <section aria-labelledby={headingId} className="flex flex-col gap-2.5">
        <h2 id={headingId} className="text-[1.0625rem] font-bold tracking-[-0.01em] text-[var(--t1)]">{title}</h2>
        <RecordActivity {...props} />
      </section>
    );
  }

  return (
    <section aria-labelledby={headingId} className="overflow-hidden rounded-[0.75rem] border border-[var(--borde)] bg-[var(--superficie)]">
      <header className="flex min-h-11 items-center border-b border-[var(--borde-cab)] bg-[var(--cab)] px-4">
        <h2 id={headingId} className="py-2 text-[0.8125rem] font-semibold text-[var(--t1)]">{title}</h2>
      </header>
      <Activity {...props} table />
    </section>
  );
}
