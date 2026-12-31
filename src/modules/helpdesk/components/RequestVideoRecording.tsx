/** Adaptador del marco de Soporte. Sin capacidad de video no se ofrece la captura ni se pide permiso. */
import type { ComponentProps } from "react";
import { recordingLimits } from "../lib/screenRecording";
import type { RequestRecording } from "./RequestForm";
import type { RequestVideo } from "./RequestVideo";
import { RequestVideoLink } from "./RequestVideoLink";

type Preview = ComponentProps<typeof RequestVideo>;
type Link = (grantId: string | undefined) => void;

interface RecordingOptions extends Omit<RequestRecording, "limits" | "renderVideo"> {
  video?: Preview["limits"] | null;
  name: string;
  access: AbortSignal;
  transfer: Preview["transfer"];
  canPlay: (mediaType: string) => boolean;
  onGrantChange: Link;
}

export function requestVideoRecording({ video, name, access, transfer, canPlay, onGrantChange, ...host }: RecordingOptions):
  RequestRecording | undefined {
  if (!video || access.aborted || !Number.isSafeInteger(video.blockBytes) || video.blockBytes <= 0) return;
  const limits = recordingLimits(host.browser, video);
  if (!limits || !canPlay(limits.mimeType)) return;
  return {
    ...host, access, limits,
    renderVideo: (file, remove) => <RequestVideoLink file={file} name={name} limits={video} access={access}
      transfer={transfer} onGrantChange={onGrantChange} onRemove={remove} onDiscard={host.onDiscard} />,
  };
}
