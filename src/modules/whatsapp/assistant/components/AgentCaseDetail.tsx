import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { BooleanText } from "@/shared/ui/format/BooleanText";
import type { AgentCase } from "../lib/agentDraft";
import { actionLabels, audienceLabels, inputLabels } from "../lib/agentLabels";

const longText = "w-full text-left whitespace-pre-wrap";

/** La consulta de un caso. Es parte del borrador: muestra lo que está en pantalla, aunque no se haya guardado. */
export function AgentCaseDetail({ item, position, total, formName, trigger, onClose }: {
  item: AgentCase; position: number; total: number; formName: (formId: string) => string; trigger: HTMLElement | null; onClose: () => void;
}) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const format = useFormat();
  const restore = useRestoreFocusOnClose(true, trigger);
  const { kind, text, formId, buttons } = item.action;
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent size="sm" aria-describedby={undefined} onCloseAutoFocus={restore}>
    <DialogHeader><DialogTitle>{t("assistant.cases.detail")}</DialogTitle></DialogHeader>
    <DialogBody><DetailGrid layout="summary" items={[
      { key: "name", label: t("assistant.profile.name"), value: item.name },
      { key: "order", label: t("assistant.cases.order"), value: t("assistant.cases.orderOf", { n: format.formatInteger(position), total: format.formatInteger(total) }) },
      { key: "when", label: t("assistant.cases.when"), value: item.when, valueClassName: longText },
      { key: "audience", label: t("assistant.cases.audience"), value: t(audienceLabels[item.audience]) },
      { key: "input", label: t("assistant.cases.input"), value: t(inputLabels[item.input]) },
      { key: "action", label: t("assistant.cases.action"), value: t(actionLabels[kind]) },
      ...(kind === "OfferForm" && formId ? [{ key: "form", label: t("assistant.cases.form"), value: formName(formId) }] : []),
      ...((kind === "ExactReply" || kind === "AskButtons") && text ? [{
        key: "text", label: t(kind === "AskButtons" ? "assistant.cases.question" : "assistant.cases.reply"), value: text, valueClassName: longText,
      }] : []),
      ...(kind === "AskButtons" ? (buttons ?? []).flatMap((button, index) => {
        const n = format.formatInteger(index + 1);
        return [
          { key: button.id, label: t("assistant.cases.buttonNumber", { n }), value: button.text },
          ...(button.formId ? [{ key: `${button.id}-form`, label: t("assistant.cases.buttonForm", { n }), value: formName(button.formId) }] : []),
        ];
      }) : []),
      { key: "active", label: t("assistant.cases.active"), value: <BooleanText value={item.active} /> },
    ]} /></DialogBody>
    <DialogFooter><Button type="button" className="min-h-11 max-md:w-full" onClick={onClose}>{t("common:actions.close")}</Button></DialogFooter>
  </DialogContent></Dialog>;
}
