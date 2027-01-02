/** El teléfono permitido, desde cuándo y «Cortar», que corta en el momento. La misma fila en Mi cuenta y en Personal. */
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import { ConsentRow } from "./ConsentRow";

export function AllowedPhoneRow({ ending, allowedAtUtc, pending, disabled, onCut }: {
  ending: string; allowedAtUtc: string; pending: boolean; disabled: boolean; onCut: () => void;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  return <ConsentRow title={t("consent.phone.on", { ending })} detail={format.isLoading ? "" : t("consent.phone.onDetail", { date: format.formatDate(allowedAtUtc) })}>
    <Button type="button" variant="outline" size="sm" aria-label={t("consent.cutEnding", { ending })} pending={pending} pendingLabel={t("consent.cutting")}
      disabled={disabled} onClick={onCut}>{t("consent.cut")}</Button>
  </ConsentRow>;
}
