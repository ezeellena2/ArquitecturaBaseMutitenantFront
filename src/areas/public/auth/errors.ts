import { createElement, type ReactNode } from "react";
import type { TFunction } from "i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { AuthMessageContent } from "./components/AuthMessage";
import { SupportContact } from "./components/SupportContact";

const errorKeys: Record<string, string> = {
  "Auth.LoginCode.Invalid": "login.codeInvalid",
  "Auth.LoginCode.Expired": "login.codeExpired",
  "Auth.LoginCode.AlreadyUsed": "login.codeAlreadyUsed",
  "Auth.LoginCode.TooManyAttempts": "login.tooManyAttempts",
  "Auth.LoginCode.ResendTooSoon": "login.resendTooSoon",
  "Auth.LoginCode.TooManyRequests": "login.tooManyRequests",
  "Http.TooManyRequests": "login.networkRateLimited",
  "Security.RateLimit.Exceeded": "errors:rateLimitExceeded",
  "Identity.Account.LockedOut": "login.accountLocked",
  "Identity.Account.Suspended": "login.accountSuspended",
};

export function loginCodeErrorKey(error: ApiError): string {
  if (error.isNetworkError) return "errors:network";
  if (error.code === "Validation.Failed" && error.errors?.code?.length) return "login.codeInvalid";
  return (error.code && errorKeys[error.code]) || "errors:server";
}

export function loginCodeErrorMessage(error: ApiError, t: TFunction): string {
  const key = loginCodeErrorKey(error);
  return key === "errors:server" || key === "errors:network" ? apiErrorMessage(error, t) : t(key);
}

/// La franja del paso del código, igual en el ingreso y en los dos registros (tablero Ingreso): el texto del código y,
/// debajo, los intentos que quedan o lo que se puede hacer.
export function loginCodeMessage(error: ApiError, t: TFunction): AuthMessageContent {
  const details: ReactNode[] = [];
  if (typeof error.problem.attemptsLeft === "number") details.push(t("common:code.attemptsLeft", { count: error.problem.attemptsLeft }));
  if (error.code === "Auth.LoginCode.TooManyAttempts") details.push(t("auth:login.requestNewCode"));
  if (error.code === "Identity.Account.LockedOut") details.push(t("auth:login.tryLater"));
  if (error.code === "Identity.Account.Suspended") details.push(createElement(SupportContact));
  return { text: loginCodeErrorMessage(error, t), details };
}

/// Los datos de «Tu organización» que pueden llevar un error debajo.
export type BusinessSignupField = "slug" | "taxNumber";

const businessSignupFields: Readonly<Record<string, { field: BusinessSignupField; key: string }>> = {
  "Tenancy.TenantSlug.Reserved": { field: "slug", key: "businessSignup.slugReserved" },
  "Tenancy.TenantSlug.Taken": { field: "slug", key: "businessSignup.slugTaken" },
  "Tenancy.TenantSlug.Invalid": { field: "slug", key: "businessSignup.slugInvalid" },
  "TaxIds.TaxId.Invalid": { field: "taxNumber", key: "businessSignup.taxIdInvalid" },
};

/// Tablero Registro-Empresa: lo que el back rechaza de la dirección o del CUIT va debajo de ese campo, con el texto del
/// tablero; lo demás (el límite, el registro cerrado) lo resuelve la pantalla.
export function businessSignupErrorField(error: unknown): { field: BusinessSignupField; key: string } | null {
  return error instanceof ApiError && error.code ? businessSignupFields[error.code] ?? null : null;
}
