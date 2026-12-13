
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { NumberText } from "@/shared/ui/format/NumberText";
import { FormField } from "@/shared/ui/FormField";
import { Picker, type PickerOption } from "@/shared/ui/Picker";
import { fetchWhatsAppAgent, whatsAppAgentOptions, whatsAppAgentQueryKey, type WhatsAppAgentListItem } from "../../assistant/api/agent";

const principal = "principal";

export function TeamAssistantPicker({ tenantId, value, assigned, onChange, error }: {
  tenantId: string; value: string | null; assigned?: { id: string; name: string }; onChange: (value: string | null) => void; error?: string;
}) {
  const { t } = useTranslation("whatsapp");
  const { formatList } = useFormat();
  const options = useResourceOptions(whatsAppAgentOptions(tenantId));
  const primary = options.knownItems.find(({ isPrimary }) => isPrimary);
  const label = t("teams.assistant.label");
  // WA-Equipo-Asistente: debajo del nombre, en qué equipos contesta, como en la lista de asistentes («Soporte y Ventas +2»).
  const answersIn = (agent: WhatsAppAgentListItem) => {
    const teams = formatList(agent.teams.map(({ name }) => name));
    if (!teams) return undefined;
    const more = agent.teamCount - agent.teams.length;
    return <>{t("teams.assistant.answersIn", { teams })}{more > 0 ? <>{" +"}<NumberText value={more} /></> : null}</>;
  };
  const mapOption = (agent: WhatsAppAgentListItem): PickerOption => ({
    value: agent.id, label: agent.name, description: answersIn(agent),
    disabledReason: agent.isActive ? undefined : t("teams.assistant.disabled"),
  });
  const chosen = options.knownItems.find(({ id }) => id === value);
  // El elegido puede estar fuera de las páginas cargadas: su ficha dice si está de baja, sin leer todas las opciones.
  const outside = useQuery({
    queryKey: whatsAppAgentQueryKey(tenantId, value ?? ""), queryFn: ({ signal }) => fetchWhatsAppAgent(value ?? "", signal),
    enabled: Boolean(value) && !chosen && !options.isPending, meta: { silent: true },
  });
  const current = chosen ?? (value && outside.data?.id === value ? outside.data : undefined);
  const selected = chosen ? mapOption(chosen)
    : assigned ? { value: assigned.id, label: assigned.name } : undefined;
  return <FormField label={label} error={error}
    help={t(current && !current.isActive ? "teams.assistant.inactiveFallback" : "teams.assistant.help")}>
    <Picker value={value ?? principal} first={{ value: principal, label: t("teams.assistant.primary"), description: primary?.name }}
      remote={options.remote} options={options.items.filter(({ isPrimary }) => !isPrimary).map(mapOption)}
      selectedOptions={selected ? [selected] : undefined}
      disabledReason={options.allCount === 1 && !value ? t("teams.assistant.onlyPrimary") : undefined}
      onChange={(id) => onChange(id === principal ? null : id)} />
  </FormField>;
}
