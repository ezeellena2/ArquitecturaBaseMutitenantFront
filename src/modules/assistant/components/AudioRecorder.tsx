import { Mic, X } from "lucide-react";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { createRequestUuid } from "@/shared/api/requestUuid";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { formatCountdown } from "@/shared/format/countdown";
import { monotonicNow } from "@/shared/time/serverClock";
import { Button } from "@/shared/ui/button";
import { Spinner } from "@/shared/ui/Spinner";
import { fetchAssistantAudio, uploadAssistantAudio } from "../api/audio";
import type { DraftAudio } from "../lib/audioRecording";

type Phase = "idle" | "permission" | "recording" | "finishing" | "transcribing";

export function AudioRecorder({ mimeType, maxBytes, disabled, onReady, onError, onBusyChange, onStart }: {
  mimeType: string; maxBytes: number; disabled: boolean;
  onReady: (audio: DraftAudio) => void; onError: (message: string | null) => void;
  onBusyChange?: (busy: boolean) => void;
  onStart?: () => void;
}) {
  const { t } = useTranslation(["assistant", "errors"]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const focusedButton = useRef<HTMLButtonElement | null>(null);
  const restoreFocus = useRef(false);
  const startedAt = useRef(0);
  const owner = useRef<AbortController | null>(null);
  const microphone = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const upload = useIdempotentMutation(({ id, file, signal }: { id: string; file: File; signal: AbortSignal }, key) =>
    uploadAssistantAudio(id, file, key, signal), {
    sameOperation: (a, b) => a.id === b.id,
    signal: (attempt) => attempt.signal,
    gcTime: 0, meta: { handlesError: true },
  });
  const release = () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
    microphone.current?.getTracks().forEach((track) => track.stop());
    microphone.current = null;
    recorder.current = null;
  };
  const releaseBusy = useEffectEvent(() => { onBusyChange?.(false); });
  useEffect(() => () => { owner.current?.abort(); release(); releaseBusy(); }, []);
  useLayoutEffect(() => {
    if (!restoreFocus.current) return;
    focusedButton.current?.focus();
    if (phase === "idle") restoreFocus.current = false;
  }, [phase]);
  useEffect(() => {
    if (phase !== "recording") return;
    const timer = setInterval(() => setElapsed(Math.floor((monotonicNow() - startedAt.current) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  function changePhase(next: Phase) {
    setPhase(next);
    onBusyChange?.(next !== "idle");
  }

  function cancel() {
    owner.current?.abort();
    owner.current = null;
    release();
    changePhase("idle");
  }

  async function transcribe(file: File, signal: AbortSignal) {
    changePhase("transcribing");
    const requestId = createRequestUuid();
    try {
      await upload.mutateAsync({ id: requestId, file, signal });
      for (;;) {
        signal.throwIfAborted();
        const status = await fetchAssistantAudio(requestId, signal);
        signal.throwIfAborted();
        if (status.state === "Ready" && status.transcript?.trim()) {
          onReady({ requestId, transcript: status.transcript });
          return;
        }
        if (status.state !== "Pending") {
          onError(status.error || t("assistant:audio.error"));
          return;
        }
        await new Promise<void>((resolve) => setTimeout(resolve, 2000));
      }
    } catch (error) {
      if (!signal.aborted) onError(apiErrorMessage(error, t));
    } finally {
      if (!signal.aborted) { owner.current = null; changePhase("idle"); }
    }
  }

  async function start() {
    if (owner.current || disabled) return;
    const control = new AbortController();
    owner.current = control;
    restoreFocus.current = true;
    setElapsed(0);
    onStart?.();
    changePhase("permission");
    onError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (control.signal.aborted) { stream.getTracks().forEach((track) => track.stop()); return; }
      microphone.current = stream;
      const input = new MediaRecorder(stream, { mimeType });
      recorder.current = input;
      const chunks: Blob[] = [];
      let bytes = 0;
      input.ondataavailable = ({ data }) => {
        if (control.signal.aborted) return;
        bytes += data.size;
        if (bytes > maxBytes) {
          cancel();
          onError(t("assistant:audio.tooLarge"));
          return;
        }
        chunks.push(data);
      };
      input.onerror = () => {
        if (control.signal.aborted) return;
        cancel();
        onError(t("assistant:audio.error"));
      };
      input.onstop = () => {
        if (control.signal.aborted) return;
        release();
        if (!bytes) { cancel(); onError(t("assistant:audio.error")); return; }
        const extension = mimeType === "audio/mp4" ? "m4a" : "webm";
        void transcribe(new File(chunks, `audio.${extension}`, { type: mimeType }), control.signal);
      };
      input.start(250);
      startedAt.current = monotonicNow();
      changePhase("recording");
    } catch {
      if (control.signal.aborted) return;
      cancel();
      onError(t("assistant:audio.microphoneError"));
    }
  }

  if (phase === "recording") return <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 rounded-xl bg-[var(--marca-t)] py-1.5 pr-1.5 pl-3">
    <span role="timer" className="flex min-h-8 flex-1 items-center gap-2 text-sm font-medium whitespace-nowrap tabular-nums">
      <Mic aria-hidden="true" className="size-4.5 shrink-0 text-[var(--marca-tx)] max-md:hidden" />
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-[var(--peligro)]" />
      {t("assistant:audio.recording", { duration: formatCountdown(elapsed) })}
    </span>
    <div className="ml-auto flex gap-2">
      <Button type="button" variant="outline" size="sm" className="max-md:min-h-11" onClick={cancel}>{t("assistant:audio.discard")}</Button>
      <Button ref={focusedButton} type="button" size="sm" className="max-md:min-h-11" onClick={() => {
        changePhase("finishing");
        if (recorder.current?.state === "recording") recorder.current.stop();
      }}>{t("assistant:audio.stop")}</Button>
    </div>
  </div>;
  if (phase !== "idle") {
    const label = t(phase === "transcribing" ? "assistant:audio.cancelTranscription" : "assistant:audio.cancelRecording");
    return <div className="flex min-w-0 flex-1 items-center gap-2">
      <span role="status" className="flex min-w-0 flex-1 items-center gap-2 pl-3 text-sm text-[var(--t2)]">{phase === "permission" ? null
        : <><Spinner decorative className="inline-flex shrink-0 [&>span]:size-3.5" />{t("assistant:audio.transcribing")}</>}</span>
      <Button ref={focusedButton} type="button" variant="icon" size="icon" className="size-10 max-md:size-11" aria-label={label} title={label} onClick={cancel}>
        <X className="size-4" aria-hidden="true" />
      </Button>
    </div>;
  }
  return <Button ref={focusedButton} type="button" variant="icon" size="icon" className="size-10 shrink-0 max-md:size-11" disabled={disabled} aria-label={t("assistant:audio.record")}
    onClick={() => void start()}><Mic className="size-5" aria-hidden="true" /></Button>;
}
