import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { DateTimeField } from "@/shared/ui/fields/DateTimeField";
import { FormField } from "@/shared/ui/FormField";
import { broadcastWindow } from "../lib/broadcastWindow";

interface WindowProps {
  start: string | null;
  until: string | null;
  hours?: number;
}

export function BroadcastWindowSummary({ start, until, hours }: WindowProps) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const { maximum, end } = broadcastWindow(start, until, hours);
  if (format.isLoading) return null;
  const zone = format.formatTimeZone(format.timeZone);
  if (!maximum || !end) return until ? <>{format.formatDateTime(until)}{" · "}{zone}</> : null;
  return <span className="block text-sm text-[var(--t2)]">
    {t(start ? "broadcasts.window.summary" : "broadcasts.window.immediate", {
      start: start ? format.formatDateTime(start) : "", end: format.formatDateTime(end), max: format.formatDateTime(maximum), zone,
    })}
  </span>;
}

export function BroadcastWindowFields({ start, until, hours, onStart, onUntil, onValidity, startLabel, startError, endError, showErrors = true }: WindowProps & {
  onStart?: (date: string | null) => void;
  onUntil: (date: string | null) => void;
  onValidity: (valid: boolean) => void;
  startLabel: string;
  startError?: string;
  endError?: string;
  showErrors?: boolean;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const { maximum, error } = broadcastWindow(start, until, hours);
  const invalidEnd = showErrors && error === "end"
    ? maximum && !format.isLoading ? t("broadcasts.window.invalid", { max: format.formatDateTime(maximum) }) : t("broadcasts.window.afterStart")
    : undefined;
  return <>
    {onStart && <FormField label={startLabel} required error={startError ?? (showErrors && error === "start" ? t("broadcasts.window.future") : undefined)}>
      <DateTimeField value={start} onChange={onStart} />
    </FormField>}
    <FormField label={t("broadcasts.window.until")} error={endError ?? invalidEnd}>
      <DateTimeField value={until} onChange={onUntil} onValidityChange={onValidity} />
    </FormField>
    <div className="col-span-full space-y-1 text-sm text-[var(--t2)]">
      {(!onStart || start) && !error && <BroadcastWindowSummary start={start} until={until} hours={hours} />}
      <p>{t("broadcasts.window.delivery")}</p>
    </div>
  </>;
}
