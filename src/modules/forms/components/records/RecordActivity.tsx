import { useId, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { StatusDot } from "@/shared/ui/StatusDot";
import type { FormRecordDetailResponse } from "../../api/types";
import { recordActivityEvents, type RecordActivityEvent } from "../../lib/recordForm";

type ActivityDetail = Pick<FormRecordDetailResponse, "submittedAtUtc" | "channel" | "respondent" | "sentBy" | "enteredBy">;

/**
 * La actividad de una respuesta (267) en la vista rápida (tablero FRM-Respuesta, «Actividad») y en el teléfono
 * (M-FRM-Respuesta): la banda del momento, «Al recibirla», y un recuadro por renglón, con «Qué pasó» arriba y los demás
 * datos con su nombre (`DetailGrid`, 291): la mandó, si salió de un envío, y la respondió, las dos por su canal y «Hecho».
 * Al recibirla no hay acciones ni detalle.
 */
export function RecordActivity({ detail }: { readonly detail: ActivityDetail }) {
  const { t } = useTranslation("forms");
  const events = recordActivityEvents(detail, t);

  return (
    <div className="flex flex-col gap-2">
      <span className="mt-0.5 text-[0.78125rem] font-semibold text-[var(--t2)]">{t("forms:recordDetail.activity.momentReceipt")}</span>
      {events.map((event) => (
        <div key={event.key} className="overflow-hidden rounded-[0.625rem] border border-[var(--borde)] bg-[var(--superficie)]">
          <div className="px-3 pt-2.5 pb-2 text-[0.875rem] font-semibold text-[var(--t1)] wrap-break-word">{event.what}</div>
          <DetailGrid flush className="border-t border-[var(--borde)]" items={[
            { key: "date", label: t("forms:recordDetail.activity.columns.date"), value: <DateText value={event.atUtc} kind="date" />, valueClassName: "tabular-nums" },
            { key: "time", label: t("forms:recordDetail.activity.columns.time"), value: <DateText value={event.atUtc} kind="time" />, valueClassName: "tabular-nums" },
            { key: "who", label: t("forms:recordDetail.activity.columns.who"), value: event.who },
            { key: "channel", label: t("forms:recordDetail.activity.columns.channel"), value: event.channel },
            { key: "detail", label: t("forms:recordDetail.activity.columns.detail"), value: <EmptyValue /> },
            { key: "status", label: t("forms:recordDetail.activity.columns.status"), value: <StatusDot tone="success" label={t("forms:recordDetail.activity.statusDone")} /> },
          ]} />
        </div>
      ))}
    </div>
  );
}

/**
 * La actividad renglón por renglón en la compu (267, tablero FRM-Respuesta-Completa, .e15-act): una tabla de ocho
 * columnas, con la línea fina entre ellas (137) y «—» donde no aplica, y la banda del momento como renglón que separa. No
 * ordena: el orden lo dan los momentos. Las acciones irán en el ⋮ del renglón (261); al recibirla no hay.
 */
function RecordActivityTable({ detail }: { readonly detail: ActivityDetail }) {
  const { t } = useTranslation("forms");
  const events = recordActivityEvents(detail, t);
  const columns = useMemo<Column<RecordActivityEvent>[]>(() => [
    { id: "date", header: t("forms:recordDetail.activity.columns.date"), type: "date", minWidth: "8rem", className: "tabular-nums", value: (event) => event.atUtc },
    { id: "time", header: t("forms:recordDetail.activity.columns.time"), type: "time", minWidth: "5rem", className: "tabular-nums", value: (event) => event.atUtc },
    { id: "what", header: t("forms:recordDetail.activity.columns.what"), type: "custom", mobile: "primary", minWidth: "9rem", className: "font-medium", cell: (event) => event.what },
    { id: "who", header: t("forms:recordDetail.activity.columns.who"), type: "custom", minWidth: "10rem", cell: (event) => event.who },
    { id: "channel", header: t("forms:recordDetail.activity.columns.channel"), type: "text", minWidth: "7rem", value: (event) => event.channel },
    { id: "detail", header: t("forms:recordDetail.activity.columns.detail"), type: "custom", minWidth: "11rem", cell: () => <EmptyValue /> },
    { id: "status", header: t("forms:recordDetail.activity.columns.status"), type: "custom", minWidth: "7.5rem",
      cell: () => <StatusDot tone="success" label={t("forms:recordDetail.activity.statusDone")} /> },
    { id: "actions", header: t("forms:recordDetail.activity.columns.actions"), type: "custom", minWidth: "6rem", cell: () => null },
  ], [t]);

  return (
    <DataTable
      columns={columns}
      rows={events}
      rowKey={(event) => event.key}
      rowGroups={[{
        key: "receipt",
        rows: events,
        header: <span className="text-[0.8125rem] font-semibold text-[var(--t2)]">{t("forms:recordDetail.activity.momentReceipt")}</span>,
      }]}
    />
  );
}

/**
 * «Actividad» en la pantalla completa (163 y 267), abierta y sin plegar, debajo de las zonas: en la compu, en su recuadro
 * con la banda arena y la tabla de ocho columnas; en el teléfono, con su título y un recuadro por renglón (M-FRM-Respuesta).
 */
export function RecordActivitySection({ detail }: { readonly detail: ActivityDetail }) {
  const { t } = useTranslation("forms");
  const { phone } = useAppChrome();
  const headingId = useId();
  const title = t("forms:recordDetail.activity.title");

  if (phone) {
    return (
      <section aria-labelledby={headingId} className="flex flex-col gap-2.5">
        <h2 id={headingId} className="text-[1.0625rem] font-bold tracking-[-0.01em] text-[var(--t1)]">{title}</h2>
        <RecordActivity detail={detail} />
      </section>
    );
  }

  return (
    <section aria-labelledby={headingId} className="overflow-hidden rounded-[0.75rem] border border-[var(--borde)] bg-[var(--superficie)]">
      <header className="flex min-h-11 items-center border-b border-[var(--borde-cab)] bg-[var(--cab)] px-4">
        <h2 id={headingId} className="py-2 text-[0.8125rem] font-semibold text-[var(--t1)]">{title}</h2>
      </header>
      <RecordActivityTable detail={detail} />
    </section>
  );
}
