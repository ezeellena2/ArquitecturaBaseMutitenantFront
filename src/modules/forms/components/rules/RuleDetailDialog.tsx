import { useTranslation } from "react-i18next";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import type { FormRule, FormRulesResponse } from "../../api/types";
import { RuleSummary } from "./RuleSummary";

/** La regla entera, con sus condiciones y mensajes, como está ahora en la pantalla: también lo que falta guardar. */
export function RuleDetailDialog({ title, rule, data, trigger, editDisabled, onEdit, onClose }: {
  readonly title: string;
  readonly rule: FormRule;
  readonly data: FormRulesResponse;
  readonly trigger: HTMLElement | null;
  readonly editDisabled: boolean;
  readonly onEdit: () => void;
  readonly onClose: () => void;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const restoreFocus = useRestoreFocusOnClose(true, trigger);
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
      <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
      <DialogBody><RuleSummary rule={rule} data={data} /></DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={editDisabled} onClick={onEdit}>{t("forms:rules.menu.edit")}</Button>
        <Button type="button" onClick={onClose}>{t("common:actions.close")}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
