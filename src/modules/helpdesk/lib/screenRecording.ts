/** Mantiene una captura local del pedido mientras se navega. Solo el gesto de inicio abre el selector. */
import type { QueryClient } from "@tanstack/react-query";
import type { User } from "oidc-client-ts";
import { requireCurrentProfile, sessionSignal } from "@/auth/sessionScope";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import type { MeResponse } from "@/shared/api/types";
import { monotonicNow } from "@/shared/time/serverClock";
import { requestAccess } from "../access";

type EndReason = "user" | "browser" | "duration" | "size";
// Chrome y Safari graban MP4. Firefox y versiones anteriores solo WebM, que el servidor convierte al mismo MP4.
const recordingTypes = ["video/mp4", "video/webm"] as const;
type Limits = Readonly<{ durationMs: number; maxBytes: number; mimeType?: (typeof recordingTypes)[number] }>;
type Browser = { mediaDevices?: Pick<MediaDevices, "getDisplayMedia">; MediaRecorder?: typeof MediaRecorder };
export type RecordingState =
  | { phase: "idle" | "requesting" | "denied" | "failed" | "tooLarge" | "unsupported" | "unavailable" | "discarded" }
  | { phase: "recording"; startedAt: number; durationMs: number }
  | { phase: "stopping"; reason: EndReason }
  | { phase: "ready"; reason: EndReason; video: Blob };

interface Capture {
  events: AbortController;
  stream?: MediaStream;
  recorder?: MediaRecorder;
  timer?: number;
  reason?: EndReason;
  chunks: Blob[];
  bytes: number;
}

function release(capture: Capture) {
  window.clearTimeout(capture.timer);
  const stream = capture.stream;
  capture.stream = undefined;
  stream?.getTracks().forEach(track => track.stop());
}

function validLimits({ durationMs, maxBytes }: Limits) {
  // El temporizador del navegador admite retardos positivos de hasta 31 bits.
  return Number.isSafeInteger(durationMs) && durationMs > 0 && durationMs <= 0x7fffffff
    && Number.isSafeInteger(maxBytes) && maxBytes > 0;
}

export function recordingLimits(browser: Browser, video: {
  mediaTypes: readonly string[]; maxDurationSeconds: number; maxBytes: number;
}) {
  const mimeType = recordingTypes.find(type => video.mediaTypes.includes(type) && browser.MediaRecorder?.isTypeSupported?.(type));
  if (!mimeType || !browser.mediaDevices?.getDisplayMedia) return;
  const limits = { durationMs: video.maxDurationSeconds * 1000, maxBytes: video.maxBytes, mimeType };
  return Number.isSafeInteger(video.maxDurationSeconds) && validLimits(limits) ? limits : undefined;
}

// Los navegadores pueden agregar parámetros de códec al tipo que se les pidió.
function containerType(type: string) {
  return type.split(";")[0].trim().toLowerCase();
}

export function createScreenRecording(client: QueryClient, profile: User["profile"], browser: Browser,
  changed: (state: RecordingState) => void) {
  const session = sessionSignal();
  let current: Capture | undefined;
  let closed = false;
  let ready = false;

  function authorized() {
    const account = client.getQueryState<MeResponse>(currentUserQueryKey);
    const me = account?.status === "success" ? account.data : undefined;
    if (closed || session.aborted || !me || profile.access !== "business" || !me.activeTenantId
      || me.id !== profile.sub || me.activeTenantId !== profile.tenant_id || requestAccess(me) !== "allowed") return false;
    try { requireCurrentProfile(profile); return true; } catch { return false; }
  }

  function reset(phase: "idle" | "failed" | "denied" | "tooLarge" | "discarded") {
    const capture = current;
    current = undefined;
    ready = false;
    if (capture) {
      capture.events.abort();
      capture.chunks.length = 0;
      release(capture);
      if (capture.recorder && capture.recorder.state !== "inactive") {
        try { capture.recorder.stop(); } catch { /* Las pistas ya se cerraron y los datos se descartaron. */ }
      }
    }
    changed({ phase });
  }

  function dispose() {
    if (closed) return;
    closed = true;
    unsubscribe();
    session.removeEventListener("abort", dispose);
    window.removeEventListener("pagehide", dispose);
    reset("discarded");
  }

  const unsubscribe = client.getQueryCache().subscribe(() => {
    if ((current || ready) && !authorized()) dispose();
  });
  session.addEventListener("abort", dispose, { once: true });
  window.addEventListener("pagehide", dispose, { once: true });

  function stop(reason: EndReason) {
    const capture = current;
    if (!capture?.recorder || capture.reason) return;
    if (!authorized()) return dispose();
    capture.reason = reason;
    release(capture);
    changed({ phase: "stopping", reason });
    try {
      if (capture.recorder.state !== "inactive") capture.recorder.stop();
    } catch { reset("failed"); }
  }

  function record(capture: Capture, recorder: MediaRecorder, track: MediaStreamTrack, limits: Limits) {
    const options = { signal: capture.events.signal };
    capture.recorder = recorder;
    track.addEventListener("ended", () => stop("browser"), options);
    recorder.addEventListener("error", () => reset("failed"), options);
    recorder.addEventListener("dataavailable", ({ data }) => {
      if (!authorized()) return dispose();
      if (!data.size) return;
      if (limits.mimeType && data.type && containerType(data.type) !== limits.mimeType) return reset("failed");
      capture.bytes += data.size;
      if (capture.bytes > limits.maxBytes) return reset("tooLarge");
      capture.chunks.push(data);
      if (capture.bytes === limits.maxBytes) stop("size");
    }, options);
    recorder.addEventListener("stop", () => {
      if (!authorized()) return dispose();
      if (!capture.bytes) return reset("failed");
      const type = recorder.mimeType || capture.chunks[0].type;
      if (limits.mimeType && containerType(type) !== limits.mimeType) return reset("failed");
      capture.events.abort();
      release(capture);
      current = undefined;
      ready = true;
      const video = new Blob(capture.chunks, { type: limits.mimeType ?? type });
      capture.chunks.length = 0;
      changed({ phase: "ready", reason: capture.reason ?? "browser", video });
    }, options);
    // Pedir bloques periódicos permite controlar los bytes sin esperar al final.
    recorder.start(250);
    capture.timer = window.setTimeout(() => stop("duration"), limits.durationMs);
    changed({ phase: "recording", startedAt: monotonicNow(), durationMs: limits.durationMs });
  }

  async function start(limits: Limits) {
    if (closed || current || ready) return;
    if (!authorized()) return dispose();
    if (!validLimits(limits)) return changed({ phase: "unavailable" });
    const { mediaDevices, MediaRecorder } = browser;
    if (!mediaDevices?.getDisplayMedia || !MediaRecorder || (limits.mimeType && !MediaRecorder.isTypeSupported?.(limits.mimeType))) return changed({ phase: "unsupported" });
    const capture: Capture = { events: new AbortController(), chunks: [], bytes: 0 };
    current = capture;
    changed({ phase: "requesting" });
    if (capture !== current) return;
    try {
      const stream = await mediaDevices.getDisplayMedia({ video: true, audio: false });
      capture.stream = stream;
      // El selector nativo puede resolver después de cancelar o de comenzar otra captura.
      if (capture !== current) { release(capture); return; }
      if (!authorized()) return dispose();
      const tracks = stream.getTracks();
      if (tracks.length !== 1 || tracks[0].kind !== "video" || tracks[0].readyState !== "live") return reset("failed");
      const recorder = limits.mimeType ? new MediaRecorder(stream, { mimeType: limits.mimeType }) : new MediaRecorder(stream);
      record(capture, recorder, tracks[0], limits);
    } catch (error) {
      if (capture !== current) return;
      if (!authorized()) return dispose();
      if (!capture.stream && error instanceof DOMException) {
        if (error.name === "NotAllowedError") return reset("denied");
        if (error.name === "AbortError") return reset("idle");
      }
      reset("failed");
    }
  }

  return { start, stop: () => stop("user"), cancel: () => { if (!closed) reset("idle"); }, dispose };
}
