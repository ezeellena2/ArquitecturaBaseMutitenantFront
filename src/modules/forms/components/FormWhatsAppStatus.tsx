import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import type { StatusTone } from "@/shared/format/statusTones";
import { InfoTip } from "@/shared/ui/InfoTip";
import { StatusDot } from "@/shared/ui/StatusDot";
import type { FormSummaryResponse } from "../api/types";

interface WhatsAppStatusView {
  readonly tone: StatusTone;
  readonly label: string;
  readonly help?: string;
}

function describeFormWhatsAppStatus(
  form: Pick<FormSummaryResponse, "status" | "activeVersionNumber" | "publication">,
  t: TFunction,
  formatInteger: (value: number) => string,
): WhatsAppStatusView {
  const pub = form.publication;
  if (pub && pub.state !== "Published") {
    const version = formatInteger(pub.versionNumber);
    if (pub.state === "Failed") {
      return {
        tone: "danger",
        label: t("forms:forms.status.failed"),
        help: form.activeVersionNumber != null
          ? t("forms:forms.status.activeVersionStillPublished", { n: formatInteger(form.activeVersionNumber) })
          : undefined,
      };
    }
    if (pub.state === "Unconfirmed") {
      return { tone: "warning", label: t("forms:forms.status.unconfirmedVersion", { n: version }) };
    }
    if (pub.state === "NeedsReview") {
      return { tone: "warning", label: t("forms:forms.status.needsReviewVersion", { n: version }) };
    }
    return { tone: "pending", label: t("forms:forms.status.publishingVersion", { n: version }) };
  }
  if (form.status === "Published" || form.activeVersionNumber != null) {
    const active = formatInteger(form.activeVersionNumber ?? pub?.versionNumber ?? 1);
    return { tone: "success", label: t("forms:forms.status.publishedVersion", { n: active }) };
  }
  return { tone: "neutral", label: t("forms:forms.status.draft") };
}

/** Columna, tarjeta y subtítulo «En WhatsApp» (FRM-Formularios, FRM-Editor y sus M-*): punto + estado en escritorio y tarjetas, solo texto en la barra del teléfono. */
export function FormWhatsAppStatus({
  form,
  phone = false,
}: {
  form: Pick<FormSummaryResponse, "status" | "activeVersionNumber" | "publication">;
  phone?: boolean;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const status = describeFormWhatsAppStatus(form, t, format.formatInteger);
  if (phone) {
    return <span>{status.label}</span>;
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <StatusDot tone={status.tone} label={status.label} />
      {status.help ? <InfoTip standalone text={status.help} title={status.help} /> : null}
    </span>
  );
}
