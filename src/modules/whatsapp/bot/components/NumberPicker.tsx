import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { Picker } from "@/shared/ui/Picker";
import type { WhatsAppNumberResponse } from "../../api/types";

/// F098. La portada muestra la terminación. El selector permite distinguir números completos.
export function NumberPicker({ numbers, selected, onSelect }: {
  numbers: readonly WhatsAppNumberResponse[];
  selected: WhatsAppNumberResponse;
  onSelect: (id: string) => void;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const company = (number: WhatsAppNumberResponse) => number.company?.name ?? t("numbers.wholeOrganization");
  return <Picker trigger="button" label={t("bot.number.title")} triggerLabel={t("bot.changeNumber")} value={selected.id}
    onChange={(id) => { if (id !== selected.id) onSelect(id); }}
    options={numbers.map((number) => ({ value: number.id, label: format.formatPhone(number.displayNumber), description: company(number) }))}
    className="h-auto min-h-11 max-w-full shrink-0 px-2 text-[var(--marca-tx)] md:min-h-9" />;
}
