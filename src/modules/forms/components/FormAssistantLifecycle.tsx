import type { TFunction } from "i18next";
import type { FormatState } from "@/shared/format/useFormat";
import type { DetailGridItem } from "@/shared/ui/DetailGrid";
import { InfoTip } from "@/shared/ui/InfoTip";
import type { FormLifecycleResponse } from "../api/types";

export function formAssistantLifecycleItems(lifecycle: FormLifecycleResponse, t: TFunction, format: FormatState, confirm: boolean): DetailGridItem[] {
  const items: DetailGridItem[] = [];
  if (lifecycle.assistantOffers) {
    const title = t("forms:lifecycle.deactivate.assistant");
    items.push({ key: "assistant", label: confirm ? <span className="inline-flex items-center gap-1">{title}
      <InfoTip text={t("forms:lifecycle.deactivate.assistantHelp")} title={title} /></span> : title,
    value: t(confirm ? "forms:lifecycle.deactivate.assistantStops" : "forms:form.deactivation.assistantStopped") });
  }
  const count = lifecycle.incomingSuggestions ?? 0;
  if (count > 0) {
    const title = t("forms:form.tabs.suggestions");
    items.push({ key: "suggestions", label: confirm ? <span className="inline-flex items-center gap-1">{title}
      <InfoTip text={t("forms:lifecycle.deactivate.suggestionsHelp")} title={title} /></span> : title,
    value: t(confirm ? "forms:lifecycle.deactivate.suggestionsStop" : "forms:form.deactivation.suggestionsStopped",
      { count, n: format.formatInteger(count) }) });
  }
  return items;
}
