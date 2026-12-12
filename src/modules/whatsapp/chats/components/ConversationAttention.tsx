import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import type { WhatsAppConversationRowResponse } from "../../api/types";

export function NeedsPersonLabel() {
  const { t } = useTranslation("whatsapp");
  return <span className="inline-flex w-fit items-center rounded-full bg-[var(--alerta-t)] px-2 py-0.5 text-xs font-medium text-[var(--alerta-tx)]">
    {t("chats.attention.needsPerson")}
  </span>;
}

export function ConversationAttentionNotice({ needsPerson }: { needsPerson: NonNullable<WhatsAppConversationRowResponse["needsPerson"]> }) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  let reason: string;
  switch (needsPerson.reason) {
    case "DailyReplyLimit":
      reason = needsPerson.limit != null && !format.isLoading
        ? t("chats.attention.reasons.dailyRepliesCount", { amount: format.formatInteger(needsPerson.limit) })
        : t("chats.attention.reasons.dailyReplies");
      break;
    case "DailyOfferLimit":
      reason = t("chats.attention.reasons.dailyOffers");
      break;
    case "MonthlyLimit":
      reason = t("chats.attention.reasons.monthly");
      break;
    case "AudioTranscriptionFailed":
      reason = t("chats.attention.reasons.audio");
      break;
    case "AssistantFailed":
      reason = t("chats.attention.reasons.failed");
      break;
    default:
      reason = t("chats.attention.reasons.handoff");
  }
  return <p role="status" className="mx-3 mt-2 shrink-0 rounded-md bg-[var(--s2)] px-3 py-2 text-center text-sm text-[var(--t2)]">
    {reason}
  </p>;
}
