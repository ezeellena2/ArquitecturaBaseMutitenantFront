import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import {
  assistantProposalParam, useAssistantProposal, useAssistantProposalQuery, type AssistantActionKey, type AssistantProposal,
} from "@/shared/assistant-actions";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { fetchFormFolderDetail, folderOptionLabel, formFolderDetailQueryKey } from "../../api/folders";
import { assignmentProposalBase, folderProposalBase, toProposedFolder } from "../../lib/folderProposal";
import { AssignFoldersDialog } from "./AssignFoldersDialog";
import { DeleteFolderDialog } from "./DeleteFolderDialog";
import { FolderDialogHeader, FolderReadFailure, type AssignmentProposal } from "./FolderDialogParts";
import { isTargetGone } from "./folderErrors";
import { FolderFormDialog } from "./FolderFormDialog";
import { FolderFormsDialog } from "./FolderFormsDialog";
import { MoveFolderDialog } from "./MoveFolderDialog";

// Las siete acciones de carpetas que propone el Asistente (E26, B6; ADR 0068 §9): cada una abre el diálogo de siempre sobre el Inicio
// o el asistente del teléfono, con lo propuesto cargado y sin guardar. Guardar pasa la tarjeta a aplicada y vuelve a leer la pantalla
// de abajo (`onSaved`). Sin permiso, reemplazada o ya guardada no abre: lo dice la tarjeta (`AssistantProposalDialog`).

interface ProposalDialogProps {
  readonly onClose: () => void;
  readonly onSaved?: () => Promise<unknown>;
}

type Ready<T> = Extract<AssistantProposal<T>, { status: "ready" }>;

/** La propuesta como estaba al abrir: otra lectura no cambia lo que se muestra. La que no se puede mostrar cierra. */
function useOpenedProposal<T>(proposal: AssistantProposal<T>, onClose: () => void): Ready<T> | undefined {
  const [opened, setOpened] = useState<Ready<T>>();
  if (!opened && proposal.status === "ready") setOpened(proposal);
  const refused = !opened && !["ready", "waiting", "loading"].includes(proposal.status);
  useEffect(() => {
    if (refused) onClose();
  }, [refused, onClose]);
  return opened;
}

/** La propuesta de la dirección, que quien abre el diálogo ya leyó: de acá sale sobre qué es. */
function useReadProposal() {
  const [params] = useSearchParams();
  return useAssistantProposalQuery(params.get(assistantProposalParam), { readOnMount: false }).data;
}

const changedSince = ({ proposal }: Ready<unknown>) => proposal.baseVersion != null && proposal.baseVersion !== proposal.target?.version;

/** Borrar y asignar no pasan campos a un formulario: alcanza con el destino y con lo que suma y quita (`changes`). */
const withoutFields = (): true => true;

export function CreateFolderProposalDialog({ onClose, onSaved }: ProposalDialogProps) {
  const opened = useOpenedProposal(useAssistantProposal("formfolders.create@1", toProposedFolder), onClose);
  if (!opened) return null;
  const { name, icon, parent } = opened.formValues;
  return (
    <FolderFormDialog
      mode="create"
      parentFolder={parent && { id: parent.id, name: parent.label }}
      proposal={{ name, icon, parentDoubt: opened.doubtOf("parentFolder"), send: opened.send }}
      onCreated={() => void onSaved?.()}
      onClose={onClose}
    />
  );
}

/** Editar y mover parten de la carpeta como estaba al abrir, leída antes: si no se puede, se dice por qué. */
function useProposedFolder() {
  const target = useReadProposal()?.target;
  const read = useQuery({
    queryKey: formFolderDetailQueryKey(target?.id ?? ""),
    queryFn: ({ signal }) => fetchFormFolderDetail(target!.id, signal),
    enabled: Boolean(target),
    staleTime: 0,
    gcTime: 0,
    meta: { silent: true },
  });
  const [folder, setFolder] = useState(read.data);
  if (!folder && read.data) setFolder(read.data);
  const base = useMemo(() => folder && folderProposalBase(folder), [folder]);
  return { target, read, folder, base };
}

/** Desde el primer fallo de esa lectura: el motivo con «Reintentar», o que la carpeta ya no existe. */
function FolderReadDialog({ title, read, onClose }: {
  readonly title: string;
  readonly read: { readonly error: unknown; readonly refetch: () => Promise<unknown> };
  readonly onClose: () => void;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const restoreFocus = useRestoreFocusOnClose();
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent size="sm" aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
        <FolderDialogHeader title={title} proposed />
        <DialogBody>
          {isTargetGone(read.error) ? <FormError message={t("forms:folders.notFound")} />
            : read.error ? <FolderReadFailure error={read.error} onRetry={() => void read.refetch()} /> : <FormSkeleton zones={1} />}
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>{t("common:actions.close")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EditFolderProposalDialog({ onClose, onSaved }: ProposalDialogProps) {
  const { t } = useTranslation("forms");
  const { read, folder, base } = useProposedFolder();
  const opened = useOpenedProposal(useAssistantProposal("formfolders.edit@1", toProposedFolder, base), onClose);
  if (!opened || !folder) return read.errorUpdateCount > 0 ? <FolderReadDialog title={t("folders.dialogs.editTitle")} read={read} onClose={onClose} /> : null;
  const { name, icon } = opened.formValues;
  return (
    <FolderFormDialog
      mode="edit"
      folder={folder}
      proposal={{ name, icon, folderLabel: folderOptionLabel(folder), changedSince: changedSince(opened), onSaved: (version) => {
        void opened.markApplied(version);
        void onSaved?.();
      } }}
      onClose={onClose}
    />
  );
}

export function MoveFolderProposalDialog({ onClose, onSaved }: ProposalDialogProps) {
  const { t } = useTranslation("forms");
  const { target, read, folder, base } = useProposedFolder();
  const opened = useOpenedProposal(useAssistantProposal("formfolders.move@1", toProposedFolder, base), onClose);
  if (!opened || !folder) return read.errorUpdateCount > 0
    ? <FolderReadDialog title={t("folders.dialogs.moveTitle", { name: target?.label ?? "" })} read={read} onClose={onClose} /> : null;
  const { parent, icon } = opened.formValues;
  return (
    <MoveFolderDialog
      folder={{ id: folder.id, name: folderOptionLabel(folder), parentFolderId: folder.parentFolderId ?? null, parentName: folder.parentName ?? null,
        systemKey: folder.systemKey ?? null, version: folder.version }}
      proposal={{ parent: parent && { id: parent.id, name: parent.label }, icon: icon === folder.icon ? undefined : icon,
        doubt: opened.doubtOf("parentFolder"), changedSince: changedSince(opened), onSaved: (version) => {
          void opened.markApplied(version);
          void onSaved?.();
        } }}
      onClose={onClose}
    />
  );
}

export function DeleteFolderProposalDialog({ onClose, onSaved }: ProposalDialogProps) {
  const opened = useOpenedProposal(useAssistantProposal("formfolders.remove@1", withoutFields), onClose);
  const target = opened?.proposal.target;
  if (!opened || !target) return null;
  return (
    <DeleteFolderDialog
      folder={{ id: target.id, name: target.label }}
      proposed
      onDeleted={() => {
        void opened.markApplied();
        void onSaved?.();
      }}
      onClose={onClose}
    />
  );
}

/** Lo que una propuesta suma y quita, con el nombre de cada uno, y el destino que nombra. */
function useAssignmentProposal(action: AssistantActionKey, field: "forms" | "folders", { onClose, onSaved }: ProposalDialogProps) {
  const read = useReadProposal();
  const base = useMemo(() => read && assignmentProposalBase(read.values, field), [read, field]);
  const opened = useOpenedProposal(useAssistantProposal(action, withoutFields, base), onClose);
  const target = opened?.proposal.target;
  if (!opened || !target) return undefined;
  const changes = opened.changes.lists.find((list) => list.field === field);
  const proposal: AssignmentProposal = {
    added: changes?.added ?? [],
    removed: changes?.removed ?? [],
    doubtOf: (id) => opened.doubtOf(field, id),
    changedSince: changedSince(opened),
    onSaved: (version) => {
      void opened.markApplied(version);
      void onSaved?.();
    },
  };
  return { target, proposal };
}

export function FolderFormsProposalDialog(props: ProposalDialogProps) {
  const opened = useAssignmentProposal("formfolders.forms.assign@1", "forms", props);
  if (!opened) return null;
  const { target, proposal } = opened;
  return <FolderFormsDialog folder={{ id: target.id, name: target.label, version: target.version }} proposal={proposal} onClose={props.onClose} />;
}

function AssignFoldersProposalDialog({ kind, action, ...props }: ProposalDialogProps & { readonly kind: "form" | "catalog"; readonly action: AssistantActionKey }) {
  const { data: me } = useCurrentUser();
  const opened = useAssignmentProposal(action, "folders", props);
  if (!opened) return null;
  const { target, proposal } = opened;
  return (
    <AssignFoldersDialog
      kind={kind}
      targetId={target.id}
      targetName={target.label}
      canManageFolders={me?.effectivePermissions.organization.includes("forms.manage") ?? false}
      proposal={proposal}
      onClose={props.onClose}
    />
  );
}

export function FormFoldersProposalDialog(props: ProposalDialogProps) {
  return <AssignFoldersProposalDialog {...props} kind="form" action="forms.folders.assign@1" />;
}

export function CatalogFoldersProposalDialog(props: ProposalDialogProps) {
  return <AssignFoldersProposalDialog {...props} kind="catalog" action="formcatalogs.folders.assign@1" />;
}
