/** Los correos de contacto que cargó Plataforma. No piden sesión: los muestran el ingreso y el aviso de error de Meta. */
import { api } from "./httpClient";
import type { ApiSchemas } from "./types";

export const contactQueryKey = ["contact"] as const;
export const fetchContact = (signal?: AbortSignal) => api.get<ApiSchemas["PlatformContactResponse"]>("/api/contact", { signal });
