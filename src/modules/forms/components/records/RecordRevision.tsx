import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { DateText } from "@/shared/ui/format/DateText";
import { StatusDot } from "@/shared/ui/StatusDot";
import type { FormRecordScope } from "../../api/records";
import type { FormRecordDetailResponse } from "../../api/types";
import { fetchFormRecordHistory, formRecordHistoryPage, formRecordHistoryQueryKey } from "../../api/workflow";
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

export function RecordRevisionNotice({ detail, formId, scope, currentSearch, changed }: {
  detail: FormRecordDetailResponse;
  formId: string;
  scope: FormRecordScope;
  currentSearch: string;
  changed: boolean;
}) {
  const { t } = useTranslation("forms");
  const successor = detail.supersededBy;
  const previous = detail.state === "Superseded" || Boolean(successor);
  const history = useQuery({
    queryKey: formRecordHistoryQueryKey(formId, detail.id, scope),
    queryFn: ({ signal }) => fetchFormRecordHistory(formId, detail.id, formRecordHistoryPage, signal, scope),
    enabled: Boolean(successor), meta: { silent: true },
  });
  const revision = history.data?.items.find(({ id }) => id === successor);
  const current = history.data?.items.find(({ superseded }) => !superseded)?.id ?? successor;
  if (!previous && !changed) return null;
  return <aside role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--borde)] bg-[var(--s2)] p-3 text-sm">
    <span>{changed ? t("forms:correction.changed") : t("forms:correction.previousNotice", { number: detail.displayNumber })}
      {!changed && revision?.correctedAtUtc ? <>{" "}<DateText value={revision.correctedAtUtc} kind="dateTime" /></> : null}
    </span>
    {current ? <Link to={recordFullHref(formId, current, currentSearch)} className="font-semibold text-[var(--marca-tx)] hover:underline">
      {t("forms:correction.viewCurrent")}
    </Link> : null}
  </aside>;
}
