import { parseUtcInstant } from "@/shared/time/parseUtcInstant";
import type { FormPreviewLinkResponse } from "../api/types";

export const META_FRAME_WIDTH = 480;
export const META_FRAME_HEIGHT = 840;
const DESKTOP_MAX_FRAME_WIDTH = 360;
const DESKTOP_MAX_FRAME_HEIGHT = 630;

/** Valida que el enlace de vista previa use estrictamente esquema `https:` y no incluya credenciales embebidas. */
export function safeOfficialPreviewUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export interface OfficialPreviewFrameMetrics {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
}

/**
 * Calcula las dimensiones del marco exterior y la escala exacta sobre los `480 × 840` de Meta (`FRM-Vista-Oficial` y
 * `M-FRM-Vista-Oficial`, decisión 176): `360 × 630` (`scale(0.75)`) a 1440, `358 × 627` a 390 y `288 × 504` (`scale(0.6)`) a
 * 320, achicando también por altura si la ventana es más baja para no mostrar barras ni recortes.
 */
export function computeOfficialPreviewFrame({
  viewportWidth,
  viewportHeight,
  phone,
  availableWidth,
  availableHeight,
}: {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly phone: boolean;
  readonly availableWidth?: number;
  readonly availableHeight?: number;
}): OfficialPreviewFrameMetrics {
  const effectiveViewportW = phone && viewportWidth >= 768 ? 390 : Math.max(240, viewportWidth);
  const effectiveViewportH = Math.max(360, viewportHeight);

  const maxW = phone
    ? Math.max(160, availableWidth && availableWidth > 0 ? availableWidth : effectiveViewportW - 32)
    : Math.min(DESKTOP_MAX_FRAME_WIDTH, Math.max(180, effectiveViewportW - 72));

  const maxH = phone
    ? Math.max(240, availableHeight && availableHeight > 0 ? availableHeight : effectiveViewportH - 168)
    : Math.min(DESKTOP_MAX_FRAME_HEIGHT, Math.max(240, effectiveViewportH - 160));

  const rawScale = Math.min(maxW / META_FRAME_WIDTH, maxH / META_FRAME_HEIGHT);
  const width = Math.max(1, Math.round(META_FRAME_WIDTH * rawScale));
  const height = Math.max(1, Math.round(META_FRAME_HEIGHT * rawScale));
  const scale = width / META_FRAME_WIDTH;
  return { width, height, scale };
}

export function validatePreviewPayload(
  data: FormPreviewLinkResponse | undefined,
): { readonly url: string; readonly expiresAtMs: number } | null {
  if (!data) return null;
  const url = safeOfficialPreviewUrl(data.url);
  if (!url) return null;
  try {
    const expiresAtMs = parseUtcInstant(data.expiresAtUtc).getTime();
    return { url, expiresAtMs };
  } catch {
    return null;
  }
}
