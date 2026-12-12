import { useTranslation } from "react-i18next";
import { FormField } from "@/shared/ui/FormField";
import { Picker } from "@/shared/ui/Picker";
import { agentInboxes, type AgentInbox } from "../lib/agentDraft";

export function AgentInboxPicker({ inbox, onChange, disabled, disabledReason }: {
  inbox: AgentInbox; onChange: (value: AgentInbox) => void; disabled?: boolean; disabledReason?: (inbox: AgentInbox) => string | undefined;
}) {
  const { t } = useTranslation("whatsapp");
  return <FormField label={t("assistant.inbox")}>
    <Picker value={inbox} disabled={disabled} options={agentInboxes.map((value) => ({
      value, label: t(value === "customers" ? "assistant.customers" : "assistant.internal"),
      disabledReason: disabledReason?.(value),
    }))} onChange={(value) => { if (value === "customers" || value === "internal") onChange(value); }} />
  </FormField>;
}
