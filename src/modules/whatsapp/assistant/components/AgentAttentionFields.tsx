import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FormField } from "@/shared/ui/FormField";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { Picker } from "@/shared/ui/Picker";
import { Section, SectionFields } from "@/shared/ui/Section";
import type { WhatsAppAttention } from "../api/agent";
import { initialIdleMinutes, type AgentInbox } from "../lib/agentDraft";
import { AgentInboxPicker } from "./AgentInboxPicker";

const modes = [{ value: "Assistant", label: "assistant.attention.assistant" }, { value: "Person", label: "assistant.attention.person" }] as const;
const rules = [{ value: "Idle", label: "assistant.attention.idle" }, { value: "Resolved", label: "assistant.attention.resolved" },
  { value: "Never", label: "assistant.attention.never" }] as const;

export function AgentAttentionFields({ attention, onChange }: { attention: WhatsAppAttention; onChange: (value: WhatsAppAttention) => void }) {
  const { t } = useTranslation("whatsapp");
  const [inbox, setInbox] = useState<AgentInbox>("customers");
  const row = attention[inbox];
  const update = (patch: Partial<WhatsAppAttention[AgentInbox]>) => onChange({ ...attention, [inbox]: { ...row, ...patch } });
  return <>
    <div className="max-w-xs"><AgentInboxPicker inbox={inbox} onChange={setInbox} /></div>
    <Section title={t("assistant.attention.title")} phone="inset">
      <SectionFields className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
        <FormField label={t("assistant.attention.who")}>
          <Picker value={row.mode} options={modes.map(({ value, label }) => ({ value, label: t(label) }))} onChange={(mode) => {
            if (mode === "Assistant" || mode === "Person") update({ mode });
          }} />
        </FormField>
        <FormField label={t("assistant.attention.when")}>
          <Picker value={row.returnRule} options={rules.map(({ value, label }) => ({ value, label: t(label) }))} onChange={(returnRule) => {
            if (returnRule === "Idle" || returnRule === "Resolved" || returnRule === "Never") {
              update({ returnRule, idleMinutes: returnRule === "Idle" ? row.idleMinutes ?? initialIdleMinutes : null });
            }
          }} />
        </FormField>
        {row.returnRule === "Idle" ? <FormField label={t("assistant.attention.minutes")} required>
          <NumberField value={row.idleMinutes ?? null} onChange={(idleMinutes) => update({ idleMinutes })} />
        </FormField> : null}
      </SectionFields>
    </Section>
  </>;
}
