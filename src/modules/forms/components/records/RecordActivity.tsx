import { useTranslation } from "react-i18next";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { StatusDot } from "@/shared/ui/StatusDot";
import type { FormRecordDetailResponse } from "../../api/types";
import { formatChannel, formatRespondentCell } from "../../lib/values";

/**
 * La actividad de una respuesta (267) en la vista rápida (tablero FRM-Respuesta, «Actividad»): la banda del momento, «Al
 * recibirla», y un recuadro por renglón, con «Qué pasó» arriba y los demás datos con su nombre (`DetailGrid`, 291): la
 * mandó, si salió de un envío, y la respondió, las dos por su canal y «Hecho». Al recibirla no hay acciones ni detalle.
 */
export function RecordActivity({ detail }: {
  readonly detail: Pick<FormRecordDetailResponse, "submittedAtUtc" | "channel" | "respondent" | "sentBy">;
}) {
  const { t } = useTranslation("forms");
  const channel = formatChannel(detail.channel, t);
  const events = [
    ...(detail.sentBy ? [{
      key: "sent",
      what: t("forms:recordDetail.activity.sent"),
      atUtc: detail.sentBy.atUtc,
      who: formatRespondentCell({ kind: "Member", name: detail.sentBy.name }, t),
    }] : []),
    { key: "answered", what: t("forms:recordDetail.activity.answered"), atUtc: detail.submittedAtUtc, who: formatRespondentCell(detail.respondent, t) },
  ];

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
            { key: "channel", label: t("forms:recordDetail.activity.columns.channel"), value: channel },
            { key: "detail", label: t("forms:recordDetail.activity.columns.detail"), value: <EmptyValue /> },
            { key: "status", label: t("forms:recordDetail.activity.columns.status"), value: <StatusDot tone="success" label={t("forms:recordDetail.activity.statusDone")} /> },
          ]} />
        </div>
      ))}
    </div>
  );
}
