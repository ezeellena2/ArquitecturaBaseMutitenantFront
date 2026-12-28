/// Los dos paneles usan las mismas palabras y colores para cada resultado.
import { useTranslation } from "react-i18next";
import type { WorkState } from "@/shared/api/types";
import { StatusDot, type StatusTone } from "@/shared/ui/StatusDot";

const tones = {
  completed: "success", upToDate: "success", requested: "pending", running: "pending", retrying: "pending",
  partial: "warning", skipped: "neutral", late: "warning", failed: "danger", review: "danger", noData: "neutral",
} satisfies Record<WorkState, StatusTone>;

export function JobState({ state, needsAttention }: { state: WorkState; needsAttention?: boolean }) {
  const { t } = useTranslation("platformJobs");
  const known = Object.hasOwn(tones, state) ? state : "noData";
  if (known === "skipped" && needsAttention) {
    return <span className="flex flex-col">
      <StatusDot tone="warning" label={t("states.skipped")} />
      <small className="text-[var(--t2)]">{t("needsSetup")}</small>
    </span>;
  }
  return <StatusDot tone={tones[known]} label={t(`states.${known}`)} />;
}
