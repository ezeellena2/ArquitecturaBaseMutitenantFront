/** Pide y descarga la copia personal. La sesión determina la cuenta y el servidor valida el correo confirmado. */
import { ApiError } from "@/shared/api/ApiError";
import { accountPaths } from "@/shared/api/accountContract";
import { api } from "@/shared/api/httpClient";
import type { DataExportResponse, RequestDataExportRequest } from "@/shared/api/types";
import { isUuid } from "@/shared/lib/uuid";

export function requestDataExport(body: RequestDataExportRequest, key: string) {
  return api.post<DataExportResponse>(accountPaths.dataExport, body, { headers: { "Idempotency-Key": key } });
}

/// El enlace del correo identifica un pedido, nunca una URL de descarga ni un nombre de archivo.
export async function fetchDataExport(id: string, signal: AbortSignal): Promise<Blob> {
  if (!isUuid(id)) throw ApiError.client(404, "Identity.DataExport.NotFound");
  const response = await api.response(`${accountPaths.dataExport}/${id}/download`, { signal, cache: "no-store" });
  const type = response.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  if (response.status !== 200 || type !== "application/json") throw ApiError.client(422, "Identity.DataExport.Failed");
  const blob = await response.blob();
  signal.throwIfAborted();
  if (!blob.size) throw ApiError.client(422, "Identity.DataExport.Failed");
  return blob;
}
