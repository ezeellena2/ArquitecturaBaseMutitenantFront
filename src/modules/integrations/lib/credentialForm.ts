import { z } from "zod";
import type { TFunction } from "i18next";
import type { CredentialRoleInput, IntegrationCredentialDetail } from "../api/credentials";

export const expirationPeriods = [30, 90, 180, 365] as const;
export const defaultExpiration = 90;
export const credentialNameLength = 80;
export const credentialDescriptionLength = 500;
export const credentialReasonLength = 500;

export function credentialSchema(t: TFunction, platform: boolean) {
  return z.object({
    name: z.string().trim().min(1, t("integrations:form.nameRequired")).max(credentialNameLength),
    description: z.string().trim().max(credentialDescriptionLength),
    roles: z.array(z.object({ roleId: z.string(), roleName: z.string(), companyId: z.string().nullable(), companyName: z.string().nullable() })).min(1, t("integrations:form.rolesRequired")),
    expiresInDays: z.literal(expirationPeriods),
    reason: platform ? z.string().trim().min(1, t("integrations:form.reasonRequired")).max(credentialReasonLength) : z.string(),
  });
}

export type CredentialFormValues = z.infer<ReturnType<typeof credentialSchema>>;

export function credentialFormValues(credential?: IntegrationCredentialDetail): CredentialFormValues {
  return {
    name: credential?.name ?? "", description: credential?.description ?? "", expiresInDays: defaultExpiration, reason: "",
    roles: (credential?.roles ?? []).map(({ roleId, roleName, companyId, companyName }) =>
      ({ roleId, roleName, companyId: companyId ?? null, companyName: companyName ?? null })),
  };
}

/** Los nombres sirven para revisar el alta. Al servidor viajan solo los identificadores. */
export const credentialRoleInputs = (roles: CredentialFormValues["roles"]): CredentialRoleInput[] =>
  roles.map(({ roleId, companyId }) => ({ roleId, companyId }));
