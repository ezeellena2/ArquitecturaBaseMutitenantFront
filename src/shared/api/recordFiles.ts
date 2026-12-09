import { api } from "./httpClient";

export const organizationFormPath = (id: string) => `/api/organization/forms/${encodeURIComponent(id)}`;
export const formRecordsPath = (id: string) => `${organizationFormPath(id)}/records`;
export const formRecordPath = (id: string, recordId: string) => `${formRecordsPath(id)}/${encodeURIComponent(recordId)}`;

/** La planilla y la tarjeta del chat leen el mismo archivo con el permiso de la respuesta. */
export function fetchFormRecordFile(
  id: string,
  recordId: string,
  fileId: string,
  variant: "thumbnail" | "content",
  signal?: AbortSignal,
): Promise<Response> {
  return api.response(`${formRecordPath(id, recordId)}/files/${encodeURIComponent(fileId)}/${variant}`, {
    method: "GET", signal, cache: "no-store",
    headers: { Accept: variant === "thumbnail" ? "image/jpeg" : "*/*" },
  });
}
