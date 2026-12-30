// V3F-Grabacion. La barra vive en el marco y los selectores en el borrador. No conservan archivos ni permisos.
import { Camera, Circle, Image, Monitor, Square, Video } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { formatCountdown } from "@/shared/format/countdown";
import { useCountdown } from "@/shared/hooks/useCountdown";
import { monotonicNow } from "@/shared/time/serverClock";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { FormError } from "@/shared/ui/FormError";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/shared/ui/Sheet";
import type { RecordingState } from "../lib/screenRecording";

type Choose = (source: "camera" | "gallery" | "file") => void;

function RecordingNotice({ onStart }: { onStart: () => void }) {
  const { t } = useTranslation("helpdeskRequests");
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  return <>
    <Button type="button" variant="outline" onClick={event => setTrigger(event.currentTarget)}>
      <Monitor />{t("recording.screen")}
    </Button>
    <ConfirmDialog open={!!trigger} returnFocusTo={trigger} onOpenChange={open => { if (!open) setTrigger(null); }}
      title={t("recording.screen")} description={t("recording.notice")}
      confirmLabel={t("recording.start")} onConfirm={onStart} />
  </>;
}

function PhoneVideo({ onChoose }: { onChoose: Choose }) {
  const { t } = useTranslation("helpdeskRequests");
  const [open, setOpen] = useState(false);
  function choose(source: "camera" | "gallery") {
    setOpen(false);
    onChoose(source);
  }
  return <Sheet open={open} onOpenChange={setOpen}>
    <SheetTrigger asChild>
      <Button type="button" variant="outline"><Video />{t("recording.attach")}</Button>
    </SheetTrigger>
    <SheetContent aria-describedby={undefined}>
      <SheetHeader><SheetTitle>{t("recording.attach")}</SheetTitle></SheetHeader>
      <div className="grid gap-2 p-4">
        <Button type="button" variant="outline" size="lg" onClick={() => choose("camera")}>
          <Camera />{t("recording.camera")}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={() => choose("gallery")}>
          <Image />{t("recording.gallery")}
        </Button>
      </div>
    </SheetContent>
  </Sheet>;
}

interface RecordingActionsProps {
  state: RecordingState;
  onStart?: () => void;
  onChoose?: Choose;
}

export function RecordingActions({ state: { phase }, onStart, onChoose }: RecordingActionsProps) {
  const { t } = useTranslation("helpdeskRequests");
  const { phone } = useAppChrome();
  if (phase === "requesting" || phase === "recording" || phase === "stopping"
    || phase === "ready" || phase === "discarded") return null;
  if (phase === "unavailable") return <FormError tone="info" message={t("recording.unavailable")} />;
  const start = !phone && phase !== "unsupported" && onStart;
  return <>
    {phase !== "idle" && <FormError tone="warning" message={t(`recording.${phase}`)} />}
    {(start || onChoose) && <div className="flex flex-wrap gap-2">
      {start && <RecordingNotice onStart={start} />}
      {onChoose && (phone ? <PhoneVideo onChoose={onChoose} /> :
        <Button type="button" variant="outline" onClick={() => onChoose("file")}><Video />{t("recording.attach")}</Button>)}
    </div>}
  </>;
}

function Elapsed({ startedAt, durationMs }: Extract<RecordingState, { phase: "recording" }>) {
  const { t } = useTranslation("helpdeskRequests");
  // El marco puede volver a montarse con una captura en curso. Solo el controlador la detiene.
  const limit = Math.ceil(durationMs / 1000);
  const remaining = Math.max(0, startedAt + durationMs - monotonicNow()) / 1000;
  const { seconds } = useCountdown(remaining);
  const elapsed = Math.max(0, limit - Math.ceil(seconds));
  return <span role="timer" aria-label={t("recording.time")} className="tabular-nums">
    {t("recording.progress", { elapsed: formatCountdown(elapsed).padStart(5, "0"), limit: formatCountdown(limit).padStart(5, "0") })}
  </span>;
}

interface RecordingBarProps {
  state: RecordingState;
  onCancel: () => void;
  onStop: () => void;
}

export function RecordingBar({ state, onCancel, onStop }: RecordingBarProps) {
  const { t } = useTranslation(["helpdeskRequests", "common"]);
  if (state.phase === "stopping") return <p role="status">{t("recording.stopping")}</p>;
  if (state.phase !== "recording" && state.phase !== "requesting") return null;
  return <div className="sticky top-0 z-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-[var(--borde)] bg-[var(--superficie)] px-3 py-2 text-sm font-semibold text-[var(--t1)]">
    {state.phase === "recording" ? <>
      <span role="status" className="inline-flex items-center gap-2">
        <Circle aria-hidden="true" className="size-2 fill-current text-[var(--peligro)]" />{t("recording.active")}
      </span>
      <Elapsed key={state.startedAt} {...state} />
      <Button type="button" variant="danger" onClick={onStop}><Square />{t("recording.stop")}</Button>
    </> : <>
      <span role="status">{t("recording.requesting")}</span>
      <Button type="button" variant="outline" onClick={onCancel}>{t("common:actions.cancel")}</Button>
    </>}
  </div>;
}
