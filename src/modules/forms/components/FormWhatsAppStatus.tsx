import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useFormat, type FormatState } from "@/shared/format/useFormat";
import type { StatusTone } from "@/shared/format/statusTones";
import { InfoTip } from "@/shared/ui/InfoTip";
import { StatusDot } from "@/shared/ui/StatusDot";
import type { FormSummaryResponse } from "../api/types";
import { isFormDeactivated } from "../lib/formLifecycle";

interface WhatsAppStatusView {
  readonly tone: StatusTone;
  readonly label: string;
  readonly help?: string;
}

/** Lo que el estado «En WhatsApp» lee de una fila o de la ficha; la baja y su retiro (E17), solo la fila del listado. */
type WhatsAppStatusForm = Pick<FormSummaryResponse, "status" | "activeVersionNumber" | "publication">
  & Partial<Pick<FormSummaryResponse, "deactivatedAtUtc" | "openSends" | "retirement">>;

/**
 * La (i) de «De baja · versión 2» en el listado (FRM-Formularios-17 y M-FRM-Formularios-17): qué pasa con sus Flows en
 * WhatsApp, en una frase. Sin retiro (nunca hubo un Flow), sin (i).
 */
function retirementHelp(form: WhatsAppStatusForm, t: TFunction, format: Pick<FormatState, "formatInteger" | "formatDateTime">): string | undefined {
  const retirement = form.retirement;
  if (!retirement) return undefined;
  switch (retirement.state) {
    case "Pending": {
      const openSends = form.openSends ?? 0;
      return openSends > 0
        ? t("forms:forms.status.retirement.pending", { count: openSends, n: format.formatInteger(openSends) })
        : t("forms:forms.status.retirement.pendingNow");
    }
    case "Deprecated":
      return retirement.deprecatedAtUtc
        ? t("forms:forms.status.retirement.deprecatedAt", { at: format.formatDateTime(retirement.deprecatedAtUtc) })
        : t("forms:forms.status.retirement.deprecated");
    case "Uncertain":
      return t("forms:forms.status.retirement.uncertain");
    case "NeedsAttention":
      return t("forms:forms.status.retirement.needsAttention");
  }
}

function describeFormWhatsAppStatus(
  form: WhatsAppStatusForm,
  editor: boolean,
  t: TFunction,
  format: Pick<FormatState, "formatInteger" | "formatDateTime">,
): WhatsAppStatusView {
  const { formatInteger } = format;
  const pub = form.publication;
  const deactivated = isFormDeactivated(form);
  if (pub && pub.state !== "Published") {
    const version = formatInteger(pub.versionNumber);
    if (pub.state === "Failed") {
      if (editor) {
        return {
          tone: "danger",
          label: t("forms:forms.status.failedVersion", { n: version }),
        };
      }
      return {
        tone: "danger",
        label: t("forms:forms.status.failed"),
        // Reactivar que no salió deja el formulario de baja (E17): su versión anterior no sigue activa en WhatsApp.
        help: form.activeVersionNumber != null && !deactivated
          ? t("forms:forms.status.activeVersionStillPublished", { n: formatInteger(form.activeVersionNumber) })
          : undefined,
      };
    }
    if (pub.state === "Unconfirmed") {
      return { tone: "warning", label: t("forms:forms.status.unconfirmedVersion", { n: version }) };
    }
    if (pub.state === "NeedsReview") {
      return {
        tone: editor ? "danger" : "warning",
        label: t("forms:forms.status.needsReviewVersion", { n: version }),
      };
    }
    // Tablero FRM-Formularios y FRM-Editor: mientras se publica, ámbar (atención), como «Sin confirmar».
    return { tone: "warning", label: t("forms:forms.status.publishingVersion", { n: version }) };
  }
  // E17 (FRM-Formularios-17): dado de baja, en gris, con la versión que conserva; mientras se reactiva manda la publicación.
  if (deactivated) {
    return {
      tone: "neutral",
      label: t("forms:forms.status.deactivatedVersion", { n: formatInteger(form.activeVersionNumber ?? pub?.versionNumber ?? 1) }),
      help: editor ? undefined : retirementHelp(form, t, format),
    };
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
  editor = false,
  action,
}: {
  form: WhatsAppStatusForm;
  phone?: boolean;
  editor?: boolean;
  action?: ReactNode;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const status = describeFormWhatsAppStatus(form, editor, t, format);
  if (phone) {
    return action ? (
      <span className="inline-flex items-center gap-1">
        <span>{status.label}</span>
        {action}
      </span>
    ) : (
      <span>{status.label}</span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <StatusDot tone={status.tone} label={status.label} />
      {status.help ? <InfoTip standalone text={status.help} title={status.help} /> : null}
      {action}
    </span>
  );
}
