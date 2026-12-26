import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { assistantProposalAlreadySaved } from "@/shared/assistant-actions";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useSingleSend } from "@/shared/hooks/useSingleSend";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/shared/ui/dialog";
import { EmojiPickerView } from "@/shared/ui/EmojiPickerView";
import { folderEmoji } from "@/shared/ui/emojis/emojis";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Picker } from "@/shared/ui/Picker";
import { toastSuccess } from "@/shared/ui/sonner";
import { fetchFormFolderDetail, updateFormFolder } from "../../api/folders";
import { fetchForms, formsDefinitionsQueryRoot } from "../../api/forms";
import type { FormFolderCreatedResponse, FormSummaryResponse, UpdateFormFolderRequest } from "../../api/types";
import { invalidateFolderCaches } from "../../lib/folderNavigation";
import { isFormActivePublished } from "../../lib/formLifecycle";
import { formLimits } from "../../lib/formLimits";
import { FolderDialogHeader, FolderReloadNotice, ProposalReasons, ProposedName } from "./FolderDialogParts";
import { folderFieldErrors, missingFormsOf } from "./folderErrors";
import { FolderFields } from "./FolderFields";
import { useCreateFolder, type ProposalSend } from "./useCreateFolder";
import { useFolderFields, type FolderFieldValues } from "./useFolderFields";
import { useFolderReload } from "./useFolderReload";

export interface EditableFolder {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly systemKey?: string | null;
  readonly version: number;
}

/** Lo que propone el Asistente (ADR 0068 §9): entra en los campos sin guardar, y se manda lo que se ve. */
export interface FolderFormProposal extends FolderFieldValues {
  /** La duda de la carpeta donde iría la nueva. */
  readonly parentDoubt?: string;
  /** Cuál se edita, como está guardada: el nombre propuesto puede ser otro. */
  readonly folderLabel?: string;
  /** La carpeta cambió desde que se preparó la propuesta. */
  readonly changedSince?: boolean;
  /** Crear guarda con la clave de la propuesta. */
  readonly send?: ProposalSend;
  /** Editar avisa la versión nueva. */
  readonly onSaved?: (version: number) => void;
}

const formPickerResource: ResourceOptions<FormSummaryResponse> = {
  queryKeyRoot: [...formsDefinitionsQueryRoot, "folder-create-picker"],
  id: (item) => item.id,
  queryFn: ({ page, pageSize, search }, signal) => fetchForms({ page, pageSize, search: search || undefined, sort: "name" }, signal),
};

export interface FolderFormDialogProps {
  readonly mode: "create" | "edit";
  readonly parentFolder?: { readonly id: string; readonly name: string } | null;
  readonly folder?: EditableFolder;
  readonly proposal?: FolderFormProposal;
  readonly onClose: () => void;
  readonly onCreated?: (created: FormFolderCreatedResponse) => void;
  readonly returnFocusTo?: HTMLElement | null;
}

/**
 * «Nueva carpeta», «Nueva subcarpeta» y «Editar carpeta» (CM2 y CM4, E26). «Cambiar ícono» reemplaza la vista de este mismo
 * diálogo, y desde ahí Escape y la ✕ vuelven a los campos, con lo cargado. Al editar, un 409 conserva lo escrito.
 */
export function FolderFormDialog({ mode, parentFolder = null, folder, proposal, onClose, onCreated, returnFocusTo }: FolderFormDialogProps) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const client = useQueryClient();
  const formId = useId();
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const once = useSingleSend();

  const [base, setBase] = useState({ name: folder?.name ?? "", icon: folder?.icon || folderEmoji, version: folder?.version });
  const fields = useFolderFields(proposal ?? base);
  const [formIds, setFormIds] = useState<string[]>([]);
  const [formsOpened, setFormsOpened] = useState(false);
  const [missingForms, setMissingForms] = useState(0);
  const forms = useResourceOptions(formPickerResource, mode === "create" && formsOpened);

  const create = useCreateFolder(proposal?.send);
  const update = useMutation({
    mutationFn: (body: UpdateFormFolderRequest) => updateFormFolder(folder!.id, body),
    meta: { handlesError: true },
  });
  const reload = useFolderReload(() => fetchFormFolderDetail(folder!.id), (latest) => {
    const saved = { name: latest.name, icon: latest.icon || folderEmoji, version: latest.version };
    fields.adopt(base, saved);
    setBase(saved);
    update.reset();
  });

  const saving = create.isPending || update.isPending;
  const failure = create.error ?? update.error;
  const wait = useRetryAfterOf(failure);
  // Otra pestaña ya guardó la misma propuesta (el 409 de `attempts`).
  const alreadySaved = assistantProposalAlreadySaved(create.error) !== undefined;
  const closed = reload.gone || alreadySaved;
  const errors = folderFieldErrors(saving || closed || reload.changed ? null : failure, t);
  const isDirty = fields.name !== base.name || fields.icon !== base.icon;

  function clearErrors() {
    setMissingForms(0);
    if (create.error) create.reset();
    if (update.error) update.reset();
  }

  /** Alguno de los formularios elegidos se borró mientras tanto: sale de lo elegido y se avisa. */
  function dropForms(missing: readonly unknown[]) {
    setFormIds((current) => current.filter((id) => !missing.includes(id)));
    create.reset();
    setMissingForms(missing.length);
    void client.invalidateQueries({ queryKey: formPickerResource.queryKeyRoot });
  }

  async function submit(form: HTMLFormElement) {
    if (saving || wait.isRunning || closed || reload.changed || folder && !isDirty || !fields.validate(form)) return;
    setMissingForms(0);
    try {
      if (folder) {
        const saved = await update.mutateAsync({ name: fields.name, icon: fields.icon, version: base.version });
        toastSuccess(t("forms:folders.toasts.updated"));
        proposal?.onSaved?.(saved.version);
      } else {
        const created = await create.mutateAsync({ name: fields.name, icon: fields.icon, parentFolderId: parentFolder?.id ?? null,
          formIds: formIds.length > 0 ? formIds : undefined });
        toastSuccess(t("forms:folders.toasts.created"));
        onCreated?.(created);
      }
      void invalidateFolderCaches(client);
      onClose();
    } catch (error) {
      const missing = missingFormsOf(error);
      if (missing.length > 0) dropForms(missing);
      else reload.failed(error);
    }
  }

  const formOption = (item: FormSummaryResponse) => ({ value: item.id, label: item.name,
    description: isFormActivePublished(item) ? undefined : t("forms:forms.status.draft") });
  const title = t(folder ? "forms:folders.dialogs.editTitle"
    : parentFolder ? "forms:folders.dialogs.createSubfolderTitle" : "forms:folders.dialogs.createTitle");
  const place = parentFolder?.name ?? proposal?.folderLabel;

  return (
    <Dialog open onOpenChange={(open) => { if (open || saving) return; if (fields.picking) fields.closePicker(); else onClose(); }}>
      <DialogContent size={folder && !fields.picking ? "sm" : "default"} showCloseButton={!saving} aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
        {fields.picking ? (
          <EmojiPickerView value={fields.icon} onCancel={fields.closePicker}
            onChoose={(icon) => { fields.change({ icon }); clearErrors(); fields.closePicker(); }} />
        ) : (
          <>
            <FolderDialogHeader title={title} proposed={Boolean(proposal)} />
            <DialogBody>
              {alreadySaved ? <Banner tone="success">{t("common:assistantProposal.alreadySaved")}</Banner> : null}
              <FolderReloadNotice reload={reload} changed={t("forms:folders.dialogs.conflictFields")} />
              {proposal?.changedSince && !closed ? <Banner tone="warning">{t("forms:folders.dialogs.changedSince")}</Banner> : null}
              <FormError message={missingForms > 0 ? t("forms:folders.dialogs.formsMissing", countOf(format, missingForms)) : errors.general} />
              {closed ? null : (
                <form id={formId} noValidate className="flex flex-col gap-3.5"
                  onSubmit={(event) => { event.preventDefault(); void once(() => submit(event.currentTarget)); }}>
                  {folder?.systemKey ? <FormError tone="info" message={t("forms:folders.systemNote")} /> : null}
                  {place ? (
                    <div className="flex flex-col gap-1.5">
                      <DetailGrid items={[{ key: "folder", label: t("forms:folders.fields.folder"),
                        value: <ProposedName name={place} doubt={proposal?.parentDoubt} /> }]} />
                      <ProposalReasons doubts={[proposal?.parentDoubt]} />
                    </div>
                  ) : null}
                  <FolderFields fields={fields} saving={saving} errors={errors} onEdit={clearErrors} />
                  {folder ? null : (
                    <FormField label={t("forms:folders.fields.initialForms")} help={t("forms:folders.fields.initialFormsHelp")}>
                      <Picker
                        multiple
                        value={formIds}
                        onChange={(next) => { setFormIds(next); clearErrors(); }}
                        options={forms.items.map(formOption)}
                        selectedOptions={forms.knownItems.filter((item) => formIds.includes(item.id)).map(formOption)}
                        remote={forms.remote}
                        max={formLimits.folderForms}
                        onOpenChange={(open) => { if (open) setFormsOpened(true); }}
                        disabled={saving}
                      />
                    </FormField>
                  )}
                </form>
              )}
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
                {t(closed ? "common:actions.close" : "common:actions.cancel")}
              </Button>
              {closed ? null : (
                <Button
                  form={formId}
                  type="submit"
                  disabled={Boolean(folder) && !isDirty || wait.isRunning}
                  disabledReason={reload.changed ? t("forms:folders.dialogs.conflictReason") : undefined}
                  pending={saving}
                  pendingLabel={t(folder ? "forms:folders.dialogs.saving" : "forms:folders.dialogs.creating")}
                >
                  {wait.label ?? t(folder ? "common:actions.save" : "forms:folders.dialogs.createConfirm")}
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
