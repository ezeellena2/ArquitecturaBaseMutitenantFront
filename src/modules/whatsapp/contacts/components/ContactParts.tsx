import { useFormat } from "@/shared/format/useFormat";
import { Avatar } from "@/shared/ui/Avatar";
import { DateText } from "@/shared/ui/format/DateText";
import { PhoneIcon } from "@/shared/ui/icons";
import { StatusDetail } from "@/shared/ui/StatusDot";
import type { WhatsAppContactResponse } from "../../api/types";

/** «ML» por Martina López: las dos primeras iniciales del nombre. */
function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0)).join("").toUpperCase();
}

// La identidad sin nombre usa el mismo avatar que las invitaciones por teléfono.
export function ContactAvatar({ name }: { name: string | null | undefined }) {
  if (name) return <Avatar size="row" initials={initials(name)} />;
  return <Avatar size="row" muted initials="" icon={<PhoneIcon className="size-5" />} />;
}

/// Lo que aclara el consentimiento, en su segunda línea: de dónde salió y cuándo cambió («Bot · 12/09/2026»).
export function ConsentOrigin({ contact }: { contact: WhatsAppContactResponse }) {
  const format = useFormat();
  if (!contact.consentSource || !contact.consentChangedAtUtc || format.isLoading) return null;
  return <StatusDetail>{format.formatEnum("WhatsAppConsentSource", contact.consentSource)}{" · "}<DateText value={contact.consentChangedAtUtc} /></StatusDetail>;
}
