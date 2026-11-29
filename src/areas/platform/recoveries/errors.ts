import type { TFunction } from "i18next";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage } from "@/shared/api/errorMessage";

export const recoveryStateConflictCodes = ["Platform.AccountRecovery.AlreadyResolved"] as const;

const recoveryErrorKeys: Readonly<Record<string, string>> = {
  "Platform.AccountRecovery.NoAccount": "noAccount",
  "Platform.AccountRecovery.MethodInUse": "methodInUse",
  "Platform.AccountRecovery.MethodAlreadyOnAccount": "methodAlreadyOnAccount",
  "Platform.AccountRecovery.OperatorAccount": "operatorAccount",
  "Platform.AccountRecovery.AlreadyResolved": "alreadyResolved",
  "Platform.AccountRecovery.NotFound": "notFound",
};

/** Por privacidad (B7), los errores de recuperación traducen por código sin exponer detalles de otra cuenta. */
export function recoveryErrorMessage(error: unknown, t: TFunction): string | null {
  if (error instanceof ApiError && error.code && Object.prototype.hasOwnProperty.call(recoveryErrorKeys, error.code)) {
    return t(`platformRecoveries:errors.${recoveryErrorKeys[error.code]}`);
  }
  return actionErrorMessage(error, t);
}
