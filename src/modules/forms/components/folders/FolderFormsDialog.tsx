import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import type { AssistantProposalOption } from "@/shared/assistant-actions";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useSingleSend } from "@/shared/hooks/useSingleSend";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { StatusDot } from "@/shared/ui/StatusDot";
import { toastSuccess } from "@/shared/ui/sonner";
import {
  fetchFormFolderAssignableForms,
  fetchFormFolderDetail,
  formFolderAssignableFormsQueryRoot,
  updateFormFolderForms,
} from "../../api/folders";
import type { FormFolderFormOptionRow } from "../../api/types";
import { invalidateFolderCaches } from "../../lib/folderNavigation";
import { formLimits } from "../../lib/formLimits";
import {
  FolderCheckList, FolderCheckRow, FolderDialogHeader, FolderReadFailure, FolderReloadNotice, FolderSearch, ProposedChanges,
  type AssignmentProposal,
} from "./FolderDialogParts";
import { isTargetGone, missingFormsOf } from "./folderErrors";
import { useFolderReload } from "./useFolderReload";

const pageSize = 20;

export interface FolderFormsTarget {
  readonly id: string;
  readonly name: string;
  readonly version: number;
}

/** Lo marcado y lo desmarcado, con el nombre de cada formulario: se conserva al buscar, al pasar de página y ante un 409. */
type Marks = ReadonlyMap<string, string>;

const marksOf = (options: readonly AssistantProposalOption[] = []): Marks => new Map(options.map((option) => [option.id, option.label]));
const optionsOf = (marks: Marks): AssistantProposalOption[] => [...marks].map(([id, label]) => ({ id, label }));

function without(marks: Marks, id: string): Marks {
  return new Map([...marks].filter(([marked]) => marked !== id));
}

/**
 * «Formularios de «X»» (CM2, E26): suma y saca formularios de una carpeta, con búsqueda y páginas del servidor. Manda solo lo que
 * cambió, hasta el tope del contrato por guardado.
 */
export function FolderFormsDialog({ folder, proposal, onClose, returnFocusTo }: {
  readonly folder: FolderFormsTarget;
  readonly proposal?: AssignmentProposal;
  readonly onClose: () => void;
  readonly returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const client = useQueryClient();
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const once = useSingleSend();

  const [version, setVersion] = useState(folder.version);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim());
  // La página es de una búsqueda: otra arranca en la primera.
  const [position, setPosition] = useState({ search: "", page: 1 });
  const page = position.search === debouncedSearch ? position.page : 1;
  const goTo = (next: number) => setPosition({ search: debouncedSearch, page: next });
  const [added, setAdded] = useState<Marks>(() => marksOf(proposal?.added));
  const [removed, setRemoved] = useState<Marks>(() => marksOf(proposal?.removed));
  const [missingForms, setMissingForms] = useState(0);

  const listKey = formFolderAssignableFormsQueryRoot(folder.id);
  const query = useQuery({
    queryKey: [...listKey, { page, pageSize, search: debouncedSearch || undefined }],
    queryFn: ({ signal }) => fetchFormFolderAssignableForms(folder.id, { page, pageSize, search: debouncedSearch || undefined }, signal),
    placeholderData: (previous) => previous,
    meta: { silent: true },
  });
  const save = useMutation({
    mutationFn: () => updateFormFolderForms(folder.id, { version, addFormIds: [...added.keys()], removeFormIds: [...removed.keys()] }),
    meta: { handlesError: true },
  });
  const reload = useFolderReload(() => fetchFormFolderDetail(folder.id), (latest) => {
    setVersion(latest.version);
    save.reset();
    void client.invalidateQueries({ queryKey: listKey });
  });

  const saving = save.isPending;
  const wait = useRetryAfterOf(save.error);
  const gone = !saving && (reload.gone || isTargetGone(query.error));
  const isDirty = added.size > 0 || removed.size > 0;
  const limit = formLimits.folderForms;
  const data = query.data;
  const totalPages = data?.totalPages ?? 1;
  // Si se borró lo último de la página final, se va a la última que tiene filas.
  if (data && !query.isPlaceholderData && data.items.length === 0 && data.totalCount > 0 && totalPages < page) goTo(totalPages);

  const isChecked = (row: FormFolderFormOptionRow) => added.has(row.id) || row.assigned && !removed.has(row.id);
  // Llegado el tope se puede deshacer lo marcado, pero no sumar ni sacar uno más.
  const atLimit = (row: FormFolderFormOptionRow) => isChecked(row)
    ? !added.has(row.id) && removed.size >= limit
    : !removed.has(row.id) && added.size >= limit;

  function toggle(row: FormFolderFormOptionRow) {
    if (isChecked(row)) {
      setAdded(without(added, row.id));
      if (row.assigned) setRemoved(new Map(removed).set(row.id, row.name));
    } else {
      setRemoved(without(removed, row.id));
      if (!row.assigned) setAdded(new Map(added).set(row.id, row.name));
    }
    setMissingForms(0);
    if (save.error) save.reset();
  }

  /** Alguno de los marcados se borró mientras tanto: sale de lo marcado y se avisa. */
  function dropForms(missing: readonly unknown[]) {
    setAdded((current) => new Map([...current].filter(([id]) => !missing.includes(id))));
    setMissingForms(missing.length);
    save.reset();
    void client.invalidateQueries({ queryKey: listKey });
  }

  async function submit() {
    if (!isDirty || saving || wait.isRunning || reload.changed || gone) return;
    setMissingForms(0);
    try {
      const saved = await save.mutateAsync();
      toastSuccess(t("forms:folders.toasts.formsUpdated"));
      proposal?.onSaved(saved.version);
      void invalidateFolderCaches(client);
      onClose();
    } catch (error) {
      const missing = missingFormsOf(error);
      if (missing.length > 0) dropForms(missing);
      else reload.failed(error);
    }
  }

  const saveFailure = save.error && !saving && !reload.changed ? apiErrorMessage(save.error, t) : null;

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent showCloseButton={!saving} aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
        <FolderDialogHeader title={t("forms:folders.dialogs.formsTitle", { name: folder.name })} proposed={Boolean(proposal)} />
        <DialogBody>
          {gone ? <FormError message={t("forms:folders.notFound")} /> : (
            <>
              <FolderReloadNotice reload={reload} changed={t("forms:folders.dialogs.conflictMessage")} />
              {proposal?.changedSince ? <Banner tone="warning">{t("forms:folders.dialogs.changedSince")}</Banner> : null}
              <FormError message={missingForms > 0 ? t("forms:folders.dialogs.formsMissing", countOf(format, missingForms)) : saveFailure} />
              {proposal ? <ProposedChanges added={optionsOf(added)} removed={optionsOf(removed)} doubtOf={proposal.doubtOf} /> : null}
              <FolderSearch label={t("forms:folders.dialogs.formsSearch")} value={search} onChange={setSearch} />
              {added.size >= limit || removed.size >= limit
                ? <FormError tone="info" message={t("forms:folders.dialogs.formsLimit", { n: format.formatInteger(limit) })} /> : null}
              {!data ? query.isPending ? <FormSkeleton zones={1} /> : <FolderReadFailure error={query.error} onRetry={() => void query.refetch()} />
                : data.items.length === 0 ? (
                  <p role="status" className="py-6 text-center text-sm text-[var(--t2)] wrap-anywhere">
                    {debouncedSearch ? t("forms:folders.dialogs.formsNoMatches", { search: debouncedSearch }) : t("forms:folders.dialogs.formsEmpty")}
                  </p>
                ) : (
                  <FolderCheckList label={t("forms:folders.forms")}>
                    {data.items.map((row) => (
                      <FolderCheckRow
                        key={row.id}
                        label={row.name}
                        checked={isChecked(row)}
                        disabled={saving || atLimit(row)}
                        onToggle={() => toggle(row)}
                        aside={row.status === "Draft" ? <StatusDot tone="neutral" className="shrink-0" label={t("forms:forms.status.draft")} /> : undefined}
                      />
                    ))}
                  </FolderCheckList>
                )}
              {data && totalPages > 1 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--t2)]">
                  <Button type="button" variant="outline" size="sm" className="max-md:h-11" disabled={!data.hasPrevious || query.isFetching}
                    onClick={() => goTo(data.page - 1)}>
                    {t("common:pagination.previous")}
                  </Button>
                  <span role="status">{t("common:pagination.page", { page: format.formatInteger(data.page), totalPages: format.formatInteger(totalPages) })}</span>
                  <Button type="button" variant="outline" size="sm" className="max-md:h-11" disabled={!data.hasNext || query.isFetching}
                    onClick={() => goTo(data.page + 1)}>
                    {t("common:pagination.next")}
                  </Button>
                </div>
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
              disabled={!isDirty || wait.isRunning}
              disabledReason={reload.changed ? t("forms:folders.dialogs.conflictReason") : undefined}
              pending={saving}
              pendingLabel={t("forms:folders.dialogs.saving")}
              onClick={() => void once(submit)}
            >
              {wait.label ?? t("common:actions.save")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
