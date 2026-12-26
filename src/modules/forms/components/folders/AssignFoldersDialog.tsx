import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Fragment, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useSingleSend } from "@/shared/hooks/useSingleSend";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/shared/ui/dialog";
import { EmojiPickerView } from "@/shared/ui/EmojiPickerView";
import { FormError } from "@/shared/ui/FormError";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { toastSuccess } from "@/shared/ui/sonner";
import {
  catalogAssignedFoldersQueryKey,
  fetchCatalogAssignedFolders,
  fetchFormAssignedFolders,
  folderOptionLabel,
  formAssignedFoldersQueryKey,
  formFolderOptions,
  updateCatalogAssignedFolders,
  updateFormAssignedFolders,
} from "../../api/folders";
import type { FormFolderCreatedResponse, FormFolderOptionRow } from "../../api/types";
import { useFoldersById } from "../../hooks/useFoldersById";
import { invalidateFolderCaches } from "../../lib/folderNavigation";
import { selectedFolders, selectionOn, toggleFolder, type FolderSelection } from "../../lib/folderSelection";
import {
  FolderCheckList, FolderCheckRow, FolderDialogHeader, FolderReadFailure, FolderReloadNotice, FolderSearch, ProposedChanges,
  type AssignmentProposal,
} from "./FolderDialogParts";
import { findMissingFolders, folderFieldErrors, isFolderMissing, isTargetGone } from "./folderErrors";
import { FolderFields } from "./FolderFields";
import { useCreateFolder } from "./useCreateFolder";
import { useFolderFields } from "./useFolderFields";
import { useFolderReload } from "./useFolderReload";

export interface AssignFoldersDialogProps {
  readonly kind: "form" | "catalog";
  readonly targetId: string;
  readonly targetName: string;
  readonly canManageFolders: boolean;
  readonly proposal?: AssignmentProposal;
  readonly onClose: () => void;
  readonly returnFocusTo?: HTMLElement | null;
}

/**
 * «Carpetas de «X»» de un formulario o un catálogo (CM3, E26). Lo asignado va primero y tildado, esté o no en la página. Se guarda
 * lo que la persona marcó y desmarcó sobre lo que había al empezar: lo que otra asignó mientras tanto da un 409 y no se pierde.
 * «Nueva carpeta», para quien administra formularios, reemplaza la vista de este diálogo y deja la carpeta nueva marcada.
 */
export function AssignFoldersDialog({ kind, targetId, targetName, canManageFolders, proposal, onClose, returnFocusTo }: AssignFoldersDialogProps) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const client = useQueryClient();
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const once = useSingleSend();
  const createFormId = useId();
  const catalog = kind === "catalog";

  const [draft, setDraft] = useState<FolderSelection | null>(null);
  const [missingFolders, setMissingFolders] = useState(0);
  const [created, setCreated] = useState<readonly FormFolderOptionRow[]>([]);
  const [creating, setCreating] = useState<"never" | "open" | "closed">("never");
  const fields = useFolderFields();
  const create = useCreateFolder();

  const assigned = useQuery({
    queryKey: catalog ? catalogAssignedFoldersQueryKey(targetId) : formAssignedFoldersQueryKey(targetId),
    queryFn: ({ signal }) => (catalog ? fetchCatalogAssignedFolders(targetId, signal) : fetchFormAssignedFolders(targetId, signal)),
    staleTime: 0,
    gcTime: 0,
    meta: { silent: true },
  });
  const optionsResource = useMemo(() => formFolderOptions({ scope: catalog ? "catalogs" : "forms" }), [catalog]);
  const options = useResourceOptions(optionsResource);

  // Lo propuesto entra una vez, sobre la primera lectura; desde ahí, la persona lo cambia como siempre.
  const [proposed, setProposed] = useState(false);
  if (proposal && !proposed && assigned.data) {
    setProposed(true);
    setDraft(selectionOn(assigned.data, proposal.added.map((option) => option.id), proposal.removed.map((option) => option.id)));
  }

  // Sin cambios se sigue a lo guardado; con el primero, la base queda fija.
  const base = draft?.base ?? assigned.data;
  const names = useFoldersById([...new Set([...(base?.folderIds ?? []), ...(proposal?.added.map((option) => option.id) ?? [])])], base !== undefined);
  const known = new Map([...options.knownItems, ...created].map((folder) => [folder.id, folder] as const));

  const save = useMutation({
    mutationFn: (selection: FolderSelection) => {
      const body = { revision: selection.base.revision, folderIds: selectedFolders(selection) };
      return catalog ? updateCatalogAssignedFolders(targetId, body) : updateFormAssignedFolders(targetId, body);
    },
    meta: { handlesError: true },
  });
  const checkFolders = useMutation({ mutationFn: findMissingFolders, meta: { handlesError: true } });
  const reload = useFolderReload(() => assigned.refetch({ throwOnError: true }), ({ data }) => {
    if (data) setDraft((current) => current && selectionOn(data, current.added, current.removed));
    save.reset();
  });

  const saving = save.isPending || checkFolders.isPending;
  const wait = useRetryAfterOf(save.error);
  const createWait = useRetryAfterOf(create.error);
  const createErrors = folderFieldErrors(create.error, t);
  const gone = reload.gone || isTargetGone(assigned.error);

  const searching = options.remote.search.trim() !== "";
  const unnamed = base?.folderIds.some((id) => !known.has(id)) ?? false;
  // Un fallo borra la lista solo si no hay qué mostrar: una casilla sin tildar diría que no está en esa carpeta.
  const readError = (!base && assigned.error) || (options.items.length === 0 && options.error) || (unnamed && names.error) || null;
  const reading = !base || options.isPending || unnamed && names.isPending;

  const selected = new Set(draft ? selectedFolders(draft) : base?.folderIds);
  const onPage = new Set(options.items.map((folder) => folder.id));
  const first = new Set(searching ? [] : [...(base?.folderIds ?? []), ...(draft?.added.filter((id) => !onPage.has(id)) ?? [])]);
  const rows = [
    ...[...first].flatMap((id) => known.get(id) ?? [])
      .sort((left, right) => folderOptionLabel(left).localeCompare(folderOptionLabel(right), format.culture ?? undefined)),
    ...options.items.filter((folder) => !first.has(folder.id)),
  ];
  const optionOf = (id: string) => {
    const folder = known.get(id);
    return { id, label: folder ? folderOptionLabel(folder) : [...(proposal?.added ?? []), ...(proposal?.removed ?? [])].find((option) => option.id === id)?.label ?? "" };
  };

  function toggle(id: string) {
    if (!base) return;
    setDraft(toggleFolder(draft ?? { base, added: [], removed: [] }, id));
    setMissingFolders(0);
    if (save.error) save.reset();
  }

  function retryRead() {
    if (assigned.isError) void assigned.refetch();
    if (options.isError) options.remote.onRetry();
    if (names.error) void names.refetch();
  }

  /** Alguna de las marcadas se borró mientras tanto: sale de lo marcado y se avisa. */
  async function dropMissingFolders(selection: FolderSelection) {
    const missing = await checkFolders.mutateAsync(selection.added).catch((): string[] => []);
    if (missing.length === 0) return;
    setDraft(selectionOn(selection.base, selection.added.filter((id) => !missing.includes(id)), selection.removed));
    setMissingFolders(missing.length);
    save.reset();
    void invalidateFolderCaches(client);
  }

  async function submit() {
    if (!draft || saving || wait.isRunning || reload.changed || gone) return;
    setMissingFolders(0);
    try {
      const saved = await save.mutateAsync(draft);
      toastSuccess(t("forms:folders.toasts.assignedUpdated"));
      proposal?.onSaved(saved.version);
      void invalidateFolderCaches(client);
      onClose();
    } catch (error) {
      if (isFolderMissing(error)) await dropMissingFolders(draft);
      else reload.failed(error);
    }
  }

  function leaveCreate() {
    setCreating("closed");
    fields.reset();
    create.reset();
  }

  function onCreated(folder: FormFolderCreatedResponse) {
    toastSuccess(t("forms:folders.toasts.created"));
    // Se marca y se nombra con la respuesta del alta, sin esperar otra lectura.
    setCreated((current) => [...current, { id: folder.id, parentFolderId: null, parentName: null, name: folder.name, icon: folder.icon, systemKey: null }]);
    if (base) setDraft(selectionOn(base, [...(draft?.added ?? []), folder.id], draft?.removed ?? []));
    options.remote.onSearch("");
    leaveCreate();
    void invalidateFolderCaches(client);
  }

  async function submitCreate(form: HTMLFormElement) {
    if (create.isPending || createWait.isRunning || !fields.validate(form)) return;
    // Si falla, el motivo queda en los campos (`createErrors`).
    const folder = await create.mutateAsync({ name: fields.name, icon: fields.icon, parentFolderId: null }).catch(() => null);
    if (folder) onCreated(folder);
  }

  const assignView = (
    <Fragment key="assign">
      <FolderDialogHeader title={t("forms:folders.dialogs.assignTitle", { name: targetName })} proposed={Boolean(proposal)} />
      <DialogBody>
        {gone ? <FormError message={t(catalog ? "forms:folders.dialogs.assignCatalogGone" : "forms:folders.dialogs.assignFormGone")} /> : (
          <>
            <FolderReloadNotice reload={reload} changed={t("forms:folders.dialogs.conflictMessage")} />
            {proposal?.changedSince ? <Banner tone="warning">{t("forms:folders.dialogs.assignChangedSince", { name: targetName })}</Banner> : null}
            <FormError message={missingFolders > 0 ? t("forms:folders.dialogs.assignMissing", countOf(format, missingFolders))
              : save.error && !saving && !reload.changed ? apiErrorMessage(save.error, t) : null} />
            {proposal && draft ? <ProposedChanges added={draft.added.map(optionOf)} removed={draft.removed.map(optionOf)} doubtOf={proposal.doubtOf} /> : null}
            <FolderSearch label={t("forms:folders.dialogs.assignSearch")} value={options.remote.search} onChange={options.remote.onSearch} />
            {readError ? <FolderReadFailure error={readError} onRetry={retryRead} />
              : reading ? searching ? <p role="status" className="py-6 text-center text-sm text-[var(--t2)]">{t("common:picker.searching")}</p> : <FormSkeleton zones={1} />
                : rows.length === 0 ? (
                  <p role="status" className="py-6 text-center text-sm text-[var(--t2)] wrap-anywhere">
                    {searching ? t("forms:folders.dialogs.assignNoMatches", { search: options.remote.search.trim() }) : t("forms:folders.menuEmpty")}
                  </p>
                ) : (
                  <FolderCheckList label={t("forms:folders.section")}>
                    {rows.map((folder) => (
                      <FolderCheckRow key={folder.id} label={folderOptionLabel(folder)} icon={folder.icon} checked={selected.has(folder.id)}
                        disabled={saving} onToggle={() => toggle(folder.id)} />
                    ))}
                  </FolderCheckList>
                )}
            {options.items.length > 0 && options.error ? <FolderReadFailure error={options.error} onRetry={options.remote.onRetry} /> : null}
            {options.remote.hasMore && !reading ? (
              <Button type="button" variant="outline" size="sm" className="self-start max-md:h-11" disabled={options.remote.loading} onClick={options.remote.onLoadMore}>
                {t("common:picker.more", { count: options.remote.pageSize })}
              </Button>
            ) : null}
            {canManageFolders && base && !readError && (searching || !reading) ? (
              <Button type="button" variant="link" className="self-start max-md:min-h-11" autoFocus={creating === "closed"} disabled={saving} onClick={() => setCreating("open")}>
                <Plus aria-hidden="true" className="size-4" />
                {t("forms:folders.dialogs.assignCreateInline")}
              </Button>
            ) : null}
          </>
        )}
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
          {t(gone ? "common:actions.close" : "common:actions.cancel")}
        </Button>
        {gone ? null : (
          <Button
            type="button"
            disabled={!draft || wait.isRunning || unnamed && names.isPending}
            disabledReason={reload.changed ? t("forms:folders.dialogs.conflictReason") : undefined}
            pending={saving}
            pendingLabel={t("forms:folders.dialogs.saving")}
            onClick={() => void once(submit)}
          >
            {wait.label ?? t("common:actions.save")}
          </Button>
        )}
      </DialogFooter>
    </Fragment>
  );

  const clearCreateError = () => { if (create.error) create.reset(); };
  const createView = (
    <Fragment key="create">
      <FolderDialogHeader title={t("forms:folders.dialogs.createTitle")} />
      <DialogBody>
        <FormError message={createErrors.general} />
        <form id={createFormId} noValidate className="flex flex-col gap-3.5"
          onSubmit={(event) => { event.preventDefault(); void once(() => submitCreate(event.currentTarget)); }}>
          <FolderFields fields={fields} saving={create.isPending} errors={createErrors} onEdit={clearCreateError} />
        </form>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={create.isPending} onClick={leaveCreate}>{t("common:actions.cancel")}</Button>
        <Button form={createFormId} type="submit" disabled={createWait.isRunning} pending={create.isPending} pendingLabel={t("forms:folders.dialogs.creating")}>
          {createWait.label ?? t("forms:folders.dialogs.createConfirm")}
        </Button>
      </DialogFooter>
    </Fragment>
  );

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (open || saving || create.isPending) return;
        // Escape y la ✕ vuelven a la vista anterior; desde la lista, cierran.
        if (fields.picking) fields.closePicker();
        else if (creating === "open") leaveCreate();
        else onClose();
      }}
    >
      <DialogContent showCloseButton={!saving && !create.isPending} aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
        {fields.picking
          ? <EmojiPickerView value={fields.icon} onCancel={fields.closePicker} onChoose={(icon) => { fields.change({ icon }); clearCreateError(); fields.closePicker(); }} />
          : creating === "open" ? createView : assignView}
      </DialogContent>
    </Dialog>
  );
}
