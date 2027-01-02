/** El permiso de cada teléfono para preguntarle al Asistente por WhatsApp: el propio, desde Empresa o Personal, y el de un miembro. */
import { accountMethodsQueryKey } from "@/shared/account/api/loginMethods";
import { api } from "@/shared/api/httpClient";
import type { ApiSchemas } from "@/shared/api/types";
import { whatsappQueryRoot } from "../api/untaken";
import { personalMessagesQueryRoot } from "../personal/api/messages";

export type OwnConsent = ApiSchemas["WhatsAppAssistantConsentResponse"];
export type OwnConsentPhone = ApiSchemas["WhatsAppAssistantPhoneResponse"];
export type PersonalConsent = ApiSchemas["PersonalWhatsAppAssistantConsentResponse"];
export type MemberConsent = ApiSchemas["WhatsAppMemberAssistantResponse"];

const ownPath = "/api/me/whatsapp/assistant";
const personalPath = (linkId: string) => `/api/me/whatsapp/conversations/${encodeURIComponent(linkId)}/assistant`;
const memberPath = (memberId: string) => `/api/organization/whatsapp/members/${encodeURIComponent(memberId)}/assistant`;

/** Cuelga de los medios de ingreso: agregar o quitar un teléfono en «Cómo entrás» relee también esto. */
export const ownConsentQuery = (organizationId: string) => ({
  queryKey: [...accountMethodsQueryKey, "whatsapp-assistant", organizationId] as const,
  queryFn: ({ signal }: { signal: AbortSignal }) => api.get<OwnConsent>(ownPath, { signal }),
});
export const personalConsentRoot = [...personalMessagesQueryRoot, "assistant"] as const;
/** Cuelga de «Mensajes»: vincular o desvincular el chat relee también esto. */
export const personalConsentQuery = (linkId: string) => ({
  queryKey: [...personalConsentRoot, linkId] as const,
  queryFn: ({ signal }: { signal: AbortSignal }) => api.get<PersonalConsent>(personalPath(linkId), { signal }),
});
export const memberConsentQuery = (memberId: string) => ({
  queryKey: [...whatsappQueryRoot, "member-assistant", memberId] as const,
  queryFn: ({ signal }: { signal: AbortSignal }) => api.get<MemberConsent>(memberPath(memberId), { signal }),
});

export const updateOwnConsent = (request: ApiSchemas["UpdateWhatsAppAssistantPhoneHttpRequest"]) => api.put<OwnConsent>(ownPath, request);
export const updatePersonalConsent = (linkId: string, request: ApiSchemas["UpdateWhatsAppAssistantLinkHttpRequest"]) =>
  api.put<PersonalConsent>(personalPath(linkId), request);
export const revokeMemberConsent = (memberId: string) => api.delete<void>(memberPath(memberId));
