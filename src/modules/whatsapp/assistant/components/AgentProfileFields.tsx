import { useTranslation } from "react-i18next";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Textarea } from "@/shared/ui/textarea";
import { blankProfile, type AgentProfile } from "../lib/agentDraft";

const fields = [
  { name: "presentation", label: "assistant.profile.presentation" },
  { name: "tone", label: "assistant.profile.tone" },
  { name: "scope", label: "assistant.profile.scope" },
  { name: "boundaries", label: "assistant.profile.boundaries" },
  { name: "unknownResponse", label: "assistant.profile.unknownResponse" },
  { name: "handoffMessage", label: "assistant.profile.handoffMessage" },
] as const;

export function AgentProfileFields({ profile, onChange }: { profile: AgentProfile | null; onChange: (value: AgentProfile | null) => void }) {
  const { t } = useTranslation("whatsapp");
  const draft = profile ?? blankProfile;
  function change(name: keyof AgentProfile, value: string) {
    const next = { ...draft, [name]: value };
    onChange(Object.values(next).some((text) => text !== "") ? next : null);
  }
  return <Section title={t("assistant.profile.title")} phone="inset">
    <SectionFields className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="md:col-span-2"><FormField label={t("assistant.profile.name")} required>
        <Input value={draft.name} onChange={(event) => change("name", event.target.value)} />
      </FormField></div>
      {fields.map(({ name, label }) => <FormField key={name} label={t(label)}>
        <Textarea value={draft[name]} onChange={(event) => change(name, event.target.value)} />
      </FormField>)}
    </SectionFields>
  </Section>;
}
