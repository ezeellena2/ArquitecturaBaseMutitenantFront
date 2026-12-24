import { useId } from "react";
import { Trans, useTranslation } from "react-i18next";
import type { AssistantUsageRowResponse } from "@/modules/assistant/api/types";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { MoneyText } from "@/shared/ui/format/MoneyText";
import { NumberText } from "@/shared/ui/format/NumberText";
import { PercentText } from "@/shared/ui/format/PercentText";
import { BudgetProgress, BudgetStatus } from "./AssistantUsageSummary";
import { payerSentence } from "./usagePayer";

/** F067: quién paga un grupo de consumo. Todo viene en la fila: no pide nada más ni nombra personas. */
export function UsageRowDialog({ row, onClose }: { row: AssistantUsageRowResponse; onClose: () => void }) {
  const { t } = useTranslation(["assistant", "common"]);
  const sentenceId = useId(); const sentence = payerSentence(row); const restore = useRestoreFocusOnClose();
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent size="sm" aria-describedby={sentence ? sentenceId : undefined} onCloseAutoFocus={restore}>
      <DialogHeader><DialogTitle>{row.displayName}</DialogTitle></DialogHeader>
      <DialogBody>
        {sentence ? <p id={sentenceId} className="pb-3"><Trans ns="assistant" i18nKey={`usage.payer.${sentence}`} components={{ cost: <MoneyText value={row.cost} /> }} /></p> : null}
        <DetailGrid layout="summary" items={[
          { key: "key", label: t("usage.key"), value: row.fundingMode ? t(`usage.keys.${row.fundingMode}`) : <EmptyValue /> },
          { key: "queries", label: t("usage.queries"), value: <NumberText value={row.queries} /> },
          { key: "cost", label: t("usage.cost"), value: <MoneyText value={row.cost} /> },
          { key: "budget", label: t("usage.budget"), value: <MoneyText value={row.monthlyBudget} /> },
        ]} />
        {row.budgetProgress ? <div className="flex flex-col gap-2 border-t border-[var(--borde)] pt-3 text-sm">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><span className="text-[var(--t2)]">{t("usage.progress")}</span>
            <span className="flex items-baseline gap-3"><BudgetStatus progress={row.budgetProgress} /><PercentText value={row.budgetProgress.fraction} className="font-medium" /></span></span>
          <BudgetProgress progress={row.budgetProgress} />
        </div> : null}
      </DialogBody>
      <DialogFooter><DialogClose asChild><Button type="button" className="min-h-11 max-md:w-full">{t("common:actions.close")}</Button></DialogClose></DialogFooter>
    </DialogContent>
  </Dialog>;
}
