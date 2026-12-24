import type { AssistantMode, AssistantUsagePageResponse, AssistantUsageRowResponse } from "@/modules/assistant/api/types";

/**
 * Qué clave pagó el consumo que se compara con el tope del mes. Lo dice la misma respuesta: la API publica un tope solo si el mes
 * se financió con una única clave, y `platformKeyCost` es null si no fue la de Plataforma. La configuración vigente no sirve:
 * la organización puede haber cambiado de clave después. Sin tope o sin el dato, no se afirma quién paga.
 */
export function budgetPayer(data: Pick<AssistantUsagePageResponse, "budget" | "platformKeyCost">): AssistantMode | null {
  if (data.budget == null || data.platformKeyCost === undefined) return null;
  return data.platformKeyCost === null ? "OwnKey" : "PlatformKey";
}

/** El aviso del tope: solo el del mes en curso y con el estado de la API, sin recalcular la fracción. */
export function budgetNotice(data: Pick<AssistantUsagePageResponse, "month" | "budgetProgress">, currentMonth: string): "NearLimit" | "LimitReached" | null {
  const status = data.budgetProgress?.status;
  return data.month === currentMonth && (status === "NearLimit" || status === "LimitReached") ? status : null;
}

/** La frase de la ficha de una fila de Plataforma: quién paga ese grupo. */
export function payerSentence(row: Pick<AssistantUsageRowResponse, "kind" | "fundingMode">): "platform" | "own" | "personal" | "operators" | null {
  if (row.kind === "personal") return "personal";
  if (row.kind === "operator") return "operators";
  if (row.kind !== "organization" || row.fundingMode === null) return null;
  return row.fundingMode === "OwnKey" ? "own" : "platform";
}
