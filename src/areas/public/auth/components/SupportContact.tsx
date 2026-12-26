import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { contactQueryKey, fetchContact } from "@/shared/api/contact";

/// A quién escribir con la cuenta suspendida: el correo que cargó Plataforma o, si no hay o no se pudo leer, sin dirección.
export function SupportContact() {
  const { t } = useTranslation("auth");
  const { data, isPending } = useQuery({ queryKey: contactQueryKey, queryFn: ({ signal }) => fetchContact(signal), staleTime: Infinity,
    meta: { silent: true } });
  if (isPending) return null;
  return data?.supportEmail ? t("login.contactSupport", { email: data.supportEmail }) : t("login.contactSupportWithoutEmail");
}
