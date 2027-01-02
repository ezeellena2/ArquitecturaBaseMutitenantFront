/** Las dos direcciones del permiso: son las del enlace que llega por WhatsApp (`ReturnUrls` del back). */
export const organizationConsentRoute = "/org/asistente/whatsapp";
export const personalConsentPath = "/mensajes/asistente";

/** El parámetro dice qué teléfono, por su identificador. Sin él, como en el enlace de WhatsApp, es el que tiene una pregunta esperando. */
export const phoneParam = "phone";
export const organizationConsentPath = (phoneId: string) => `${organizationConsentRoute}?${new URLSearchParams({ [phoneParam]: phoneId })}`;
export const chatParam = "chat";
export const personalConsentOf = (linkId: string) => `${personalConsentPath}?${new URLSearchParams({ [chatParam]: linkId })}`;
