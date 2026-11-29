import type { TFunction } from "i18next";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage } from "@/shared/api/errorMessage";
import type { CodeFieldMapping } from "@/shared/api/formErrors";

export function operatorInvitationCodeFields(t: TFunction): Readonly<Record<string, CodeFieldMapping<"email" | "permissions">>> {
  return {
    "Platform.Operator.InvitationExists": { field: "email", message: t("platformAccounts:invite.invitationExists") },
    "Platform.Operator.AccountExists": { field: "email", message: t("platformAccounts:invite.accountExists") },
    "Platform.Operator.PermissionsRequired": { field: "permissions", message: t("platformAccounts:invite.permissionsRequired") },
  };
}

export function operatorPermissionsCodeFields(t: TFunction): Readonly<Record<string, CodeFieldMapping<"permissions">>> {
  return {
    "Platform.Operator.PermissionsRequired": { field: "permissions", message: t("platformAccounts:invite.permissionsRequired") },
  };
}

/** La baja personal tiene otra voz; Plataforma conserva el código y traduce sólo estos dos textos en 3ª persona. */
export function accountActionErrorMessage(error: unknown, t: TFunction, soleOwners: readonly string[] = []): string | null {
  if (error instanceof ApiError) {
    if (error.code === "Legal.AccountDeletion.AlreadyPending") return t("platformAccounts:errors.alreadyPending");
    if (error.code === "Legal.AccountDeletion.LastAdmin" && soleOwners.length) {
      return t("platformAccounts:confirm.deletion.soleOwner", { organization: soleOwners.join(", ") });
    }
  }
  return actionErrorMessage(error, t);
}

export const accountStateConflictCodes = ["Users.User.InvalidTransition", "Legal.AccountDeletion.AlreadyPending", "Legal.AccountDeletion.LastAdmin", "Platform.Operator.NoPendingInvitation"] as const;
