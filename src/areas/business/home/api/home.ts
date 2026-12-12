import { api } from "@/shared/api/httpClient";
import { homeQueryKey } from "@/shared/api/queryKeys";
import type { HomeResponse } from "@/shared/api/types";

export { homeQueryKey };

/** ADR 0040: tarjetas de las áreas o «Tus empresas», y «Para resolver», en un solo pedido. */
export function fetchHome(signal: AbortSignal): Promise<HomeResponse> {
  return api.get<HomeResponse>("/api/home", { signal });
}
