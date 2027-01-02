/** Lo que se acaba de decidir, para decirlo una vez. Entre la pantalla del permiso y Mi cuenta viaja en el `state` de la navegación. */
import type { TFunction } from "i18next";
import type { FormatState } from "@/shared/format/useFormat";

export type ConsentOutcome = { readonly kind: "allowed"; readonly pendingAtUtc: string | null } | { readonly kind: "cut" };

const outcomeKey = "whatsAppAssistantOutcome";

export const withConsentOutcome = (outcome: ConsentOutcome) => ({ [outcomeKey]: outcome });

/** Lo decidido y lo demás del `state`, que sigue siendo de quien lo puso. */
export function takeConsentOutcome(state: unknown): { readonly outcome: ConsentOutcome | null; readonly rest: unknown } {
  if (typeof state !== "object" || state === null || !(outcomeKey in state)) return { outcome: null, rest: state };
  const { [outcomeKey]: outcome, ...rest } = state as Record<string, unknown>;
  return { outcome: outcome as ConsentOutcome, rest: Object.keys(rest).length ? rest : null };
}

export function outcomeMessage(outcome: ConsentOutcome | null, organization: string, t: TFunction, format: Pick<FormatState, "formatTime" | "isLoading">): string {
  if (!outcome || format.isLoading) return "";
  if (outcome.kind === "cut") return t("whatsapp:consent.done.cut", { organization });
  return outcome.pendingAtUtc ? t("whatsapp:consent.done.answering", { time: format.formatTime(outcome.pendingAtUtc) }) : t("whatsapp:consent.done.allowed");
}
