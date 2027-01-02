import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import type { ModuleErrorProps } from "@/shared/modules/types";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/shared/ui/Sheet";
import { SidePanel } from "@/shared/ui/SidePanel";
import { toastSuccess } from "@/shared/ui/sonner";
import { RequestForm, type RecordingHost, type RequestRecording } from "./RequestForm";
import { useRequestScreen } from "./useRequestScreen";

/** Solo viajan el nombre y la plantilla registrados. Nunca la dirección real, sus identificadores ni su consulta. */
export function ReportProblem({ traceId, returnFocus, onClose, recording, recordingHost }: ModuleErrorProps & {
  recording?: RequestRecording; recordingHost?: RecordingHost;
}) {
  const { t } = useTranslation(["helpdesk", "helpdeskNew"]);
  const { pathname, search } = useLocation();
  const { phone } = useAppChrome();
  // El panel conserva la plantilla de origen, nunca la dirección que se visita durante la grabación.
  const [origin] = useState({ pathname, search });
  const screen = useRequestScreen(recording || recordingHost ? origin : { pathname, search });
  const title = traceId ? t("report") : t("helpdeskNew:heading");

  function renderPanel(form: ReactNode) {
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

  return <RequestForm recording={recording} recordingHost={recordingHost} renderPanel={renderPanel} reportProblem={Boolean(traceId)} lastTraceId={traceId}
    {...screen} onCancel={onClose}
    onCreated={() => { onClose(); toastSuccess(t("created")); }} />;
}
