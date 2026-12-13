import type { AssistantStateResponse } from "../api/types";

export type DraftAudio = { requestId: string; transcript: string };
type AudioRecording = NonNullable<AssistantStateResponse["audioRecording"]>;

export function audioRecordingType(capability: AudioRecording | null | undefined): string | undefined {
  if (!capability || !Number.isSafeInteger(capability.maxBytes) || capability.maxBytes <= 0
    || typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) return undefined;
  return capability.mediaTypes.find((type) => MediaRecorder.isTypeSupported(type));
}
