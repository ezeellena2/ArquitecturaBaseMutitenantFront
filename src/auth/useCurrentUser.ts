import { useQuery } from "@tanstack/react-query";
import { useContext } from "react";
import { AuthContext } from "react-oidc-context";
import { api } from "@/shared/api/httpClient";
import { currentUserQueryKey } from "@/shared/api/queryClient";
import type { MeResponse } from "@/shared/api/types";

export { currentUserQueryKey };
export const fetchCurrentUser = () => api.get<MeResponse>("/api/me");

export function useCurrentUser() {
  // FormatProvider también se renderiza aislado en campos y tests sin sesión.
  const auth = useContext(AuthContext);
  return useQuery({
    queryKey: currentUserQueryKey,
    queryFn: fetchCurrentUser,
    enabled: auth?.isAuthenticated === true,
    staleTime: 5 * 60_000,
    // La sesión entera depende de /api/me: su 403 reemplaza la pantalla, como el de la consulta principal. Cualquier
    // otro error lo muestra LegalAcceptanceGate con «Reintentar», sin el aviso de abajo que lo repita.
    meta: { silent: true, blocksView: true },
  });
}
