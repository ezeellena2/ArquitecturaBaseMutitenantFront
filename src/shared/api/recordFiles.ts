import { api } from "./httpClient";

export const organizationFormsPath = "/api/organization/forms";
export const organizationFormPath = (id: string) => `${organizationFormsPath}/${encodeURIComponent(id)}`;
export type FormRecordScope = "all" | "own";
export const formRecordsPath = (id: string, scope: FormRecordScope = "all") =>
  `${organizationFormPath(id)}/${scope === "own" ? "own-records" : "records"}`;
export const formRecordPath = (id: string, recordId: string, scope?: FormRecordScope) =>
  `${formRecordsPath(id, scope)}/${encodeURIComponent(recordId)}`;

/** La planilla y la tarjeta del chat leen el mismo archivo con el permiso de la respuesta. */
export function fetchFormRecordFile(
  id: string,
  recordId: string,
  fileId: string,
  variant: "thumbnail" | "content",
  signal?: AbortSignal,
  scope?: FormRecordScope,
): Promise<Response> {
  return api.response(`${formRecordPath(id, recordId, scope)}/files/${encodeURIComponent(fileId)}/${variant}`, {
    method: "GET", signal, cache: "no-store",
    headers: { Accept: variant === "thumbnail" ? "image/jpeg" : "*/*" },
  });
}
