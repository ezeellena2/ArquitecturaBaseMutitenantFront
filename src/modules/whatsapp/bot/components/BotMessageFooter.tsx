import { useTranslation } from "react-i18next";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DialogFooter } from "@/shared/ui/dialog";

export function BotMessageFooter({ onCancel, isDirty, pending }: {
  onCancel: () => void;
  isDirty: boolean;
  pending: boolean;
}) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const { phone } = useAppChrome();
  return <DialogFooter>
    <Button type="button" variant="outline" onClick={onCancel}>{t("common:actions.cancel")}</Button>
    <Button type="submit" disabled={!isDirty} pending={pending}>{t(phone ? "common:actions.save" : "whatsapp:bot.saveChanges")}</Button>
  </DialogFooter>;
}
