/** Preferencias de la membresía vigente y silencio del participante. Las versiones son independientes. */
import type { components } from "@/shared/api/generated/schema";
import { api } from "@/shared/api/httpClient";
import { toSearch } from "@/shared/api/toSearch";
import { helpdeskQueryRoot } from "./helpdesk";

// F11 puede convivir con S2 hasta que B19 publique las rutas y sus tipos.
type Schemas = components["schemas"];
type Contract<Name extends string, Preview> = Name extends keyof Schemas ? Schemas[Name] : Preview;
export type Motives = { reply: boolean; resolution: boolean; reopening: boolean };
export type NoticePreferences = Contract<"HelpdeskNoticePreferencesResponse", Motives & {
  version: number; phoneVerified: boolean; whatsappAvailable: boolean; windowOpen: boolean; templateAvailable: boolean;
  mutedUntilUtc?: string | null; muteVersion?: number | null;
}>;
type Update = Contract<"UpdateHelpdeskNoticePreferencesRequest", Motives & { version: number }>;
type Mute = Contract<"MuteHelpdeskRequest", { untilUtc: string | null; version: number }>;

const root = "/api/organization/helpdesk";
const preferences = root + "/notice-preferences";
export const noticePreferencesRoot = [...helpdeskQueryRoot, "notice-preferences"] as const;

export function fetchNoticePreferences(signal: AbortSignal, requestId?: string) {
  return api.get<NoticePreferences>(preferences + toSearch({ requestId }, true), { signal, cache: "no-store" });
}

export function saveNoticePreferences(body: Update) {
  return api.put<NoticePreferences>(preferences, body, { cache: "no-store" });
}

export function saveRequestMute(id: string, body: Mute, signal: AbortSignal) {
  return api.put<void>(root + "/requests/" + encodeURIComponent(id) + "/mute", body, { signal, cache: "no-store" });
}
