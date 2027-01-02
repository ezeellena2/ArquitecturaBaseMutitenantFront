/** El teléfono permitido, desde cuándo y «Cortar», que corta en el momento. La misma fila en Mi cuenta y en Personal. */
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import { ConsentRow } from "./ConsentRow";

export function AllowedPhoneRow({ ending, allowedAtUtc, offered, pending, disabled, onCut }: {
  ending: string; allowedAtUtc: string;
  /** Apagado, sigue permitido pero no contesta: solo queda cortarlo. */
  offered: boolean;
  pending: boolean; disabled: boolean; onCut: () => void;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const date = format.isLoading ? "" : format.formatDate(allowedAtUtc);
  return <ConsentRow title={offered ? t("consent.phone.on", { ending }) : t("consent.phone.paused", { ending })}
    detail={!date ? "" : offered ? t("consent.phone.onDetail", { date }) : t("consent.phone.pausedDetail", { date })}>
    <Button type="button" variant="outline" size="sm" aria-label={t("consent.cutEnding", { ending })} pending={pending} pendingLabel={t("consent.cutting")}
      disabled={disabled} onClick={onCut}>{t("consent.cut")}</Button>
  </ConsentRow>;
}
