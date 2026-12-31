/** S6. El resumen de la organización se lee por separado del diagnóstico de Plataforma. */
import { z } from "zod";
import { api } from "@/shared/api/httpClient";
import { schemaEnums } from "@/shared/api/generated/validation";
import type { HelpdeskRequestListItemResponse } from "./types";

export const failureSummary = z.object({
  reference: z.string().trim().min(1),
  occurredAtUtc: z.iso.datetime(),
  status: z.enum(schemaEnums.HelpdeskRequestStatus).exclude(["Deleted"]),
});

type Summary = z.infer<typeof failureSummary>;
// Durante el despliegue aún hay filas de pedidos sin esta proyección.
export type RequestWithFailure = HelpdeskRequestListItemResponse & { systemFailure?: Summary | null };

export async function fetchSystemFailure(id: string, signal: AbortSignal) {
  const result = await api.get<unknown>("/api/organization/helpdesk/incidents/" + encodeURIComponent(id),
    { signal, cache: "no-store" });
  return failureSummary.parse(result);
}
