import type { TFunction } from "i18next";
import type { FormSummaryPublicationResponse, FormSummaryResponse } from "../api/types";
import { isPublicationInProgress } from "./formPublication";

/** Lo que el ciclo de vida (E17) necesita de una fila del listado o de la ficha de un formulario. */
export type FormLifecycleState = Pick<FormSummaryResponse, "activeVersionNumber" | "hasRecords" | "publication">
  & Partial<Pick<FormSummaryResponse, "deactivatedAtUtc" | "openSends">>;

/** Dado de baja (E17): deja de ofrecerse, conserva su versión activa y se reactiva publicando. */
export function isFormDeactivated(form: Pick<FormLifecycleState, "deactivatedAtUtc">): boolean {
  return form.deactivatedAtUtc != null;
}

/** Se puede dar de baja: tiene una versión activa y no está dado de baja (`Forms.Definition.NotPublished` si no). */
export function isFormActivePublished(form: Pick<FormLifecycleState, "activeVersionNumber" | "deactivatedAtUtc">): boolean {
  return form.activeVersionNumber != null && !isFormDeactivated(form);
}

/**
 * Por qué dar de baja, reactivar o borrar esperan a una publicación abierta (`Forms.Publication.InProgress`, 43): mientras se
 * publica, «Se está publicando la versión 4.» (FRM-Formularios-17); sin confirmar o en revisión, el mismo motivo que apaga
 * «Publicar en WhatsApp» (E14). Una publicación que terminó (publicada o que no salió) no frena nada.
 */
export function openPublicationReason(
  publication: FormSummaryPublicationResponse | null | undefined,
  t: TFunction,
  formatInteger: (value: number) => string,
): string | undefined {
  if (!publication) return undefined;
  const n = formatInteger(publication.versionNumber);
  if (isPublicationInProgress(publication.state)) return t("forms:forms.reasons.publishing", { n });
  if (publication.state === "Unconfirmed") return t("forms:publication.reasons.unconfirmed", { n });
  if (publication.state === "NeedsReview") return t("forms:publication.reasons.needsReview");
  return undefined;
}

/**
 * Por qué «Borrar» va apagado (43 y 132): con respuestas no se borra nunca; con envíos abiertos o respuestas en proceso,
 * hasta que vencen; y no mientras hay una publicación abierta. Las respuestas mandan sobre lo demás, porque no se resuelven
 * esperando (FRM-Formularios-17, «Acciones mientras se publica»).
 */
export function removeDisabledReason(
  form: FormLifecycleState,
  t: TFunction,
  formatInteger: (value: number) => string,
): string | undefined {
  if (form.hasRecords) return t("forms:forms.reasons.hasRecords");
  if ((form.openSends ?? 0) > 0) return t("forms:forms.reasons.openSends");
  return openPublicationReason(form.publication, t, formatInteger);
}
