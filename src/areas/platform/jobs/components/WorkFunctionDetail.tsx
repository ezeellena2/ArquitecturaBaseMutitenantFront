/// Ficha de una función, con lo que mide y los horarios asociados por el catálogo instalado.
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { toSearch } from "@/shared/api/toSearch";
import type { WorkFunctionResponse } from "@/shared/api/types";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { JobState } from "@/shared/platform/JobState";
import { Button } from "@/shared/ui/button";
import { DetailGrid, type DetailGridItem } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { BreakdownCount, FunctionCount } from "./WorkCounts";

export function WorkFunctionDetail({ row }: { row: WorkFunctionResponse }) {
  const { t } = useTranslation("platformJobs");
  const origin = useListOrigin(true);
  const items: DetailGridItem[] = [
    { key: "state", label: t("stuck.state"), value: <JobState state={row.state} needsAttention={row.needsAttention} /> },
  ];
  if (row.items) {
    items.push(
      { key: "quantity", label: t("stuck.quantity"), value: <FunctionCount row={row} detail /> },
      { key: "since", label: t("stuck.since"), value: <DateText value={row.sinceUtc} kind="dateTime" /> },
    );
    if (row.breakdown.length > 1) {
      items.push({ key: "types", label: t("stuck.types"), value: <ul className="space-y-2">
        {row.breakdown.map(entry => <li key={entry.state} className="flex flex-wrap items-center gap-2">
          <JobState state={entry.state} />
          <BreakdownCount entry={entry} />
          <span>{t("stuck.since")} <DateText value={entry.sinceUtc} kind="dateTime" /></span>
        </li>)}
      </ul> });
    }
  }
  if (row.items || row.needsAttention) {
    items.push(
      { key: "meanwhile", label: t("meanwhile"), value: row.meanwhile },
      { key: "nextStep", label: t("nextStep"), value: row.nextStep },
    );
  }
  if (row.includes) items.push({ key: "includes", label: t("stuck.includes"), value: row.includes });
  items.push(
    { key: "measurement", label: t("stuck.measurement"), value: row.measurement },
    { key: "schedules", label: t("stuck.schedules"), value: row.jobs.length ? <ul>
      {row.jobs.map(job => <li key={job.id}>
        <Button asChild variant="link" className="min-h-11 h-auto max-w-full p-0 text-left whitespace-normal wrap-anywhere">
          <Link to={"/plataforma/trabajos" + toSearch({ trabajo: job.id }, true)} state={origin(row.key)}>{job.name}</Link>
        </Button>
      </li>)}
    </ul> : t("stuck.unscheduled") },
  );
  return <DetailGrid items={items} />;
}
