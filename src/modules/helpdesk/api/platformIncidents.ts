/** Solo Plataforma lee el diagnóstico. Ni la página ni el detalle conservan mensajes o trazas adicionales. */
import { z } from "zod";
import { api } from "@/shared/api/httpClient";
import { toSearch } from "@/shared/api/toSearch";
import { failureSummary } from "./incidents";
import type { PlatformHelpdeskIncidentDetailResponse, PlatformHelpdeskIncidentsResponse, PlatformIncidentsQuery } from "./types";

const path = "/api/platform/helpdesk/incidents";
const incident = failureSummary.extend({
  id: z.guid(),
  organizationId: z.guid().nullish(),
  organizationName: z.string().nullish(),
  occurrences: z.int().positive(),
});
const page = z.object({
  items: z.array(incident),
  nextCursor: z.string().nullish(),
  hasMore: z.boolean(),
}) satisfies z.ZodType<PlatformHelpdeskIncidentsResponse>;
const detail = z.object({
  incident,
  diagnosis: z.object({
    category: z.string(),
    eventId: z.int32(),
    exceptionType: z.string().nullish(),
  }),
}) satisfies z.ZodType<PlatformHelpdeskIncidentDetailResponse>;

export async function fetchPlatformIncidents(query: PlatformIncidentsQuery, signal: AbortSignal) {
  const result = await api.get<unknown>(path + toSearch(query, true), { signal, cache: "no-store" });
  return page.parse(result);
}

export async function fetchPlatformIncident(id: string, signal: AbortSignal) {
  const result = await api.get<unknown>(path + "/" + encodeURIComponent(id), { signal, cache: "no-store" });
  return detail.refine(value => value.incident.id === id).parse(result);
}
