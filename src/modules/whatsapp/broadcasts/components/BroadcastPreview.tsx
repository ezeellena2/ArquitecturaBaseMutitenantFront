import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { MoneyText } from "@/shared/ui/format/MoneyText";
import type { WhatsAppAudienceKind, WhatsAppBroadcastEstimateResponse } from "../../api/types";
import { countOf } from "../../lib/values";

/// La burbuja del mensaje tal como le llega a cada contacto, con el botón «No recibir más» de toda difusión (tableros
/// WA-Difusion-Nueva y su M-*, .o-burb y .ap-burb).
export function MessageBubble({ text }: { text: string }) {
  const { t } = useTranslation("whatsapp");
  return <div className="max-w-105 justify-self-start rounded-[0.75rem] rounded-tl-[0.25rem] bg-[var(--marca-t)] px-3.5 py-2.5 text-[0.84375rem] leading-[1.5] whitespace-pre-wrap text-[var(--marca-tx)] max-md:text-[0.9375rem]">
    {text}
    <span className="mt-2 block border-t border-[var(--borde)] pt-2 text-center font-semibold">{t("broadcasts.preview.unsubscribe")}</span>
  </div>;
}

/// «48 contactos» con a quiénes y el costo estimado (.o-costo): los dos tal como los manda el back, sin cuentas en el front.
/// El país de la tarifa (CC16) se nombra con el catálogo de referencia, traducido.
export function EstimateSummary({ estimate, kind, tag }: { estimate: WhatsAppBroadcastEstimateResponse; kind: WhatsAppAudienceKind; tag: string }) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const country = format.isLoading || !estimate.country ? undefined : format.referenceData.countries.find((row) => row.code === estimate.country)?.name;
  const costNote = estimate.estimatedCost == null
    ? t("broadcasts.preview.noRateDetail")
    : estimate.isApproximate
      ? (country ? t("broadcasts.preview.costApproxIn", { country }) : t("broadcasts.preview.costApprox"))
      : (country ? t("broadcasts.preview.costIn", { country }) : t("broadcasts.preview.cost"));
  return <div className="flex flex-col gap-2.5" aria-live="polite">
    <div className="flex flex-col leading-[1.35]">
      <strong className="text-[0.9375rem] font-semibold text-[var(--t1)]">{t("broadcasts.contacts", countOf(format, estimate.recipients))}</strong>
      <span className="text-[0.75rem] text-[var(--t3)]">{kind === "Tag" ? t("broadcasts.preview.withTag", { tag }) : t("broadcasts.preview.allAccepting")}</span>
    </div>
    <div className="flex flex-col leading-[1.35]">
      {estimate.estimatedCost != null
        ? <MoneyText value={estimate.estimatedCost} className="text-left text-[0.9375rem] font-semibold text-[var(--t1)]" />
        : <span className="text-left text-[0.9375rem] font-semibold text-[var(--t1)]">{t("broadcasts.preview.noRate")}</span>}
      <span className="text-[0.75rem] text-[var(--t3)]">{costNote}</span>
    </div>
  </div>;
}

/// M-WA-Difusion-Nueva (.ap-fijo .costo): abajo, junto a «Programar», cuántos y cuánto.
export function EstimateLine({ estimate }: { estimate: WhatsAppBroadcastEstimateResponse | undefined }) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const note = estimate?.estimatedCost != null && estimate.isApproximate
    ? t("broadcasts.preview.costApproxShort")
    : t("broadcasts.preview.costShort");
  return <span className="flex flex-col justify-center leading-[1.3]">
    {estimate ? <strong className="wrap-break-word text-[0.9375rem] font-semibold text-[var(--t1)]">
      {t("broadcasts.contacts", countOf(format, estimate.recipients))}{" · "}
      {estimate.estimatedCost != null
        ? <MoneyText value={estimate.estimatedCost} className="text-left" />
        : t("broadcasts.preview.noRate")}
    </strong> : null}
    <span className="text-[0.78125rem] text-[var(--t3)]">{note}</span>
  </span>;
}
