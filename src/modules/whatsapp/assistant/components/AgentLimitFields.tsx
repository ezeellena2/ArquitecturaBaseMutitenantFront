import { useState } from "react";
import { useTranslation } from "react-i18next";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useFormat } from "@/shared/format/useFormat";
import { FormField } from "@/shared/ui/FormField";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { Picker } from "@/shared/ui/Picker";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Textarea } from "@/shared/ui/textarea";
import type { WhatsAppAgent } from "../api/agent";
import { actionKinds, type AgentDraft, type AgentInbox, type EditableInboxLimits } from "../lib/agentDraft";
import { actionLabels } from "../lib/agentLabels";
import { AgentInboxPicker } from "./AgentInboxPicker";

const platform = validationConstraints.UpdatePlatformAssistantSettingsHttpRequest;
const limits = [
  { name: "maxReplyLength", maximum: "maxReplyLength", label: "assistant.limits.replyLength", unit: "assistant.limits.characters" },
  { name: "repliesPerDay", maximum: "maxRepliesPerDay", label: "assistant.limits.replies", unit: "assistant.limits.replyUnit" },
  { name: "formOffersPerDay", maximum: "maxFormOffersPerDay", label: "assistant.limits.offers", unit: "assistant.limits.offerUnit" },
] as const;

export function AgentLimitFields({ value, maximums, onChange }: {
  value: AgentDraft["limits"]; maximums: WhatsAppAgent["maximums"]; onChange: (limits: AgentDraft["limits"]) => void;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const [inbox, setInbox] = useState<AgentInbox>("customers");
  const selected = value[inbox];
  const change = (patch: Partial<EditableInboxLimits>) => onChange({ ...value, [inbox]: { ...selected, ...patch } });
  const reoffer = selected.reofferDeclinedAfterDays;
  return <>
    <div className="max-w-xs"><AgentInboxPicker inbox={inbox} onChange={setInbox} /></div>
    <Section title={t("assistant.limits.restrictions")} phone="inset"><div className="@container"><SectionFields className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
      <FormField label={t("assistant.limits.restrictedTopics")}>
        <Textarea value={selected.restrictedTopics ?? ""} onChange={(event) => change({ restrictedTopics: event.target.value || null })} />
      </FormField>
      <FormField label={t("assistant.limits.forbiddenPromises")}>
        <Textarea value={selected.forbiddenPromises ?? ""} onChange={(event) => change({ forbiddenPromises: event.target.value || null })} />
      </FormField>
    </SectionFields></div></Section>
    <Section title={t("assistant.limits.title")} phone="inset"><div className="@container"><SectionFields className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
      {limits.map(({ name, maximum, label, unit }) => {
        const max = maximums?.[maximum] ?? platform[maximum].maximum;
        const current = selected[name];
        const range = { min: format.formatQuantity(platform[maximum].minimum), max: format.formatQuantity(max) };
        return <FormField key={name} label={t(label)} required help={t("assistant.limits.range", range)}
          error={current != null && (!Number.isInteger(current) || current < platform[maximum].minimum || current > max) ? t("assistant.limits.range", range) : undefined}>
          <NumberField key={inbox} value={current} unit={t(unit)} onChange={(next) => change({ [name]: next })} />
        </FormField>;
      })}
      <FormField label={t("assistant.limits.reoffer")}>
        <Picker value={reoffer == null ? "never" : "days"} options={[
          { value: "never", label: t("assistant.limits.never") }, { value: "days", label: t("assistant.limits.afterDays") },
        ]} onChange={(next) => { if (next) change({ reofferDeclinedAfterDays: next === "never" ? null : reoffer ?? 1 }); }} />
      </FormField>
      {reoffer != null ? <FormField label={t("assistant.limits.days")} required>
        <NumberField key={inbox} value={reoffer || null} onChange={(next) => change({ reofferDeclinedAfterDays: next ?? 0 })} />
      </FormField> : null}
      <div className="@xl:col-span-2"><FormField label={t("assistant.limits.actions")}>
        <Picker multiple value={selected.allowedActions ?? actionKinds} options={actionKinds.map((kind) => ({ value: kind, label: t(actionLabels[kind]) }))}
          onChange={(actions) => change({ allowedActions: actionKinds.filter((kind) => actions.includes(kind)) })} />
      </FormField></div>
    </SectionFields></div></Section>
  </>;
}
