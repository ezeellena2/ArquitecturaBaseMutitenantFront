import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { validationConstraints } from "@/shared/api/generated/validation";
import { createRequestUuid } from "@/shared/api/requestUuid";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import { Textarea } from "@/shared/ui/textarea";
import { whatsAppAgentFormOptions, type WhatsAppAgentFormOption } from "../api/agent";
import { actionKinds, type AgentAction, type AgentCase } from "../lib/agentDraft";
import { actionLabels, audienceLabels, inputLabels } from "../lib/agentLabels";

const audiences = ["Customers", "Internal", "Both"] as const;
const inputKinds = ["Any", "Text", "Audio", "Document"] as const;
const maxButtons = validationConstraints.ConversationCaseAction.buttons.maxItems;

export function AgentCaseDialog({ initial, supportsDocuments, tenantId, proposedForms, trigger, onSave, onClose }: {
  initial: AgentCase; supportsDocuments: boolean; tenantId: string | null; proposedForms?: ReadonlyMap<string, string>; trigger: HTMLElement | null;
  onSave: (draft: AgentCase) => void; onClose: () => void;
}) {
  const { t } = useTranslation("whatsapp");
  const [item, setItem] = useState(initial);
  const [invalid, setInvalid] = useState(false);
  const actions = useRef(new Map([[initial.action.kind, initial.action]]));
  const restore = useRestoreFocusOnClose(true, trigger);
  const action = item.action;
  const inputOptions = supportsDocuments || initial.input === "Document" ? inputKinds
    : inputKinds.filter((value) => value !== "Document");
  const buttons = action.buttons ?? [];
  const change = (patch: Partial<AgentCase>) => { setInvalid(false); setItem((previous) => ({ ...previous, ...patch })); };
  const changeAction = (patch: Partial<AgentAction>) => change({ action: { ...action, ...patch } });
  const submit = () => {
    if (!item.name.trim() || !item.when.trim() || (action.kind === "OfferForm" && !action.formId)
      || (action.kind === "ExactReply" && !action.text?.trim())
      || (action.kind === "AskButtons" && (buttons.length === 0 || buttons.some((button) => !button.text.trim())))) {
      setInvalid(true);
      return;
    }
    onSave(item);
  };
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent onCloseAutoFocus={restore}>
    <DialogHeader><DialogTitle>{t(initial.name ? "assistant.cases.edit" : "assistant.cases.add")}</DialogTitle></DialogHeader>
    <DialogBody><div className="grid gap-4">
      {invalid ? <FormError message={t("assistant.cases.invalid")} /> : null}
      {!item.isFallback ? <>
        <FormField label={t("assistant.profile.name")} required><Input value={item.name} onChange={(event) => change({ name: event.target.value })} /></FormField>
        <FormField label={t("assistant.cases.when")} required><Textarea value={item.when} onChange={(event) => change({ when: event.target.value })} /></FormField>
        <FormField label={t("assistant.cases.audience")}>
          <Picker value={item.audience} options={audiences.map((value) => ({ value, label: t(audienceLabels[value]) }))}
            onChange={(value) => { const audience = audiences.find((choice) => choice === value); if (audience) change({ audience }); }} />
        </FormField>
        <FormField label={t("assistant.cases.input")}>
          <Picker value={item.input} options={inputOptions.map((value) => ({ value, label: t(inputLabels[value]) }))}
            onChange={(value) => { const input = inputOptions.find((choice) => choice === value); if (input) change({ input }); }} />
        </FormField>
      </> : null}
      <FormField label={t("assistant.cases.action")}>
        <Picker value={action.kind} options={actionKinds.map((value) => ({ value, label: t(actionLabels[value]) }))}
          onChange={(value) => {
            const kind = actionKinds.find((choice) => choice === value);
            if (!kind) return;
            actions.current.set(action.kind, action);
            change({ action: actions.current.get(kind) ?? { kind } });
          }} />
      </FormField>
      {action.kind === "OfferForm" ? <CaseFormPicker tenantId={tenantId} audience={item.audience} required value={action.formId ?? null}
        proposedLabel={action.formId ? proposedForms?.get(action.formId) : undefined}
        onChange={(formId) => changeAction({ formId })} /> : null}
      {action.kind === "ExactReply" || action.kind === "AskButtons" ? <FormField
        label={t(action.kind === "AskButtons" ? "assistant.cases.question" : "assistant.cases.reply")} required={action.kind === "ExactReply"}>
        <Textarea value={action.text ?? ""} onChange={(event) => changeAction({ text: event.target.value || null })} />
      </FormField> : null}
      {action.kind === "AskButtons" ? <>
        {buttons.map((button) => <fieldset key={button.id} className="grid gap-3 border-b border-[var(--borde)] pb-3">
          <FormField label={t("assistant.cases.buttonText")} required>
            <Input value={button.text} onChange={(event) => changeAction({ buttons: buttons.map((row) =>
              row.id === button.id ? { ...row, text: event.target.value } : row) })} />
          </FormField>
          <CaseFormPicker tenantId={tenantId} audience={item.audience} value={button.formId ?? null}
            onChange={(formId) => changeAction({ buttons: buttons.map((row) => row.id === button.id ? { ...row, formId } : row) })} />
          <Button type="button" variant="link" className="justify-self-start" onClick={() =>
            changeAction({ buttons: buttons.filter((row) => row.id !== button.id) })}>{t("assistant.cases.removeButton")}</Button>
        </fieldset>)}
        <Button type="button" variant="link" className="justify-self-start" disabled={buttons.length >= maxButtons}
          onClick={() => changeAction({ buttons: [...buttons, { id: createRequestUuid(), text: "" }] })}>{t("assistant.cases.addButton")}</Button>
      </> : null}
      {!item.isFallback ? <CheckboxField label={t("assistant.cases.active")} checked={item.active} onCheckedChange={(active) => change({ active })} /> : null}
    </div></DialogBody>
    <DialogFooter><Button type="button" variant="outline" onClick={onClose}>{t("assistant.cancel")}</Button>
      <Button type="button" onClick={submit}>{t("assistant.cases.keep")}</Button></DialogFooter>
  </DialogContent></Dialog>;
}

function CaseFormPicker({ tenantId, audience, value, onChange, required, proposedLabel }: {
  tenantId: string | null; audience: AgentCase["audience"]; value: string | null; onChange: (formId: string | null) => void;
  required?: boolean; proposedLabel?: string;
}) {
  const { t } = useTranslation("whatsapp");
  const [open, setOpen] = useState(false);
  const forms = useResourceOptions(whatsAppAgentFormOptions(tenantId), open);
  const option = (row: WhatsAppAgentFormOption) => ({
    value: row.id, label: row.name,
    disabledReason: row.audience === "Both" || (audience === "Customers" && row.audience === "Customers")
      || (audience === "Internal" && row.audience === "Employees") ? undefined : t("assistant.cases.incompatible"),
  });
  const selected = forms.knownItems.find((form) => form.id === value);
  const none = { value: "no-form", label: t("assistant.cases.noForm") };
  return <FormField label={t("assistant.cases.form")} required={required}>
    <Picker value={value} placeholder={t("assistant.cases.chooseForm")} onOpenChange={setOpen}
      options={[...(required ? [] : [none]), ...forms.items.map(option)]} remote={forms.remote}
      selectedOptions={selected ? [option(selected)] : value ? [{ value, label: proposedLabel ?? t("assistant.cases.previousForm") }] : []}
      onChange={(next) => onChange(next === "no-form" ? null : next)} />
  </FormField>;
}
