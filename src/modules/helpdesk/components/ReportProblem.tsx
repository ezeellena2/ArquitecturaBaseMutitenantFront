import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { matchAssistantScreen } from "@/shared/assistant-context/matchScreen";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import type { ModuleErrorProps } from "@/shared/modules/types";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/shared/ui/Sheet";
import { SidePanel } from "@/shared/ui/SidePanel";
import { toastSuccess } from "@/shared/ui/sonner";
import { RequestForm } from "./RequestForm";

/** Solo viajan el nombre y la plantilla registrados. Nunca la dirección real, sus identificadores ni su consulta. */
export function ReportProblem({ traceId, returnFocus, onClose }: ModuleErrorProps) {
  const { t, i18n } = useTranslation(["helpdesk", "helpdeskNew"]);
  const { pathname, search } = useLocation();
  const phone = useMediaQuery("(max-width: 767px)");
  const screen = matchAssistantScreen("business", pathname, search)?.screen;
  const title = traceId ? t("report") : t("helpdeskNew:heading");
  const form = <RequestForm reportProblem={Boolean(traceId)} lastTraceId={traceId}
    screen={screen?.texts[i18n.language.startsWith("en") ? "en" : "es"].name}
    screenPath={screen?.route.split("?")[0]} onCancel={onClose}
    onCreated={() => { onClose(); toastSuccess(t("created")); }} />;
  if (!phone) return <SidePanel open label={title} title={title} onClose={onClose}
    returnFocusTo={() => returnFocus}>{form}</SidePanel>;
  return <Sheet open onOpenChange={open => { if (!open) onClose(); }}>
    <SheetContent aria-describedby={undefined} className="inset-0 flex h-dvh max-h-dvh w-full max-w-none flex-col rounded-none"
      onCloseAutoFocus={event => {
        if (returnFocus?.isConnected) { event.preventDefault(); returnFocus.focus({ preventScroll: true }); }
      }}>
      <SheetHeader><SheetTitle>{title}</SheetTitle></SheetHeader>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">{form}</div>
    </SheetContent>
  </Sheet>;
}
