import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import es from "@/modules/assistant/locales/es/assistant.json";
import { ApiError } from "@/shared/api/ApiError";
import { assistantReportErrorMessage, assistantStreamErrorMessage, canRetryAssistantFailure } from "./errors";

// Busca el texto en el namespace del asistente, con o sin el prefijo; lo demás vuelve como clave.
const t = ((key: string) => {
  const path = key.replace(/^assistant:/u, "").split(".");
  const found = path.reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], es);
  return typeof found === "string" ? found : key;
}) as unknown as TFunction;

describe("el tiempo agotado de un reporte", () => {
  const timeoutText = "La consulta tardó demasiado. Probá con un filtro más acotado.";

  it("corta el turno pidiendo acotar el filtro, sin «Reintentar»", () => {
    const error = { turnId: "t-1", code: "Reports.Query.Timeout", traceId: "x", status: "Failed" } as Parameters<typeof assistantStreamErrorMessage>[0];
    expect(assistantStreamErrorMessage(error, t, false)).toBe(timeoutText);
    expect(canRetryAssistantFailure(error)).toBe(false);
  });

  it("en la descarga, el 503 dice lo mismo y no «Algo salió mal»", () => {
    const error = new ApiError(503, { status: 503, code: "Reports.Query.Timeout", detail: timeoutText });
    expect(assistantReportErrorMessage(error, t)).toBe(timeoutText);
  });
});
