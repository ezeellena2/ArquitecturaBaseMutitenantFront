import { api } from "@/shared/api/httpClient";
import type { WhatsAppPlatformUntakenResponse, WhatsAppUntakenResponse } from "./types";

/** La raíz de todas las consultas del módulo: cada área cuelga la suya (`[...whatsappQueryRoot, "chats", …]`). */
export const whatsappQueryRoot = ["whatsapp"] as const;

/** CC09: los sin tomar de cada bandeja que la persona puede ver; `null` en la que no puede. */
export const untakenQueryKey = [...whatsappQueryRoot, "untaken"] as const;
export const fetchUntaken = (signal?: AbortSignal) => api.get<WhatsAppUntakenResponse>("/api/organization/whatsapp/untaken", { signal });

/** Ruta dedicada en Plataforma para el distintivo del menú sin arrastrar diez filas del listado (KAN-189). */
export const platformUntakenQueryKey = [...whatsappQueryRoot, "platform", "untaken"] as const;
export const fetchPlatformUntaken = (signal?: AbortSignal) =>
  api.get<WhatsAppPlatformUntakenResponse>("/api/platform/whatsapp/untaken", { signal }).then((count) => count.untaken);
