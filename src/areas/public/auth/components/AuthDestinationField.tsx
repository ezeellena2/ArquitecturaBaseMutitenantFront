import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { useLoginChannels } from "@/shared/account/useLoginChannels";
import type { PhoneDraft } from "@/shared/api/types";
import { FormField } from "@/shared/ui/FormField";
import { EmailField } from "@/shared/ui/fields/EmailField";
import { PhoneField } from "@/shared/ui/fields/PhoneField";
import { MailIcon, WhatsAppIcon } from "@/shared/ui/icons";

interface AuthDestinationFieldProps {
  channel: "email" | "phone";
  onChannelChange: (channel: "email" | "phone") => void;
  email: string;
  onEmailChange: (email: string) => void;
  phone: PhoneDraft | null;
  phoneUsage: "mobile" | "whatsapp";
  onPhoneChange: (phone: PhoneDraft | null) => void;
  error?: string;
  emailLabel?: string;
  phoneLabel?: string;
}

/** Selector de los tableros Ingreso y Registro; las capacidades las decide la API. */
export function AuthDestinationField({ channel, onChannelChange, email, onEmailChange, phone, phoneUsage, onPhoneChange, error, emailLabel, phoneLabel }: AuthDestinationFieldProps) {
  const { t } = useTranslation("auth");
  const channels = useLoginChannels();
  const hasWhatsApp = channels.data?.channels.some((item) => item.key === "whatsapp") === true;
  useEffect(() => {
    if (!channels.isPending && !hasWhatsApp && channel === "phone") onChannelChange("email");
  }, [channels.isPending, hasWhatsApp, channel, onChannelChange]);
  const showPhone = hasWhatsApp && channel === "phone";
  const Icon = showPhone ? MailIcon : WhatsAppIcon;
  const switchChannel = hasWhatsApp ? (
    <button type="button"
      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md text-[0.8125rem] font-semibold text-[var(--marca)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]"
      onClick={() => onChannelChange(showPhone ? "email" : "phone")}>
      <Icon className="size-4" aria-hidden="true" />
      {t(showPhone ? "login.useEmail" : "login.useWhatsApp")}
    </button>
  ) : null;
  return <FormField label={showPhone ? phoneLabel ?? t("login.phoneLabel") : emailLabel ?? t("login.emailLabel")}
    aside={switchChannel} variant="auth" error={error}>
    {showPhone
      ? <PhoneField usage={phoneUsage} value={phone} onChange={onPhoneChange} variant="auth" />
      : <EmailField value={email} onChange={(value) => onEmailChange(value ?? "")} />}
  </FormField>;
}
