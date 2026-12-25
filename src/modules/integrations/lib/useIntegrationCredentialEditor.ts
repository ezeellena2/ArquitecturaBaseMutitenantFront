import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isPermissionLossError } from "@/shared/api/errorMessage";
import type { useRetryAfterCountdown } from "@/shared/api/useRetryAfterCountdown";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { credentialKey, createIntegrationCredential, credentialsKey, updateIntegrationCredential, type CredentialRoleInput, type IntegrationCredentialCreated, type IntegrationCredentialDetail, type IntegrationScope } from "../api/credentials";
import { credentialFormValues, credentialRoleInputs, credentialSchema } from "./credentialForm";
import { useIssueIntegrationCredential } from "./useIssueIntegrationCredential";

interface EditorOptions {
  credential?: IntegrationCredentialDetail;
  scope?: IntegrationScope;
  onSecret: (credential: IntegrationCredentialCreated) => void;
  onSaved?: (credential: IntegrationCredentialDetail) => void;
  /** El servidor rechazó un dato que ya quedó marcado en su campo. */
  onFieldError?: () => void;
  limit: ReturnType<typeof useRetryAfterCountdown>;
}

const serverFields = { name: "name", description: "description", roles: "roles", expiresInDays: "expiresInDays", reason: "reason" } as const;

export function useIntegrationCredentialEditor({ credential, scope, onSaved, onSecret, onFieldError, limit }: EditorOptions) {
  const { t } = useTranslation("integrations");
  const client = useQueryClient();
  const mounted = useMountedRef();
  const [failure, setFailure] = useState<unknown>();
  const { form, version, resetTo, wrote } = useEditForm({ read: credential, toValues: credentialFormValues, resolver: zodResolver(credentialSchema(t, Boolean(scope))) });
  const create = useIssueIntegrationCredential(({ reason, ...request }: { name: string; description?: string; roles: CredentialRoleInput[]; expiresInDays: number; reason?: string }, key) =>
    createIntegrationCredential(request, key, scope, reason));
  const update = useMutation({ mutationFn: ({ id, ...request }: { id: string; name: string; description?: string; roles: CredentialRoleInput[]; version: number }) =>
    updateIntegrationCredential(id, request), meta: { handlesError: true } });
  const pending = create.isPending || update.isPending;
  const submit = form.handleSubmit(async ({ name, description, roles, reason, expiresInDays }) => {
    if (pending || limit.isRunning || credential?.status === "revoked") return;
    setFailure(undefined);
    const fields = { name, description: description || undefined, roles: credentialRoleInputs(roles) };
    try {
      if (!credential) {
        const issued = await create.issue({ ...fields, expiresInDays, reason });
        if (issued) {
          form.reset();
          onSecret(issued);
          void client.invalidateQueries({ queryKey: credentialsKey(scope) });
        }
      } else if (version !== undefined) {
        const saved = await update.mutateAsync({ id: credential.id, ...fields, version });
        if (!mounted.current) return;
        resetTo(saved);
        client.setQueryData(credentialKey(saved.id), saved);
        void client.invalidateQueries({ queryKey: credentialsKey() });
        onSaved?.(saved);
      }
    } catch (error) {
      if (!mounted.current) return;
      limit.startFromError(error);
      if (isPermissionLossError(error)) void client.invalidateQueries({ queryKey: currentUserQueryKey });
      if (error instanceof ApiError && applyApiErrorToForm(error, form.setError, serverFields, {
        "Integrations.Credential.NameTaken": { field: "name", message: t("form.nameTaken") },
        "Integrations.Credential.OwnerRoleNotAllowed": { field: "roles", message: t("form.ownerNotAllowed") },
      })) { onFieldError?.(); return; }
      setFailure(error);
    }
  });
  return { form, submit, pending, failure, resetTo, wrote, clearFailure: () => setFailure(undefined),
    errorMessage: (error: unknown) => error === undefined ? null : apiErrorMessage(error, t) };
}
