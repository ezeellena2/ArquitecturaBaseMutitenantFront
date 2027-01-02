/** Qué teléfono se está por permitir en la pantalla de Empresa. */
import type { OwnConsentPhone } from "./api";

/** Se puede permitir desde acá. */
export const isOpen = (phone: OwnConsentPhone) => !phone.allowedAtUtc && !phone.requiresPersonal;

/**
 * El que pidió Mi cuenta o, desde el enlace de WhatsApp, el que tiene la pregunta más nueva esperando; si ninguno espera, el
 * primero sin permitir. Uno ya permitido, o que se permite desde Personal, no se ofrece: eso lo dice la caja de Mi cuenta.
 */
export function choosePhone(phones: readonly OwnConsentPhone[], requestedId: string | null): OwnConsentPhone | undefined {
  if (requestedId) return phones.find((phone) => phone.id === requestedId && isOpen(phone));
  const waiting = phones.filter((phone) => phone.pendingQuestionAtUtc && !phone.allowedAtUtc)
    .sort((a, b) => (b.pendingQuestionAtUtc ?? "").localeCompare(a.pendingQuestionAtUtc ?? ""));
  if (waiting[0]) return isOpen(waiting[0]) ? waiting[0] : undefined;
  return phones.find(isOpen);
}
