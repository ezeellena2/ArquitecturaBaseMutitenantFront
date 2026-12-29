/** Conserva las esperas al renovar el token y las cancela al cambiar de cuenta, acceso u organización, incluso si luego se vuelve al perfil inicial. */
import type { User } from "oidc-client-ts";
import { settleRecentAuthentication } from "@/shared/api/recentAuthentication";
import { dismissLegalHold } from "./legalHold";

type Profile = User["profile"] | undefined;
const identity = (profile: Profile) => JSON.stringify([profile?.sub, profile?.access, profile?.tenant_id]);
let active = identity(undefined);
let controller = new AbortController();

export function sessionSignal(): AbortSignal {
  return controller.signal;
}

export function selectSession(profile: Profile): void {
  const next = identity(profile);
  if (next === active) return;
  const previous = controller;
  active = next;
  controller = new AbortController();
  previous.abort();
  dismissLegalHold();
  settleRecentAuthentication(false);
}

/// OIDC puede entregar el usuario antes de que React vuelva a pintar el puente de sesión.
export function requireCurrentProfile(profile: Profile): void {
  if (identity(profile) !== active) throw new DOMException("", "AbortError");
}
