/** Usa la sesión del primer montaje autorizado. La selección sigue disponible aunque no haya capturador. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { HelpdeskLimitsResponse } from "../api/types";
import { videoTransfer } from "../api/video";
import type { RecordingHost, RequestRecording } from "./RequestForm";
import { requestVideoRecording } from "./RequestVideoRecording";
import type { VideoReceipts } from "./RequestVideoLink";
import { useVideoScope } from "./useVideoScope";

export function useRequestMedia(limits: HelpdeskLimitsResponse | undefined, host: RecordingHost | undefined, discard: () => void) {
  const { t } = useTranslation("helpdeskNew");
  const [grant, link] = useState<string>();
  const [receipts] = useState<VideoReceipts>(() => new WeakMap());
  const [local] = useState(() => new AbortController().signal);
  const access = useVideoScope(local);
  const [browser] = useState(() => ({ mediaDevices: navigator.mediaDevices, MediaRecorder: window.MediaRecorder }));
  const [playable] = useState(() => !!document.createElement("video").canPlayType("video/mp4"));
  const common = {
    browser: host ? browser : {}, onReturn: () => host?.onCaptureChange(false), onDiscard: host?.onDiscard ?? discard,
    onSwitchOrganization: host?.onSwitchOrganization, onCaptureChange: host?.onCaptureChange,
  };
  const active = access && limits?.storageAvailable && requestVideoRecording({
    ...common, video: limits.video, access, name: t("video.filename"), allowFiles: true,
    transfer: videoTransfer, canPlay: () => playable, onGrantChange: link, receipts,
  });
  const recording: RequestRecording = active || {
    ...common, limits: { durationMs: 0, maxBytes: 0 }, renderVideo: () => null,
  };
  return { recording, available: !!active, grant: active ? grant : undefined };
}
