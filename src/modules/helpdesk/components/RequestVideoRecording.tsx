/** Adaptador del marco de Soporte. Sin capacidad de video no se ofrece la captura ni se pide permiso. */
import type { ComponentProps } from "react";
import { recordingLimits } from "../lib/screenRecording";
import { videoAccept } from "../lib/videoFile";
import type { RequestRecording } from "./RequestForm";
import type { RequestVideo } from "./RequestVideo";
import { RequestVideoLink, type VideoReceipts } from "./RequestVideoLink";

type Preview = ComponentProps<typeof RequestVideo>;
type Link = (grantId: string | undefined) => void;

interface RecordingOptions extends Omit<RequestRecording, "limits" | "renderVideo"> {
  video?: Preview["limits"] | null;
  allowFiles?: boolean;
  name: string;
  access: AbortSignal;
  transfer: Preview["transfer"];
  canPlay: (mediaType: string) => boolean;
  onGrantChange: Link;
  receipts?: VideoReceipts;
}

export function requestVideoRecording({ video, name, access, transfer, canPlay, onGrantChange, receipts, allowFiles, ...host }: RecordingOptions):
  RequestRecording | undefined {
  if (!video || access.aborted || !Number.isSafeInteger(video.blockBytes) || video.blockBytes <= 0) return;
  const limits = recordingLimits(host.browser, video);
  if (!limits && !allowFiles) return;
  if (!video.mediaTypes.includes("video/mp4") || !canPlay("video/mp4") ||
    !Number.isSafeInteger(video.maxBytes) || video.maxBytes <= 0 ||
    !Number.isSafeInteger(video.maxDurationSeconds) || video.maxDurationSeconds <= 0) return;
  return {
    ...host, accept: allowFiles ? videoAccept(video.mediaTypes) : undefined, access, canRecord: !!limits, limits: limits ?? { durationMs: 0, maxBytes: video.maxBytes },
    renderVideo: (file, remove) => <RequestVideoLink file={file} name={file instanceof File ? file.name : name} limits={video} access={access}
      transfer={transfer} receipts={receipts} onGrantChange={onGrantChange} onRemove={remove} onDiscard={host.onDiscard} />,
  };
}
