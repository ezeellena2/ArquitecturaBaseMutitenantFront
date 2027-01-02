/** Vincula un chat con el código que llega a ese número. Lo usan Mi cuenta y el permiso del Asistente por WhatsApp. */
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { AddLoginMethodDialog } from "@/shared/account/AddLoginMethodDialog";
import { linkAccountWhatsAppChat, sendChatLinkCode } from "../api/chats";
import { personalMessagesQueryRoot } from "../api/messages";

export function LinkChatDialog({ linkId, organization, returnFocusTo, onClose }: {
  linkId: string; organization: string; returnFocusTo?: HTMLElement | null; onClose: () => void;
}) {
  const { t } = useTranslation("whatsapp");
  const client = useQueryClient();
  return <AddLoginMethodDialog open returnFocusTo={returnFocusTo} onOpenChange={(open) => { if (!open) onClose(); }} onComplete={onClose} verification={{
    id: linkId, title: t("personal.accountChats.verify.title"),
    description: t("personal.accountChats.verify.hint", { name: organization }),
    successMessage: t("personal.accountChats.verify.success"),
    sendCode: (key) => sendChatLinkCode(linkId, key),
    verifyCode: async (code, key) => {
      await linkAccountWhatsAppChat(linkId, { code }, key);
      void client.invalidateQueries({ queryKey: personalMessagesQueryRoot });
    },
  }} />;
}
