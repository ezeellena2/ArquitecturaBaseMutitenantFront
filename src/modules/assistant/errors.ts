/** Decide por el código de cada falla qué dice el Asistente y si ofrece «Reintentar», avisa junto a la caja o se cierra. */
import type { TFunction } from "i18next";
import type { AssistantErrorEventResponse } from "@/modules/assistant/api/types";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";

/// La consulta de un reporte pasó el `statement_timeout` (`ReportQueryErrors.Timeout`): un 503 o el fallo de un turno.
const reportQueryTimeoutCode = "Reports.Query.Timeout";

/// Cada falla del proveedor con su texto (0064 §7), el mismo que el back tiene para cada código (`AssistantTexts`).
const streamTexts: Readonly<Record<string, string>> = {
  "Assistant.Provider.Unavailable": "streamErrors.unavailable",
  "Assistant.Provider.Uncertain": "streamErrors.uncertain",
  "Assistant.Provider.ContextTooLarge": "streamErrors.contextTooLarge",
  "Assistant.Provider.CredentialRejected": "streamErrors.credentialRejected",
  "Assistant.Provider.Limited": "streamErrors.limited",
  "Assistant.Provider.ModelRejected": "streamErrors.modelRejected",
  "Assistant.Provider.Rejected": "streamErrors.rejected",
  "Assistant.Provider.KeyUnreadable": "streamErrors.keyUnreadable",
  "Assistant.Provider.UnsupportedProvider": "streamErrors.unsupportedProvider",
  "Assistant.Provider.PlatformUnavailable": "streamErrors.platformUnavailable",
  // Un reporte que pasó el `statement_timeout`: corta el turno, y la persona tiene que acotar el filtro, no repetirlo igual.
  [reportQueryTimeoutCode]: "streamErrors.reportTimeout",
  // Le sacaron el permiso, o apagaron el módulo, mientras contestaba (IA-02): el back corta y lo que falta no llega.
  "Assistant.Turn.AccessRevoked": "streamErrors.accessRevoked",
};

/// Lo que arregla quien paga: la clave rechazada o ilegible, el cupo de su cuenta y el proveedor desconocido. Con la clave de
/// la plataforma el back ya le manda `PlatformUnavailable` a la organización (`AssistantProviderIssuePolicy`); con la clave
/// propia llega como es, y solo quien puede configurar el asistente (`canConfigure`: `assistant.configure`, o
/// `platform.assistant.configure` en Plataforma) lo puede arreglar. Los demás ven que no está disponible.
const fixedByPayer: ReadonlySet<string> = new Set([
  "Assistant.Provider.CredentialRejected", "Assistant.Provider.Limited", "Assistant.Provider.KeyUnreadable", "Assistant.Provider.UnsupportedProvider",
]);

export function assistantStreamErrorMessage(error: AssistantErrorEventResponse, t: TFunction, canConfigure: boolean): string {
  const key = streamTexts[!canConfigure && fixedByPayer.has(error.code) ? "Assistant.Provider.PlatformUnavailable" : error.code];
  return key ? t(key) : apiErrorMessage(error, t);
}

/// Se puede volver a probar, con un turno nuevo, lo que no llegó al proveedor (`Unavailable`) y lo que pudo llegar sin una
/// respuesta confirmada (`Uncertain`, 0064 §7: un 5xx o una respuesta cortada), después de avisar el posible consumo.
const retryableFailures: ReadonlySet<string> = new Set(["Assistant.Provider.Unavailable", "Assistant.Provider.Uncertain"]);

export function canRetryAssistantFailure(error: AssistantErrorEventResponse | undefined): boolean {
  // La ficha durable anterior no publica el motivo del fallo.
  return !error || retryableFailures.has(error.code);
}

/// Lo que frena una subida antes de leer el archivo (0064 §2 y §4): otra subida de la misma persona, la cola llena, los
/// 120 s del cuerpo o la misma clave con otro archivo. Se dice debajo de la caja, con el texto del back, y el archivo queda
/// para volver a mandarlo: no es el tope que reemplaza la caja ni «muchas consultas seguidas». Sin cupo es
/// `assistantLimitRefusal`.
const uploadRefusals: ReadonlySet<string> = new Set([
  "Assistant.Attachment.UploadBusy", "Assistant.Attachment.UploadQueueFull", "Assistant.Attachment.UploadTimedOut", "Request.IdempotencyKeyReused",
]);

export function assistantUploadRefusal(error: unknown, t: TFunction): string | null {
  return error instanceof ApiError && !error.isNetworkError && error.code !== undefined && uploadRefusals.has(error.code) ? apiErrorMessage(error, t) : null;
}

/// La subida que el back frena sin cupo, del día o del mes: también va debajo de la caja, pero con la frase de
/// `LimitReachedText` y no con el `detail` del 429, que no lleva números ni la zona (283). El del día trae su tope y su
/// hora en el 429, más nuevos que los del estado si el cupo se gastó en otra pestaña.
export type AssistantLimitRefusal =
  | { limit: "daily"; dailyLimit: number | undefined; dailyResetAtUtc: string | undefined }
  | { limit: "monthly"; monthlyResetAtUtc?: string | undefined };

export function assistantLimitRefusal(error: unknown): AssistantLimitRefusal | null {
  if (!(error instanceof ApiError) || error.isNetworkError) return null;
  if (error.code === "Assistant.Limit.MonthlyReached") return { limit: "monthly" };
  if (error.code === "Assistant.Limit.PersonalMonthlyReached") {
    const { monthlyResetAtUtc } = error.problem;
    return { limit: "monthly", monthlyResetAtUtc: typeof monthlyResetAtUtc === "string" ? monthlyResetAtUtc : undefined };
  }
  if (error.code !== "Assistant.Limit.DailyReached") return null;
  const { dailyLimit, dailyResetAtUtc } = error.problem;
  return { limit: "daily", dailyLimit: typeof dailyLimit === "number" ? dailyLimit : undefined, dailyResetAtUtc: typeof dailyResetAtUtc === "string" ? dailyResetAtUtc : undefined };
}

/// Apagaron el módulo con el Asistente abierto: sus rutas dejan de existir. Un 404 de los suyos (`Assistant.*`) es de una
/// conversación o de un archivo, y sigue su camino.
const moduleGone: ReadonlySet<string> = new Set(["Http.NotFound", "Features.Module.NotFound"]);

export function isAssistantGone(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404 && error.code !== undefined && moduleGone.has(error.code);
}

/// Una conversación que esta versión no puede leer (0064 §6): su GET responde 409 y se puede borrar.
export function isUnavailableConversation(error: unknown): boolean {
  return error instanceof ApiError && error.code === "Assistant.Conversation.Unavailable";
}

/// Lo que falla al descargar un reporte: el 503 del tiempo agotado trae su texto («Probá con un filtro más acotado»), no
/// «Algo salió mal»; lo demás, como cualquier error.
export function assistantReportErrorMessage(error: unknown, t: TFunction): string {
  if (error instanceof ApiError && error.code === reportQueryTimeoutCode) return t("assistant:streamErrors.reportTimeout");
  return apiErrorMessage(error, t);
}
