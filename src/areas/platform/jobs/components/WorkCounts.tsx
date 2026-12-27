/// Los totales y sus topes los calcula el servidor. La falta de una medición no equivale a cero.
import { useTranslation } from "react-i18next";
import type { WorkFunctionResponse } from "@/shared/api/types";
import { Banner } from "@/shared/ui/Banner";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { useCountLabel } from "./useCountLabel";

interface WorkCount {
  items: number;
  limitReached: boolean;
}

export function MessageCount({ message }: { message: WorkCount }) {
  const { t } = useTranslation("platformJobs");
  const label = useCountLabel();
  return <>{t("technical.requests", label(message.items, message.limitReached))}</>;
}

export function OlderWork({ older, limitReached }: { older: number; limitReached: boolean }) {
  const { t } = useTranslation("platformJobs");
  const label = useCountLabel();
  if (older === 0) return null;
  return <Banner tone="warning">{t("stuck.older", label(older, limitReached))}</Banner>;
}

export function FunctionCount({ row, detail }: { row: WorkFunctionResponse; detail?: boolean }) {
  const { t } = useTranslation("platformJobs");
  const label = useCountLabel();
  if (!row.items) return <EmptyValue />;
  return <span className="flex flex-col gap-0.5">
    <span>{label(row.items, row.limitReached).n} {row.unit}</span>
    {row.organizations != null && <span className="text-[var(--t2)]">
      {t("stuck.organizations", label(row.organizations, row.organizationsLimitReached))}
    </span>}
    {detail && row.people != null && <span>{t("stuck.people", label(row.people, row.peopleLimitReached))}</span>}
  </span>;
}

export function BreakdownCount({ entry }: { entry: WorkCount }) {
  const label = useCountLabel();
  return <>{label(entry.items, entry.limitReached).n}</>;
}
