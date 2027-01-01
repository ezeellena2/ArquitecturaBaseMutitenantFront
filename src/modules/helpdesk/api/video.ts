/** S3. Credenciales del cliente habitual y binarios sin pasar por la serialización JSON. */
import { api } from "@/shared/api/httpClient";
import type { VideoTransfer } from "../lib/requestVideoUpload";
import { requestPath } from "./helpdesk";
import type { VideoGrantResponse, VideoReservation } from "./types";

const videos = "/api/organization/helpdesk/videos";
type Access = Parameters<typeof requestPath>[0];

export const videoTransfer: VideoTransfer = {
  reserve: (input, key, signal) => api.post<VideoGrantResponse>(videos, input satisfies VideoReservation, {
    signal, cache: "no-store", headers: { "Idempotency-Key": key },
  }),
  async put(id, index, part, signal) {
    await api.response(`${videos}/${encodeURIComponent(id)}/blocks/${index}`, {
      signal, cache: "no-store", method: "PUT", body: part, headers: { "Content-Type": "application/octet-stream" },
    });
  },
  complete: (id, signal) => api.post<VideoGrantResponse>(`${videos}/${encodeURIComponent(id)}/complete`, undefined,
    { signal, cache: "no-store" }),
};

export const capturePath = (access: Access, id: string, fileId: string) =>
  `${requestPath(access, id)}/captures/${encodeURIComponent(fileId)}`;

export function authorizeVideo(access: Access, id: string, fileId: string, signal: AbortSignal) {
  return api.post<void>(capturePath(access, id, fileId) + "/playback", undefined, {
    signal, cache: "no-store", credentials: "same-origin",
  });
}
