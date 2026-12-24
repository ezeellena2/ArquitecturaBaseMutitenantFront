import type { PageQuery } from "@/shared/hooks/usePagination";
import type { IntegrationCredentialStatus, IntegrationListQuery } from "../api/credentials";

export const integrationStatuses = ["active", "expired", "revoked"] as const satisfies readonly IntegrationCredentialStatus[];

/** Un estado desconocido en la dirección no filtra. La API no ordena, así que el orden no viaja. */
export function toIntegrationListQuery({ page, pageSize, search }: PageQuery, { status }: Readonly<Record<"status", string | undefined>>): IntegrationListQuery {
  return { page, pageSize, search, status: integrationStatuses.find((value) => value === status) };
}
