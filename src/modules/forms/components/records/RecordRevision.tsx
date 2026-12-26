/**
 * Qué pasó con una respuesta que ya no es la original: quién la corrigió, si la anularon o la reemplazaron, y cómo llegar a la
 * vigente. Lo comparten la vista rápida y la pantalla completa.
 */
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { DateText } from "@/shared/ui/format/DateText";
import { StatusDot } from "@/shared/ui/StatusDot";
import type { FormRecordScope } from "../../api/records";
import type { FormRecordDetailResponse } from "../../api/types";
import { currentRevision, formRecordHistoryOptions } from "../../hooks/useRecordWorkflow";
import { recordFullHref } from "../../lib/recordFilters";

export function RecordRevisionStatus({ detail }: { detail: FormRecordDetailResponse }) {
  const { t } = useTranslation("forms");
  if (detail.state === "Superseded" || detail.state === "Voided") {
    return <StatusDot tone="neutral" label={t(`forms:recordStates.${detail.state}`)} />;
  }
  if (!detail.corrected && !detail.correctedBy) return null;
  return <span className="inline-flex flex-wrap items-center gap-x-2 text-sm text-[var(--t2)]">
    <StatusDot tone="neutral" label={t("forms:workflow.corrected")} />
    {detail.correctedBy ? <span>{t("forms:correction.correctedBy", { name: detail.correctedBy.name })}{" · "}
      <DateText value={detail.correctedBy.atUtc} kind="dateTime" /></span> : null}
  </span>;
}

export function RecordRevisionNotice({ detail, formId, scope, currentSearch, changed, updated = false }: {
  detail: FormRecordDetailResponse;
  formId: string;
  scope: FormRecordScope;
  currentSearch: string;
  /** Alguien la cambió mientras se corregía. Si todavía se puede corregir, no hace falta decir nada. */
  changed: boolean;
  /** Al tocar «Corregir», otra persona ya había guardado una versión nueva y se abrió esta en su lugar. */
  updated?: boolean;
}) {
  const { t } = useTranslation("forms");
  const successor = detail.supersededBy;
  const previous = detail.state === "Superseded" || Boolean(successor);
  const closed = changed && !detail.canCorrect;
  const history = useQuery({ ...formRecordHistoryOptions(formId, detail.id, scope), enabled: Boolean(successor) });
  const revision = history.data?.items.find(({ id }) => id === successor);
  const current = currentRevision(history.data, successor);
  if (!previous && !closed && !updated) return null;
  const text = closed ? t("forms:correction.changed")
    : previous ? t("forms:correction.previousNotice", { number: detail.displayNumber })
      : t("forms:correction.updatedJustNow");
  return <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--borde)] bg-[var(--s2)] p-3 text-sm">
    <span>{text}
      {!closed && previous && revision?.correctedAtUtc ? <>{" "}<DateText value={revision.correctedAtUtc} kind="dateTime" /></> : null}
    </span>
    {previous && current ? <Link to={recordFullHref(formId, current, currentSearch)} className="font-semibold text-[var(--marca-tx)] hover:underline">
      {t("forms:correction.viewCurrent")}
    </Link> : null}
  </div>;
}
