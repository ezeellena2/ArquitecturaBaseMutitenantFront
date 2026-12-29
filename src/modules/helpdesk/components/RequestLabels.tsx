/** Estado, tipo y fecha significan lo mismo en la lista de la organización y en la bandeja de Plataforma. */
import { CalendarDays } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DateTimeField } from "@/shared/ui/fields/DateTimeField";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";
import { StatusDot, type StatusTone } from "@/shared/ui/StatusDot";
import type { HelpdeskRequestStatus, HelpdeskRequestType } from "../api/types";

const tones: Record<HelpdeskRequestStatus, StatusTone> = {
  Received: "pending", InProgress: "warning", Resolved: "success", Deleted: "neutral",
};

export function RequestStatus({ status }: { status: HelpdeskRequestStatus }) {
  const { t } = useTranslation("helpdeskRequests");
  return <StatusDot tone={tones[status]} label={t(`statuses.${status}`)} />;
}

export function RequestType({ type }: { type: HelpdeskRequestType }) {
  const { t } = useTranslation("helpdeskRequests");
  return <>{t(`types.${type}`)}</>;
}

/** El campo común muestra la zona de la persona y entrega un instante UTC para la consulta. */
export function RequestDates({ from, to, onChange }: {
  from?: string | null;
  to?: string | null;
  onChange: (key: "from" | "to", value: string | undefined) => void;
}) {
  const { t } = useTranslation("helpdeskRequests");
  const { phone } = useAppChrome();
  const fields = <div className="grid gap-3 p-4 text-sm text-[var(--t2)]">
    {(["from", "to"] as const).map(key => <label key={key} className="grid gap-1">
      {t(key)}
      <DateTimeField value={(key === "from" ? from : to) ?? null} onChange={value => onChange(key, value ?? undefined)} />
    </label>)}
  </div>;
  return phone ? fields : <Popover>
    <PopoverTrigger asChild>
      <Button type="button" variant="outline"><CalendarDays aria-hidden="true" />{t("date")}</Button>
    </PopoverTrigger>
    <PopoverContent aria-label={t("date")}>{fields}</PopoverContent>
  </Popover>;
}
