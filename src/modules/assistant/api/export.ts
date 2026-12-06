import { api } from "@/shared/api/httpClient";
import type { AssistantExportQuery, AssistantReportExportFormat } from "@/modules/assistant/api/types";
import { contentDispositionFileName } from "@/shared/lib/saveFile";
import { assistantConversationPath, assistantReportPath, withAssistantQuery } from "./assistant";
import type { AssistantScope } from "./assistant";

export function exportAssistantConversation(scope: AssistantScope, id: string, query: AssistantExportQuery = {}, signal?: AbortSignal): Promise<Response> {
  return api.response(withAssistantQuery(`${assistantConversationPath(scope, id)}/export`, query), {
    method: "GET", signal, cache: "no-store", headers: { Accept: "text/markdown, application/pdf" },
  });
}

const reportAccept: Record<AssistantReportExportFormat, string> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/problem+json, application/json",
  csv: "text/csv, application/problem+json, application/json",
};

/**
 * Descarga el reporte entero (hasta el tope de la descarga) en `.xlsx` o `.csv` como `Blob`, con el nombre que sugiere
 * `Content-Disposition`; como el Excel de la E15, se arma en el momento con los permisos de ahora.
 */
export async function exportAssistantReport(scope: AssistantScope, id: string, format: AssistantReportExportFormat, signal?: AbortSignal): Promise<{ blob: Blob; fileName: string }> {
  const response = await api.response(`${assistantReportPath(scope, id)}/export`, {
    method: "POST", body: JSON.stringify({ format }), signal, cache: "no-store", headers: { Accept: reportAccept[format] },
  });
  const fileName = contentDispositionFileName(response.headers.get("content-disposition"), `reporte.${format}`);
  const blob = await response.blob();
  signal?.throwIfAborted();
  return { blob, fileName };
}
