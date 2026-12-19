import { Banner } from "./Banner";
import { Button } from "./button";
import { Mail } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { InvitationDeliveryStatus } from "@/shared/api/types";
import { invitationDeliveryTones } from "@/shared/format/statusTones";
import { useFormat } from "@/shared/format/useFormat";
import type { ResendInvitation } from "@/shared/hooks/useResendInvitation";
import { useAppChrome } from "./app/AppChrome";
import { ConfirmDialog } from "./ConfirmDialog";
import { DetailGrid } from "./DetailGrid";
import { StatusBadge } from "./format/StatusBadge";
import { RotateIcon } from "./icons";
import { InfoTip } from "./InfoTip";
import { Section } from "./Section";

/** Por dónde salió una invitación: el correo o, la de un teléfono, WhatsApp. El porqué de su entrega lo nombra. */
export type InvitationChannel = "email" | "whatsapp";

const channelKey = { email: "Email", whatsapp: "WhatsApp" } as const;

/// La entrega de una invitación (`invitationDelivery`, 0066 §4; tableros Usuarios, Usuario, Empresa, Cuentas y Cuenta-Plat
/// `-Base2`): el punto y la palabra (Pendiente, Enviada, Sin confirmar o No se pudo enviar) y, salvo la enviada, su porqué en
/// la (i), según el canal. Sin invitación pendiente, la raya. `info={false}` la deja sin la (i) donde no se puede tocar: dentro
/// de una tarjeta que abre la ficha, que la muestra con su (i).
export function InvitationDeliveryBadge({ value, channel, info = true }: { value: InvitationDeliveryStatus | null | undefined; channel: InvitationChannel; info?: boolean }) {
  const { t } = useTranslation();
  const format = useFormat();
  const reason = value === "Pending" ? t("invitationDelivery.why.Pending")
    : value === "Uncertain" || value === "Failed" ? t(`invitationDelivery.why.${value}${channelKey[channel]}`) : null;
  if (value == null || !info || !reason) return <StatusBadge tones={invitationDeliveryTones} value={value} />;
  return <span className="inline-flex min-w-0 items-center gap-1">
    <StatusBadge tones={invitationDeliveryTones} value={value} />
    <InfoTip text={reason} title={format.formatEnum(invitationDeliveryTones.enum, value)} />
  </span>;
}

/// La confirmación de reenviar una invitación sin confirmar (tableros `-Base2`, «Reenviar una invitación sin confirmar»), que
/// abre `useResendInvitation`: «¿Reenviar la invitación a …?», con quién revisar (su nombre o «la persona») y el canal que no
/// confirmó el envío. `person` va por `invitationPerson`, así nunca dice el correo ni el teléfono.
export function ResendInvitationDialog({ resend, name, person, channel, pending }: {
  resend: ResendInvitation;
  /** A quién se reenvía, como dice la fila: el nombre, el correo o el teléfono. */
  name: string;
  /** Con quién revisar: el nombre de la persona, si lo tiene (`invitationPerson`). */
  person?: string | null;
  channel: InvitationChannel;
  pending: boolean;
}) {
  const { t } = useTranslation();
  return <ConfirmDialog open={resend.confirming !== null} onOpenChange={(open) => { if (!open) resend.close(); }}
    title={t("invitationDelivery.resend.title", { name })}
    description={t(`invitationDelivery.resend.description${channelKey[channel]}`, { person: person || t("invitationDelivery.resend.thePerson") })}
    confirmLabel={t("invitationDelivery.resend.confirm")} returnFocusTo={resend.confirming?.trigger}
    pending={pending} pendingLabel={t("invitationDelivery.resend.pending")} onConfirm={resend.confirm} />;
}

export interface InvitationDetail { key: string; label: string; value: ReactNode }

/// La caja «Invitación» de una ficha (tableros Usuario-Base2, M-Usuario-Base2, Cuenta-Plat-Base2 y M-Cuenta-Plat-Base2; 291):
/// cada dato con su nombre en `DetailGrid` borde a borde. «Reenviar invitación» va en su encabezado cuando no está en la banda.
export function InvitationSection({ details, resend, stacked, warning }: {
  warning?: string;
  stacked?: boolean;
  details: readonly InvitationDetail[];
  resend?: { onClick: () => void; pending: boolean };
}) {
  const { t } = useTranslation();
  const { phone } = useAppChrome();
  return <Section headingIcon={stacked ? <Mail className="size-4" /> : undefined} title={t("invitationDelivery.box.title")} action={resend && !warning ? { label: t("invitationDelivery.box.resend"), icon: RotateIcon,
    onClick: resend.onClick, pending: resend.pending, pendingLabel: t("invitationDelivery.resend.pending") } : undefined}>
    <DetailGrid layout={stacked ? "stacked" : "table"} className={stacked ? "p-4 xl:grid-cols-4 max-[22.5rem]:grid-cols-1" : undefined} flush phone={phone} items={details.map((detail) => ({
      key: detail.key, compact: stacked, label: detail.label, value: detail.value, valueClassName: "flex flex-wrap items-center gap-1",
    }))} />
    {warning ? <div className="flex flex-col items-start gap-3 px-4 pb-4">
      <Banner tone="warning">{warning}</Banner>
      {resend ? <Button type="button" variant="outline" className="min-h-11" onClick={resend.onClick}
        pending={resend.pending} pendingLabel={t("invitationDelivery.resend.pending")}>{t("invitationDelivery.box.resend")}</Button> : null}
    </div> : null}
  </Section>;
}
