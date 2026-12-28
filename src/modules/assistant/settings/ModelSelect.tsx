import { useTranslation } from "react-i18next";
import type { AssistantModelPriceResponse } from "@/modules/assistant/api/types";
import { useFormat } from "@/shared/format/useFormat";
import type { RemoteOptions } from "@/shared/hooks/useResourceOptions";
import { Picker, type PickerOption } from "@/shared/ui/Picker";

export function ModelSelect({ models, selected, nameless, remote, value, onChange, id, ...aria }: {
  models: readonly AssistantModelPriceResponse[]; selected?: AssistantModelPriceResponse; nameless: string; remote?: RemoteOptions; value: string; onChange: (value: string) => void; id?: string;
  "aria-invalid"?: boolean; "aria-describedby"?: string;
}) {
  const { t } = useTranslation("assistant"); const format = useFormat();
  const saved = selected ?? models.find((model) => model.id === value);
  const optionFor = (model: AssistantModelPriceResponse): PickerOption => ({ value: model.id, label: model.name,
    description: t("settings.modelPrices", { input: format.formatTariff(model.inputPricePerMillion), output: format.formatTariff(model.outputPricePerMillion) }) });
  // Lo guardado que ya no se ofrece va primero, apagado con su motivo: se ve qué hay, pero no se vuelve a elegir.
  return <Picker id={id} {...aria} remote={remote} value={value || null} placeholder={t("settings.selectModel")}
    onChange={(next) => { if (next !== value) onChange(next); }}
    selectedOptions={saved?.isActive ? [optionFor(saved)] : undefined}
    options={[...(value && !saved?.isActive ? [{ value, label: saved ? `${saved.name} · ${t("settings.unavailableModel")}` : nameless, disabledReason: saved ? t("settings.unavailableModel") : nameless }] : []),
      ...models.filter((model) => model.isActive).map(optionFor)]} />;
}
