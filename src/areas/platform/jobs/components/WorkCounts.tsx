/// Los totales y sus topes los calcula el servidor. La falta de una medición no equivale a cero.
import { useTranslation } from "react-i18next";
import type { WorkFunctionResponse } from "@/shared/api/types";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { Banner } from "@/shared/ui/Banner";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";

interface WorkCount {
  items: number;
  limitReached: boolean;
}

function useCountLabel() {
  const format = useFormat();
  const { t } = useTranslation("platformJobs");
  return ({ items, limitReached }: WorkCount) => {
    const { count, n } = countOf(format, items);
    return { count, n: limitReached ? t("over", { total: n }) : n };
  };
}

export function MessageCount({ message }: { message: WorkCount }) {
  const { t } = useTranslation("platformJobs");
  const label = useCountLabel();
  return <>{t("technical.requests", label(message))}</>;
}

export function OlderWork({ older, limitReached }: { older: number; limitReached: boolean }) {
  const { t } = useTranslation("platformJobs");
  const label = useCountLabel();
  if (older === 0) return null;
  return <Banner tone="warning">{t("stuck.older", label({ items: older, limitReached }))}</Banner>;
}

export function FunctionCount({ row, detail }: { row: WorkFunctionResponse; detail?: boolean }) {
  const { t } = useTranslation("platformJobs");
  const format = useFormat();
  const label = useCountLabel();
  if (!row.items) return <EmptyValue />;
  return <span className="flex flex-col gap-0.5">
    <span>{label(row).n} {row.unit}</span>
    {row.organizations != null && <span className="text-[var(--t2)]">
      {t("stuck.organizations", countOf(format, row.organizations))}
    </span>}
    {detail && row.people != null && <span>{t("stuck.people", countOf(format, row.people))}</span>}
  </span>;
}

export function BreakdownCount({ entry }: { entry: WorkCount }) {
  const label = useCountLabel();
  return <>{label(entry).n}</>;
}
