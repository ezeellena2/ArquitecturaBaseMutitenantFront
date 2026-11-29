import type { ReasonDialogField } from "@/shared/platform/ReasonDialog";

export const tenantStateConflictCodes = ["Tenancy.Tenant.InvalidTransition"] as const;

export const tenantCreateCodeFields: Readonly<Record<string, "name" | "firstCompanyName" | "ownerEmail">> = {
  "Tenancy.Tenant.NameRequired": "name",
  "Tenancy.Tenant.NameTooLong": "name",
  "Tenancy.Company.NameRequired": "firstCompanyName",
  "Tenancy.Company.NameTooLong": "firstCompanyName",
  "Users.Email.Invalid": "ownerEmail",
};

export const tenantReasonCodeFields: Readonly<Record<string, ReasonDialogField>> = {
  "Features.Module.ExpiryRequired": "expiresOn",
  "PublicSite.PublicPage.BlockReasonRequired": "reason",
};
