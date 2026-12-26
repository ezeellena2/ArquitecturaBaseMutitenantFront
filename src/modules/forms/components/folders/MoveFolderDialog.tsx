import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useAssistantProposalFieldReview } from "@/shared/assistant-actions";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useSingleSend } from "@/shared/hooks/useSingleSend";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/shared/ui/dialog";
import { Emoji } from "@/shared/ui/Emoji";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Picker, type PickerOption } from "@/shared/ui/Picker";
import { toastSuccess } from "@/shared/ui/sonner";
import { fetchFormFolderDetail, formFolderOptions, moveFormFolder } from "../../api/folders";
import type { MoveFormFolderRequest } from "../../api/types";
import { invalidateFolderCaches } from "../../lib/folderNavigation";
import { FolderDialogHeader, FolderReloadNotice } from "./FolderDialogParts";
import { folderFieldErrors, isFolderMissing } from "./folderErrors";
import { useFolderReload } from "./useFolderReload";

const menuValue = "__menu__";

export interface MovableFolder {
  readonly id: string;
  readonly name: string;
  readonly parentFolderId: string | null;
  /** El nombre y el ícono de donde está: el selector la muestra aunque no esté entre las primeras carpetas. */
  readonly parentName: string | null;
  readonly parentIcon?: string | null;
  readonly systemKey: string | null;
  readonly version: number;
}

interface FolderPlace {
  readonly id: string;
  readonly name: string;
  readonly icon?: string | null;
}

/** El destino que propone el Asistente (ADR 0068 §9), elegido y sin guardar. */
export interface MoveFolderProposal {
  readonly parent: FolderPlace | null;
  /** Un emoji nuevo, si la propuesta también lo cambia. */
  readonly icon?: string;
  readonly doubt?: string;
  readonly changedSince: boolean;
  readonly onSaved: (version: number) => void;
}

/**
 * «Mover «X»» (CM4, E26): al menú, como carpeta propia, o adentro de otra del primer nivel. Un 409 conserva el destino elegido.
 */
export function MoveFolderDialog({ folder, proposal, onClose, onMoved, returnFocusTo }: {
  readonly folder: MovableFolder;
  readonly proposal?: MoveFolderProposal;
  readonly onClose: () => void;
  /** Con la carpeta donde quedó, o `null` si pasó al menú. */
  readonly onMoved?: (parentFolderId: string | null) => void;
  readonly returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const client = useQueryClient();
  const formId = useId();
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const once = useSingleSend();
  const review = useAssistantProposalFieldReview();

  const placeOf = (parentFolderId: string | null | undefined, name: string | null | undefined, icon?: string | null): FolderPlace[] =>
    parentFolderId ? [{ id: parentFolderId, name: name ?? "", icon }] : [];
  const [base, setBase] = useState({ parent: folder.parentFolderId ?? menuValue, version: folder.version });
  const proposedParent = proposal ? proposal.parent?.id ?? menuValue : undefined;
  const [destination, setDestination] = useState(proposedParent ?? base.parent);
  // Dónde está y lo propuesto, con el nombre que ya se conoce: pueden no estar entre las carpetas leídas.
  const [places, setPlaces] = useState(() => [...placeOf(folder.parentFolderId, folder.parentName, folder.parentIcon), ...(proposal?.parent ? [proposal.parent] : [])]);
  const [destinationMissing, setDestinationMissing] = useState(false);

  const rootsResource = useMemo(() => formFolderOptions({ rootsOnly: true, excludeFolderId: folder.id }), [folder.id]);
  const roots = useResourceOptions(rootsResource);
  const move = useMutation({
    mutationFn: (body: MoveFormFolderRequest) => moveFormFolder(folder.id, body),
    meta: { handlesError: true },
  });
  const reload = useFolderReload(() => fetchFormFolderDetail(folder.id), (latest) => {
    const parent = latest.parentFolderId ?? menuValue;
    setDestination((current) => (current === base.parent ? parent : current));
    setPlaces((current) => [...placeOf(latest.parentFolderId, latest.parentName), ...current]);
    setBase({ parent, version: latest.version });
    move.reset();
  });

  // Incluye comprobar, después de un 404, si lo que falta es el destino.
  const saving = move.isPending || reload.pending && !reload.changed;
  const wait = useRetryAfterOf(move.error);
  const isDirty = destination !== base.parent || proposal?.icon !== undefined;
  const failure = saving || reload.changed || reload.gone ? null : move.error;
  const { name: nameTaken } = folderFieldErrors(failure, t);
  const destinationError = destinationMissing ? t("forms:folders.dialogs.moveDestinationMissing")
    : nameTaken ?? (failure instanceof ApiError ? failure.errors?.parentFolderId?.[0] : undefined);
  const doubt = proposal && destination === proposedParent ? review([proposal.doubt]) : undefined;

  const inside = (place: FolderPlace): PickerOption => ({ value: place.id,
    label: t("forms:folders.dialogs.moveInside", { name: place.name }), icon: place.icon ? <Emoji emoji={place.icon} className="size-4.5" /> : undefined });
  const chosen = roots.knownItems.find((item) => item.id === destination) ?? places.find((place) => place.id === destination);

  async function submit() {
    if (saving || wait.isRunning || reload.changed || reload.gone || !isDirty) return;
    const parentFolderId = destination === menuValue ? null : destination;
    try {
      const saved = await move.mutateAsync({ parentFolderId, version: base.version, ...(proposal?.icon ? { icon: proposal.icon } : {}) });
      toastSuccess(t("forms:folders.toasts.moved"));
      proposal?.onSaved(saved.version);
      void invalidateFolderCaches(client);
      onMoved?.(parentFolderId);
      onClose();
    } catch (error) {
      if (!isFolderMissing(error)) {
        reload.failed(error);
        return;
      }
      // No dice cuál falta: si la que se mueve sigue estando, se borró el destino.
      const latest = await reload.start();
      if (!latest) return;
      setDestination(latest.parentFolderId ?? menuValue);
      setDestinationMissing(true);
      void invalidateFolderCaches(client);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent size="sm" showCloseButton={!saving} aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
        <FolderDialogHeader title={t("forms:folders.dialogs.moveTitle", { name: folder.name })} proposed={Boolean(proposal)} />
        <DialogBody>
          <FolderReloadNotice reload={reload} changed={t("forms:folders.dialogs.conflictMessage")} />
          {proposal?.changedSince && !reload.gone ? <Banner tone="warning">{t("forms:folders.dialogs.changedSince")}</Banner> : null}
          <FormError message={failure && !destinationError ? apiErrorMessage(failure, t) : null} />
          {folder.systemKey ? <FormError tone="info" message={t("forms:folders.systemLocked")} /> : reload.gone ? null : (
            <form id={formId} noValidate className="flex flex-col gap-3.5" onSubmit={(event) => { event.preventDefault(); void once(submit); }}>
              <FormField label={t("forms:folders.dialogs.moveDestination")} error={destinationError} warning={doubt?.warning}>
                <Picker
                  value={destination}
                  onChange={(next) => {
                    setDestination(next);
                    setDestinationMissing(false);
                    if (move.error) move.reset();
                  }}
                  first={{ value: menuValue, label: t("forms:folders.dialogs.moveToMenu") }}
                  options={roots.items.map(inside)}
                  selectedOptions={chosen ? [inside(chosen)] : []}
                  remote={roots.remote}
                  adornment={doubt?.adornment}
                  className={doubt?.className}
                  disabled={saving}
                />
              </FormField>
              {proposal?.icon ? <DetailGrid items={[{ key: "icon", label: t("forms:folders.fields.icon"), value: proposal.icon }]} /> : null}
            </form>
          )}
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            {t(folder.systemKey || reload.gone ? "common:actions.close" : "common:actions.cancel")}
          </Button>
          {folder.systemKey || reload.gone ? null : (
            <Button
              form={formId}
              type="submit"
              disabled={!isDirty || wait.isRunning}
              disabledReason={reload.changed ? t("forms:folders.dialogs.conflictReason") : undefined}
              pending={saving}
              pendingLabel={t("forms:folders.dialogs.moving")}
            >
              {wait.label ?? t("forms:folders.dialogs.moveConfirm")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
