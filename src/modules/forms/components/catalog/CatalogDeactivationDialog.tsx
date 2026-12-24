import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage, isConcurrencyConflict, isPermissionLossError } from "@/shared/api/errorMessage";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DialogDescription } from "@/shared/ui/dialog";
import { toastSuccess } from "@/shared/ui/sonner";
import { catalogsQueryRoot, fetchCatalog } from "../../api/catalogs";
import { isCatalogAsSeen, refreshCatalogs, toggleCatalogActive, type CatalogSeen } from "../../lib/catalogActivation";

/** «¿Dar de baja «…»?», con lo que deja de pasar si algún formulario lo usa. */
export function CatalogDeactivationConfirm({ name, used, message, ...dialog }: {
  name: string;
  used: boolean;
  /** Lo que frena la confirmación, en lugar de lo que va a pasar. */
  message?: string;
} & Pick<ComponentProps<typeof ConfirmDialog>, "open" | "onOpenChange" | "onConfirm" | "pending" | "returnFocusTo">) {
  const { t } = useTranslation("forms");
  return <ConfirmDialog {...dialog} title={t("catalog.deactivateDialog.title", { name })} wrapLongWords
    notice={<DialogDescription role="status" aria-live="polite">
      {message ?? t(used ? "catalog.deactivateDialog.usedDescription" : "catalog.deactivateDialog.description")}
    </DialogDescription>}
    confirmLabel={t("catalog.actions.deactivate")} confirmDisabledReason={message} destructive pendingLabel={t("catalog.deactivating")} />;
}

export interface CatalogDeactivationTarget extends CatalogSeen {
  readonly label: string;
  readonly trigger: HTMLElement | null;
}

/** «Dar de baja» desde el listado: lee el catálogo al abrirse y confirma sobre esa versión. */
export function CatalogDeactivationDialog({ target, onClose, onDone }: {
  target: CatalogDeactivationTarget;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation(["forms", "errors"]);
  const client = useQueryClient();
  // Una relectura mientras se confirma no reemplaza la versión que se está viendo.
  const read = useQuery({
    queryKey: [...catalogsQueryRoot, "deactivation", target.id], queryFn: ({ signal }) => fetchCatalog(target.id, signal),
    gcTime: 0, staleTime: "static", retry: false, meta: { silent: true, refreshesScreenOnForbidden: true },
  });
  const deactivate = useMutation({
    mutationFn: toggleCatalogActive, retry: false,
    // Tras un error de red no se sabe si entró: se dice acá y se vuelve a abrir, que lee de nuevo.
    meta: { handlesError: true },
    onError: (error) => { if (isPermissionLossError(error)) void client.invalidateQueries(); },
    onSuccess: () => { void refreshCatalogs(client, target.id); },
  });
  const catalog = read.isFetchedAfterMount ? read.data : undefined;
  const changed = catalog && !isCatalogAsSeen(catalog, target);
  const failure = deactivate.error ?? read.error;
  const message = changed || isConcurrencyConflict(failure) ? t("forms:catalog.activation.changed")
    : failure ? apiErrorMessage(failure, t)
      : catalog ? undefined : t("forms:catalog.activation.loading");
  return <CatalogDeactivationConfirm open name={target.label} used={Boolean(catalog?.usedByCount)} message={message}
    pending={deactivate.isPending} returnFocusTo={target.trigger}
    onOpenChange={(open) => {
      if (open) return;
      if (changed || failure) void refreshCatalogs(client, target.id);
      onClose();
    }}
    onConfirm={() => {
      if (!catalog || message || deactivate.isPending || deactivate.isSuccess) return;
      deactivate.mutate(catalog, { onSuccess: () => {
        toastSuccess(t("forms:catalog.deactivated"));
        onClose();
        onDone();
      } });
    }} />;
}
