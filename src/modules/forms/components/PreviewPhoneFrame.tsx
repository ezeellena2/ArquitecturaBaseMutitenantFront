import { BatteryFull, Signal, Wifi } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";

/** El marco del dispositivo conserva sus curvas incluso con los controles compactos de escritorio. */
export function PreviewPhoneFrame({ slot, expanded, busy, children }: {
  slot: "form-preview-phone" | "preview-phone";
  expanded?: boolean;
  busy?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  return (
    <div role="group" aria-label={t("forms:catalog.preview.title")} aria-busy={busy} data-slot={slot}
      className={cn(
        "relative mx-auto flex h-[36.25rem] w-full max-w-[18.75rem] flex-col text-[0.78125rem] text-[var(--t1)]",
        expanded && "xl:pointer-fine:h-[clamp(36.25rem,100dvh_-_12rem,58.3333rem)] xl:pointer-fine:max-w-[25rem]",
      )}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <span className="absolute top-[19%] -left-1.5 h-[7%] w-1.5 rounded-l-full bg-[var(--t2)]" />
        <span className="absolute top-[28%] -left-1.5 h-[7%] w-1.5 rounded-l-full bg-[var(--t2)]" />
        <span className="absolute top-1/4 -right-1.5 h-[11%] w-1.5 rounded-r-full bg-[var(--t2)]" />
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[2.125rem]! border-[0.375rem] border-[var(--t1)] bg-[var(--telefono-fondo)] ring-2 ring-[var(--borde2)]">
        <div aria-hidden="true" data-slot="preview-phone-band"
          className="grid h-[2.375rem] shrink-0 grid-cols-[1fr_auto_1fr] items-center px-4">
          <span className="justify-self-center text-[0.75rem] font-semibold tabular-nums">{format.formatTime("09:41:00")}</span>
          <span className="flex h-[1.25rem] w-[4.5rem] items-center justify-end rounded-full bg-[var(--t1)] pr-1.5">
            <span className="size-1.5 rounded-full bg-[var(--t2)] ring-1 ring-[var(--t3)]" />
          </span>
          <span className="flex items-center justify-center gap-1">
            <Signal className="size-3.5" strokeWidth={3} />
            <Wifi className="size-3.5" strokeWidth={2.5} />
            <BatteryFull className="size-4.5" strokeWidth={2.25} />
          </span>
        </div>
        {children}
        <div aria-hidden="true" className="flex shrink-0 justify-center bg-[var(--superficie)] pb-1.5">
          <span className="h-1 w-1/3 rounded-full bg-[var(--t1)]" />
        </div>
      </div>
    </div>
  );
}
