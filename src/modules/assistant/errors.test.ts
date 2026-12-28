import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import en from "@/modules/assistant/locales/en/assistant.json";
import es from "@/modules/assistant/locales/es/assistant.json";
import { ApiError } from "@/shared/api/ApiError";
import { assistantReportErrorMessage, assistantStreamErrorMessage, canRetryAssistantFailure } from "./errors";

// Busca el texto en el namespace del asistente, con o sin el prefijo; lo demás vuelve como clave.
const textsOf = (texts: unknown) => ((key: string) => {
  const path = key.replace(/^assistant:/u, "").split(".");
  const found = path.reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], texts);
  return typeof found === "string" ? found : key;
}) as unknown as TFunction;
const t = textsOf(es);

describe("el permiso que se saca mientras contesta", () => {
  it("lo dice en cada idioma, sin «Reintentar»: volver a probar daría lo mismo", () => {
    const error = { turnId: "t-1", code: "Assistant.Turn.AccessRevoked", traceId: "x", status: "Failed" } as Parameters<typeof assistantStreamErrorMessage>[0];
    expect(assistantStreamErrorMessage(error, t, false)).toBe("Ya no tenés permiso para ver eso.");
    expect(assistantStreamErrorMessage(error, textsOf(en), true)).toBe("You no longer have permission to see that.");
    expect(canRetryAssistantFailure(error)).toBe(false);
  });
});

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
