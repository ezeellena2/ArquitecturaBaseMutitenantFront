/** Contrasta el lote completo con los topes actuales sin cargar el contenido de las imágenes. */
import type { HelpdeskLimitsResponse } from "../api/types";

export const fileKey = (file: File) => JSON.stringify([file.name, file.size, file.lastModified]);

export const captureBytes = (limits: HelpdeskLimitsResponse) => limits.maxCaptureMegabytes * 1024 ** 2;

export function captureIssue(files: readonly File[], limits: HelpdeskLimitsResponse) {
  if (files.length === 0) return;
  if (!limits.storageAvailable || !limits.maxCaptures) return "unavailable";
  if (files.some(file => !limits.captureTypes.includes(file.type))) return "format";
  if (files.some(file => file.size === 0 || file.size > captureBytes(limits))) return "size";
  if (new Set(files.map(fileKey)).size !== files.length) return "duplicate";
  if (files.length > limits.maxCaptures) return "count";
}
