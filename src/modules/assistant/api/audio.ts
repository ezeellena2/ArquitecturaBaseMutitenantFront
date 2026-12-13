import { api } from "@/shared/api/httpClient";
import type { ApiSchemas } from "@/shared/api/types";

export type AssistantAudioAccepted = ApiSchemas["AssistantAudioAcceptedResponse"];
export type AssistantAudioStatus = ApiSchemas["AssistantAudioStatusResponse"];

const audioPath = "/api/organization/assistant/audio";
const audioRequestPath = (requestId: string) => audioPath + "/" + encodeURIComponent(requestId);

export function uploadAssistantAudio(requestId: string, file: File, key: string, signal?: AbortSignal): Promise<AssistantAudioAccepted> {
  const form = new FormData();
  form.append("requestId", requestId);
  form.append("file", file);
  return api.postForm(audioPath, form, { signal, headers: { "Idempotency-Key": key } });
}

export function fetchAssistantAudio(requestId: string, signal?: AbortSignal): Promise<AssistantAudioStatus> {
  return api.get(audioRequestPath(requestId), { signal, cache: "no-store" });
}

export function fetchAssistantAudioFile(requestId: string, signal?: AbortSignal): Promise<Response> {
  return api.response(audioRequestPath(requestId) + "/file", {
    method: "GET", cache: "no-store", signal, headers: { Accept: "audio/webm, audio/mp4, application/problem+json" },
  });
}
