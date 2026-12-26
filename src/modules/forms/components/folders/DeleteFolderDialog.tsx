import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useFormat } from "@/shared/format/useFormat";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useSingleSend } from "@/shared/hooks/useSingleSend";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { toastSuccess } from "@/shared/ui/sonner";
import { deleteFormFolder, fetchFormFolderDetail, folderOptionLabel, formFolderDetailQueryKey } from "../../api/folders";
import { invalidateFolderCaches } from "../../lib/folderNavigation";
import { FolderDialogHeader, FolderReadFailure, FolderReloadNotice } from "./FolderDialogParts";
import { isTargetGone } from "./folderErrors";
import { useFolderReload } from "./useFolderReload";

export interface DeletableFolder {
  readonly id: string;
  readonly name: string;
}

/**
 * «¿Borrar «X»?» (CM4, decisión 3 del 25/12/2026): cuenta lo que incluye, leído al abrir, y dice que los formularios y catálogos se
 * conservan. Sin ✕ y con el foco en «Cancelar» (161). Si la carpeta cambió, hay que volver a leer lo que incluye antes de borrarla.
 */
export function DeleteFolderDialog({ folder, proposed = false, onClose, onDeleted, returnFocusTo }: {
  readonly folder: DeletableFolder;
  /** Abierto desde una propuesta del Asistente (ADR 0068 §9). */
  readonly proposed?: boolean;
  readonly onClose: () => void;
  readonly onDeleted?: () => void;
  readonly returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const client = useQueryClient();
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const once = useSingleSend();
  const cancel = useRef<HTMLButtonElement>(null);

  const detail = useQuery({
    queryKey: formFolderDetailQueryKey(folder.id),
    queryFn: ({ signal }) => fetchFormFolderDetail(folder.id, signal),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    meta: { silent: true },
  });
  const remove = useMutation({
    mutationFn: (version: number) => deleteFormFolder(folder.id, version),
    meta: { handlesError: true },
  });
  const reload = useFolderReload(() => detail.refetch({ throwOnError: true }), () => remove.reset());

  const wait = useRetryAfterOf(remove.error);
  const saved = detail.data;
  // Mientras se borra, una relectura ya puede dar 404: es lo que se pidió, no que otra persona se adelantó.
  const gone = !remove.isPending && (reload.gone || isTargetGone(detail.error));
  const locked = saved?.canDelete === false;

  async function confirmDelete() {
    if (!saved || locked || gone || reload.changed || remove.isPending || wait.isRunning) return;
    try {
      await remove.mutateAsync(saved.version);
      toastSuccess(t("forms:folders.toasts.deleted"));
      void invalidateFolderCaches(client);
      onDeleted?.();
      onClose();
    } catch (error) {
      reload.failed(error);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !remove.isPending) onClose(); }}>
      <DialogContent size="sm" showCloseButton={false} aria-describedby={undefined} onCloseAutoFocus={restoreFocus}
        onOpenAutoFocus={(event) => { event.preventDefault(); cancel.current?.focus(); }}>
        <FolderDialogHeader title={t("forms:folders.dialogs.deleteTitle", { name: saved ? folderOptionLabel(saved) : folder.name })} proposed={proposed} />
        <DialogBody>
          {gone ? <FormError message={t("forms:folders.notFound")} /> : (
            <>
              <FolderReloadNotice reload={reload} changed={t("forms:folders.dialogs.conflictDelete")} />
              <FormError message={remove.error && !reload.changed && !remove.isPending ? apiErrorMessage(remove.error, t) : null} />
              {saved ? (
                <>
                  <DetailGrid items={[
                    { key: "subfolders", label: t("forms:folders.dialogs.deleteSubfolders"), value: format.formatInteger(saved.subfolderCount) },
                    { key: "forms", label: t("forms:folders.dialogs.deleteForms"), value: format.formatInteger(saved.formCount) },
                    { key: "catalogs", label: t("forms:folders.dialogs.deleteCatalogs"), value: format.formatInteger(saved.catalogCount) },
                  ]} />
                  <FormError tone="warning" role="status" message={t(locked ? "forms:folders.systemLocked" : "forms:folders.dialogs.deleteDescription")} />
                </>
              ) : detail.isPending ? <FormSkeleton zones={1} />
                : <FolderReadFailure error={detail.error} onRetry={() => void detail.refetch()} />}
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <Button ref={cancel} type="button" variant="outline" disabled={remove.isPending} onClick={onClose}>
            {t(gone ? "common:actions.close" : "common:actions.cancel")}
          </Button>
          {saved && !gone ? (
            <Button
              type="button"
              variant="destructive"
              disabled={locked || wait.isRunning}
              disabledReason={reload.changed ? t("forms:folders.dialogs.conflictReason") : undefined}
              pending={remove.isPending}
              pendingLabel={t("forms:folders.dialogs.deleting")}
              onClick={() => void once(confirmDelete)}
            >
              {wait.label ?? t("forms:folders.dialogs.deleteConfirm")}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
