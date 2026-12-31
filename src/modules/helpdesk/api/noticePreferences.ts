/** Preferencias de la membresía vigente y silencio del participante. Las versiones son independientes. */
import type { components } from "@/shared/api/generated/schema";
import { api } from "@/shared/api/httpClient";
import { toSearch } from "@/shared/api/toSearch";
import { helpdeskQueryRoot } from "./helpdesk";

type Schemas = components["schemas"];
export type NoticePreferences = Schemas["HelpdeskNoticePreferencesResponse"];
export type Motives = Pick<NoticePreferences, "reply" | "resolution" | "reopening">;
type Update = Schemas["UpdateHelpdeskNoticePreferencesHttpRequest"];
type Mute = Schemas["MuteHelpdeskHttpRequest"];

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
