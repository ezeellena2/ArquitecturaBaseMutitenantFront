import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { NumberText } from "@/shared/ui/format/NumberText";

const steps = ["data", "review", "delivery"] as const;
export type IntegrationStep = (typeof steps)[number];

/** V6C-C03: dónde está el alta. No navega: se vuelve con «Volver», que conserva los datos. */
export function IntegrationSteps({ current }: { current: IntegrationStep }) {
  const { t } = useTranslation("integrations");
  const at = steps.indexOf(current);
  return <ol aria-label={t("steps.label")} className="m-0 grid list-none grid-cols-3 rounded-2xl border border-[var(--borde)] bg-[var(--superficie)] px-2 py-3 text-[0.8125rem]">
    {steps.map((step, index) => <li key={step} aria-current={index === at ? "step" : undefined}
      className={cn("flex min-w-0 flex-col items-center justify-center gap-1.5 text-center text-[var(--t2)] md:flex-row md:gap-2", index === at && "font-semibold text-[var(--marca-tx)]")}>
      <span className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--s2)] text-xs font-semibold",
        index < at && "bg-[var(--marca-t)] text-[var(--marca-tx)]", index === at && "bg-[var(--marca)] text-[var(--superficie)]")}>
        {index < at ? <Check aria-hidden="true" className="size-4" /> : <NumberText value={index + 1} />}
      </span>
      <span className="min-w-0 leading-tight">{t(`steps.${step}`)}{index < at ? <span className="sr-only">{t("steps.done")}</span> : null}</span>
    </li>)}
  </ol>;
}
