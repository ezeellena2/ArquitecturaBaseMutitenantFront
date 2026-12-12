export const assistantsPath = "/org/whatsapp/asistentes";
export const assistantDetailPath = (assistantId: string) => `${assistantsPath}/${encodeURIComponent(assistantId)}`;
