import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiErrorMessage, isConcurrencyConflict, isPermissionLossError, isStateConflict } from "@/shared/api/errorMessage";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DialogDescription } from "@/shared/ui/dialog";
import { TextWithEmails } from "@/shared/ui/format/EmailText";
import { toastSuccess } from "@/shared/ui/sonner";
import { catalogDeletionKey, catalogQueryKey, catalogsQueryRoot, checkCatalogDeletion, deleteCatalog, fetchCatalog } from "../../api/catalogs";

export interface CatalogDeletionTarget {
  id: string;
  name: string;
  label?: string;
  description?: string | null;
  version?: number;
  trigger: HTMLButtonElement | null;
}

interface Props {
  target: CatalogDeletionTarget;
  onClose: () => void;
  onDeleted?: () => void;
}

// La fila no trae revisión. Vinculamos el nombre que vio la persona con la revisión comprobada por el servidor.
export function CatalogDeletionDialog({ target, onClose, onDeleted }: Props) {
  const { id, name, label = name, version } = target;
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const client = useQueryClient();
  const check = useQuery({
    queryKey: catalogDeletionKey(id),
    queryFn: async ({ signal }) => {
      const detail = version === undefined ? await fetchCatalog(id, signal) : undefined;
      const result = await checkCatalogDeletion(id, signal);
      const matches = detail
        ? detail.id === id && detail.name === name && (target.description === undefined || (detail.description ?? null) === target.description)
          && detail.canManage && !detail.isProposal && detail.version === result.version
        : version === result.version;
      return { result, matches };
    },
    gcTime: 0,
    staleTime: "static",
    retry: false,
    meta: { silent: true, refreshesScreenOnForbidden: true },
  });
  const remove = useMutation({
    mutationFn: (revision: number) => deleteCatalog(id, revision),
    // Como en LifecycleDialogs: tras un error de red, no ofrecer otro DELETE desde un aviso fuera de esta confirmación.
    meta: { handlesError: true },
    retry: false,
    onError: (error) => { if (isPermissionLossError(error)) void client.invalidateQueries(); },
    onSuccess: () => {
      // El editor sigue montado hasta volver a la lista. La ficha y sus páginas de opciones ya no existen.
      const detail = catalogQueryKey(id);
      client.removeQueries({ queryKey: detail, type: "inactive" });
      void client.invalidateQueries({ queryKey: detail, refetchType: "none" });
      void client.invalidateQueries({
        queryKey: catalogsQueryRoot,
        predicate: (query) => !detail.every((part, index) => query.queryKey[index] === part),
      });
    },
  });
  const reviewed = check.data?.result;
  const canDelete = check.isFetchedAfterMount && check.data?.matches && reviewed?.canDelete === true
    && reviewed.reason == null && !remove.isError && !remove.isPending && !remove.isSuccess;
  function explanation() {
    if (remove.error) {
      if (isConcurrencyConflict(remove.error)) return t("forms:catalog.deletion.changed");
      if (isStateConflict(remove.error, ["Forms.Catalog.DeletionBlocked"])) return t("forms:catalog.deletion.blocked");
      return apiErrorMessage(remove.error, t);
    }
    if (check.error) return apiErrorMessage(check.error, t);
    if (!reviewed || !check.isFetchedAfterMount) return t("forms:catalog.deletion.loading");
    if (!check.data?.matches) return t("forms:catalog.deletion.changed");
    if (reviewed.reason) return t(`forms:catalog.deletion.${reviewed.reason}`);
    if (!reviewed.canDelete) return t("forms:catalog.deletion.HistoryIncomplete");
    return reviewed.ownOptionCount === 0
      ? t("forms:catalog.deletion.empty")
      : t("forms:catalog.deletion.options", countOf(format, reviewed.ownOptionCount));
  }
  const message = explanation();
  return <ConfirmDialog open onOpenChange={(open) => {
    if (open) return;
    if (remove.isError || check.error || check.data?.matches === false) void client.invalidateQueries({ queryKey: catalogsQueryRoot });
    onClose();
  }} title={t("forms:catalog.deletion.title", { name: label })} wrapLongWords
    notice={<DialogDescription role="status" aria-live="polite"><TextWithEmails value={message} /></DialogDescription>}
    confirmLabel={t("forms:catalog.deletion.action")} confirmDisabledReason={canDelete || remove.isPending ? undefined : message} destructive
    pending={remove.isPending} pendingLabel={t("forms:catalog.deletion.pending")} returnFocusTo={target.trigger}
    onConfirm={() => {
      if (canDelete && reviewed) remove.mutate(reviewed.version, { onSuccess: () => {
        toastSuccess(t("forms:catalog.deletion.success", { name: label }));
        onClose();
        onDeleted?.();
      } });
    }} />;
}
