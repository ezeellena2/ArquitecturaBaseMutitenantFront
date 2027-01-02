/** Qué dice la pantalla cuando no se pudo permitir o cortar. */
import type { TFunction } from "i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isPermissionLossError, isNotFoundError, isRateLimitError } from "@/shared/api/errorMessage";
import { isOrganizationAvailabilityError } from "@/shared/api/organizationAvailability";

/** La versión que se leyó ya no es la vigente: hay que volver a leer el aviso antes de permitir. */
export const isNoticeChanged = (error: unknown) => error instanceof ApiError
  && (error.code === "Assistant.Notice.AcceptanceRequired" || error.errors?.noticeVersion !== undefined);

/** Lo que se ve puede haber cambiado (se apagó, se quitó el teléfono o el permiso): se vuelve a leer. */
export const isConsentStale = (error: unknown) => isNoticeChanged(error) || isPermissionLossError(error) || isNotFoundError(error);

export function consentErrorMessage(error: unknown, t: TFunction): string {
  if (!error) return "";
  if (isNoticeChanged(error)) return t("whatsapp:consent.noticeChanged");
  // Los términos nuevos los pide la app entera; después de aceptarlos se vuelve a esta pantalla.
  if (error instanceof ApiError && error.code === "Legal.AcceptanceRequired") return "";
  const common = apiErrorMessage(error, t);
  return !common || isRateLimitError(error) || isOrganizationAvailabilityError(error) ? common : t("whatsapp:consent.failed");
}
