export const assistantsPath = "/org/whatsapp/asistentes";
export const assistantDetailPath = (assistantId: string) => `${assistantsPath}/${encodeURIComponent(assistantId)}`;
/** Marca de un enlace que nombra al principal (la ruta de la E23 y `business.whatsapp.agent`): la lista lo abre. */
export const primaryAssistantParam = "principal";
/** El editor del principal, con lo demás del enlace (como `tab`) y sin la marca. */
export function principalPath(assistantId: string, params: URLSearchParams) {
  const rest = new URLSearchParams(params);
  rest.delete(primaryAssistantParam);
  return `${assistantDetailPath(assistantId)}${rest.size ? `?${rest}` : ""}`;
}
