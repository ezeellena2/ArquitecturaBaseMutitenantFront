/** B14. La oferta vigente solo puede obtenerse en Plataforma. El segundo factor no forma parte de la intervención. */
import { z } from "zod";
import { api, recentAuthenticationPath } from "@/shared/api/httpClient";
import type { ApiSchemas } from "@/shared/api/types";
import { requestPath } from "./helpdesk";

const candidate = z.object({ key: z.string().trim().min(1), createdAtUtc: z.iso.datetime() });
const offer = z.discriminatedUnion("action", [
  z.object({ action: z.literal("Link"), version: z.uint32(), candidates: z.array(candidate).min(2) }),
  z.object({ action: z.literal("Resume"), version: z.uint32(), candidates: z.array(candidate).length(0) }),
]).refine(value => new Set(value.candidates.map(item => item.key)).size === value.candidates.length);
export type Intervention = z.infer<typeof offer>;
const path = (id: string) => requestPath("platform", id) + "/intervention";

export async function fetchIntervention(id: string, signal: AbortSignal) {
  return offer.parse(await api.get<unknown>(path(id), { signal, cache: "no-store" }));
}

export function verifyOperator(code: string, key: string, signal: AbortSignal) {
  return api.post<ApiSchemas["PlatformReauthenticationResponse"]>(recentAuthenticationPath, { method: "authenticator", code },
    { signal, headers: { "Idempotency-Key": key } });
}

export function applyIntervention(id: string, body: Pick<Intervention, "action" | "version"> & {
  key: string | null; reason: string;
}, signal: AbortSignal) {
  return api.put<void>(path(id), body, { signal, cache: "no-store" });
}
