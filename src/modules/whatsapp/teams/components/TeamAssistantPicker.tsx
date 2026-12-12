
import { useTranslation } from "react-i18next";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { FormField } from "@/shared/ui/FormField";
import { Picker, type PickerOption } from "@/shared/ui/Picker";
import { whatsAppAgentOptions, type WhatsAppAgentListItem } from "../../assistant/api/agent";

const principal = "principal";

export function TeamAssistantPicker({ tenantId, value, assigned, onChange, error }: {
  tenantId: string; value: string | null; assigned?: { id: string; name: string }; onChange: (value: string | null) => void; error?: string;
}) {
  const { t } = useTranslation("whatsapp");
  const options = useResourceOptions(whatsAppAgentOptions(tenantId));
  const primary = options.knownItems.find(({ isPrimary }) => isPrimary);
  const label = t("teams.assistant.label");
  const mapOption = (agent: WhatsAppAgentListItem): PickerOption => ({
    value: agent.id, label: agent.name,
    disabledReason: agent.isActive ? undefined : t("teams.assistant.disabled"),
  });
  const chosen = options.knownItems.find(({ id }) => id === value);
  const selected = chosen ? mapOption(chosen)
    : assigned ? { value: assigned.id, label: assigned.name } : undefined;
  return <FormField label={label} error={error}
    help={t(chosen && !chosen.isActive ? "teams.assistant.inactiveFallback" : "teams.assistant.help")}>
    <Picker value={value ?? principal} first={{ value: principal, label: t("teams.assistant.primary"), description: primary?.name }}
      remote={options.remote} options={options.items.filter(({ isPrimary }) => !isPrimary).map(mapOption)}
      selectedOptions={selected ? [selected] : undefined}
      disabledReason={options.allCount === 1 && !value ? t("teams.assistant.onlyPrimary") : undefined}
      onChange={(id) => onChange(id === principal ? null : id)} />
  </FormField>;
}
