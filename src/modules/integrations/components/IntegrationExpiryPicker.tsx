import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { utcAfterDays } from "@/shared/time/serverClock";
import { FormField } from "@/shared/ui/FormField";
import { Picker } from "@/shared/ui/Picker";
import { expirationPeriods } from "../lib/credentialForm";

export function IntegrationExpiryPicker({ value, onChange, disabled, error }: {
  value: (typeof expirationPeriods)[number];
  onChange: (value: (typeof expirationPeriods)[number]) => void;
  disabled?: boolean;
  error?: string;
}) {
  const { t } = useTranslation("integrations");
  const format = useFormat();
  return <FormField label={t("form.expiration")} required help={t("form.expirationHelp")} error={error}>
    <Picker value={String(value)} disabled={disabled} onChange={(next) => {
      const days = expirationPeriods.find((period) => String(period) === next);
      if (days !== undefined) onChange(days);
    }} options={expirationPeriods.map((days) => ({ value: String(days),
      label: t("form.days", { days: format.formatInteger(days) }),
      description: t("form.expiresOn", { date: format.formatDate(utcAfterDays(days)) }) }))} />
  </FormField>;
}
