import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isNotFoundError, isPermissionLossError, isRateLimitError } from "@/shared/api/errorMessage";
import { organizationReload } from "@/shared/api/organizationAvailability";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Emoji } from "@/shared/ui/Emoji";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { Picker, type PickerOption } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { formsQueryRoot } from "../../api/catalogs";
import { folderOptionLabel, formFolderOptions, formFoldersQueryRoot } from "../../api/folders";
import { formQueryKey } from "../../api/forms";
import { fetchTemplateUseProposal, templatesQueryRoot, templateUseProposalQueryKey, useTemplate as createFromTemplate,
  type FormLibraryDetail, type UseTemplateRequest } from "../../api/templates";
import type { FormFolderOptionRow } from "../../api/types";
import { isValidPrefix, normalizePrefixInput } from "../../lib/formDraft";
import { formLimits } from "../../lib/formLimits";
import { formTabPath } from "../../lib/formTabs";
import { templateLibraryPath } from "../../registration";
import { MaxLengthInput } from "../catalog/CatalogCells";

const noFolderValue = "__none__";

interface CopyDraft {
  readonly name: string;
  readonly prefix: string;
  /** Entera y no solo su id: al cerrar la lista, la página donde se la buscó puede dejar de estar entre las opciones. */
  readonly folder: FormFolderOptionRow | null;
}

/** Adónde va la copia, para mostrarlo: la carpeta elegida, la del sistema o ninguna. */
type Destination = Pick<FormFolderOptionRow, "name" | "icon" | "parentName"> | null;

/** El envío no tuvo una respuesta definitiva: el borrador pudo haberse creado, y repetirlo con la misma clave lo recupera. */
function unansweredSend(error: unknown): boolean {
  return error instanceof ApiError && (error.isNetworkError || error.status >= 500 || error.code === "Request.InProgress");
}

function folderOption(folder: FormFolderOptionRow): PickerOption {
  return { value: folder.id, label: folderOptionLabel(folder), icon: <Emoji emoji={folder.icon} className="size-4.5" /> };
}

function DestinationName({ folder }: { readonly folder: Destination }) {
  const { t } = useTranslation("forms");
  if (!folder) return t("folders.fields.destinationOptional");
  return <span className="inline-flex max-w-full items-center gap-1.5">
    <Emoji emoji={folder.icon} className="size-4.5 shrink-0" />
    <span className="min-w-0 wrap-anywhere">{folderOptionLabel(folder)}</span>
  </span>;
}

/**
 * «Usar plantilla» (A19, E26 F5): nombre, prefijo y carpeta de la copia, o la del sistema si la plantilla trae la suya. Si un
 * envío quedó sin respuesta y se cambió la carpeta, no sale otra copia: «El destino cambió» recupera primero el original.
 */
export function UseTemplateDialog({ template, onClose, create, returnFocusTo }: {
  readonly template: FormLibraryDetail;
  readonly onClose: () => void;
  readonly create?: (body: UseTemplateRequest, key: string) => ReturnType<typeof createFromTemplate>;
  /** El ⋮ de la fila que lo abrió: la opción se fue con el menú. */
  readonly returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const client = useQueryClient();
  const navigate = useNavigate();
  const format = useFormat();
  const form = useId();
  const nameInput = useRef<HTMLInputElement>(null);
  const prefixInput = useRef<HTMLInputElement>(null);
  const sending = useRef(false);
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const [draft, setDraft] = useState<CopyDraft | null>(null);
  const [foldersOpen, setFoldersOpen] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [gone, setGone] = useState(false);
  const [unanswered, setUnanswered] = useState<{ readonly body: UseTemplateRequest; readonly destination: Destination } | null>(null);
  const [destinationChanged, setDestinationChanged] = useState(false);
  const proposal = useQuery({ queryKey: templateUseProposalQueryKey(template.id),
    queryFn: ({ signal }) => fetchTemplateUseProposal(template.id, signal), staleTime: 0, meta: { silent: true } });
  const { isPending } = proposal;
  const systemFolder = proposal.data?.systemFolder ?? null;
  const foldersQuery = useResourceOptions(formFolderOptions({ scope: "forms" }), !systemFolder && foldersOpen);
  const copy = useIdempotentMutation((body: UseTemplateRequest, key) => create ? create(body, key) : createFromTemplate(template.id, body, key), {
    sameOperation: (first, second) =>
      first.name === second.name
      && first.prefix === second.prefix
      && (first.folderId ?? null) === (second.folderId ?? null),
    meta: { handlesError: true }, gcTime: 0,
  });
  const unavailable = gone || isNotFoundError(proposal.error);
  const values: CopyDraft | undefined = draft ?? (proposal.data ? { name: proposal.data.name, prefix: proposal.data.prefix, folder: null } : undefined);
  const destination: Destination = systemFolder ?? values?.folder ?? null;
  const wait = useRetryAfterOf(values ? copy.error : proposal.error);
  const name = values?.name.trim() ?? "";
  const prefix = values?.prefix.trim() ?? "";
  const folderId = systemFolder ? undefined : values?.folder?.id;
  // Con otra carpeta, lo rechazado no es lo que dice el formulario (el original que no se pudo recuperar): va en la franja.
  const rejection = copy.variables?.folderId === folderId ? copy.error : null;
  const nameError = attempted && !name ? t("forms:templateLibrary.nameRequired") : rejection?.errors?.name?.[0];
  const prefixError = attempted && !isValidPrefix(prefix) ? t(prefix ? "forms:formEditor.errors.prefixInvalid" : "forms:lifecycle.copy.required")
    : rejection?.errors?.prefix?.[0] ?? (rejection?.code === "Forms.Definition.PrefixTaken" ? apiErrorMessage(rejection, t) : undefined);
  const folderError = rejection?.code === "Forms.Folder.NotFound" ? apiErrorMessage(rejection, t) : rejection?.errors?.folderId?.[0];

  function change(update: Partial<CopyDraft>) {
    if (!values) return;
    setDraft({ ...values, ...update });
    if (copy.error) copy.reset();
  }

  async function send(body: UseTemplateRequest, target: Destination) {
    if (sending.current) return;
    sending.current = true;
    try {
      const created = await copy.mutateAsync(body);
      client.setQueryData(formQueryKey(created.id), created);
      void client.invalidateQueries({ queryKey: formsQueryRoot });
      onClose();
      void navigate(formTabPath(created.id, "design"));
    } catch (error) {
      // Un límite de uso o un mantenimiento no hicieron nada, y tampoco dicen nada del envío anterior: si quedó sin respuesta, sigue pendiente.
      if (isRateLimitError(error) || organizationReload(error)) return;
      if (unansweredSend(error)) {
        setUnanswered({ body, destination: target });
        return;
      }
      setUnanswered(null);
      setDestinationChanged(false);
      const code = error instanceof ApiError ? error.code : undefined;
      if (code === "Forms.Folder.NotFound") {
        void client.invalidateQueries({ queryKey: formFoldersQueryRoot });
      } else if (code === "Forms.Folder.SystemDestinationRequired") {
        void proposal.refetch();
      } else if (isNotFoundError(error)) {
        setGone(true);
      } else if (code === "Forms.Template.CatalogPermissionRequired" || isPermissionLossError(error)) {
        await client.invalidateQueries({ queryKey: currentUserQueryKey });
        onClose();
      }
    } finally {
      sending.current = false;
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!values || unavailable || sending.current || wait.isRunning) return;
    setAttempted(true);
    if (!name) { nameInput.current?.focus(); return; }
    if (!isValidPrefix(prefix)) { prefixInput.current?.focus(); return; }
    // Lo que se manda queda fijo: otra lectura de la propuesta trae el prefijo siguiente, y reintentar crearía otra copia.
    setDraft(values);
    if (unanswered && unanswered.body.folderId !== folderId) {
      setDestinationChanged(true);
      return;
    }
    await send({ name, prefix, ...(folderId ? { folderId } : {}) }, destination);
  }

  const writeError = copy.error && !nameError && !prefixError && !folderError ? apiErrorMessage(copy.error, t) : null;
  const readError = !values && proposal.error ? apiErrorMessage(proposal.error, t) : null;
  const prefixHelp = proposal.data && proposal.data.prefix !== template.suggestedPrefix
    ? t("forms:templateLibrary.prefixTaken", { suggested: template.suggestedPrefix, proposed: proposal.data.prefix })
    : t("forms:lifecycle.copy.prefixHelp", { prefix: isValidPrefix(prefix) ? prefix : template.suggestedPrefix });
  const recovery = destinationChanged && !unavailable ? unanswered : null;
  return <Dialog open onOpenChange={(open) => { if (!open && !copy.isPending && !unavailable) onClose(); }}>
    <DialogContent showCloseButton={!copy.isPending && !unavailable} onCloseAutoFocus={restoreFocus} {...(recovery ? { "aria-describedby": undefined } : {})}>
      <DialogHeader><DialogTitle>{recovery ? t("forms:templateLibrary.destinationChanged.title")
        : t("forms:templateLibrary.useTitle", { name: template.name })}</DialogTitle></DialogHeader>
      <DialogBody>
        {unavailable ? <DialogDescription>{t("forms:templateLibrary.retired")}</DialogDescription> : recovery ? <>
          <DetailGrid items={[
            { key: "attempt", label: t("forms:templateLibrary.destinationChanged.attempt"), value: <DestinationName folder={recovery.destination} /> },
            { key: "next", label: t("forms:templateLibrary.destinationChanged.next"), value: <DestinationName folder={destination} /> },
          ]} />
          <FormError tone="warning" message={t("forms:templateLibrary.destinationChanged.explanation")} />
          <FormError message={writeError} />
        </> : <>
          <DialogDescription>{t(template.rules.length > 0 ? "forms:templateLibrary.copyDetailsWithRules" : "forms:templateLibrary.copyDetails", {
            questions: t("forms:templateLibrary.copyQuestions", countOf(format, template.questions.length)),
            catalogs: t("forms:templateLibrary.copyCatalogs", countOf(format, template.catalogs.length)),
          })}</DialogDescription>
          <FormError message={writeError ?? readError} />
          {values ? <form id={form} className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,9rem)]" noValidate onSubmit={(event) => void submit(event)}>
            <FormField label={t("forms:formEditor.fields.name")} required error={nameError}>
              <MaxLengthInput ref={nameInput} value={values.name} maxLength={formLimits.name} autoComplete="off" readOnly={copy.isPending}
                onChange={(event) => change({ name: event.target.value })} />
            </FormField>
            <FormField label={t("forms:formEditor.fields.prefix")} required help={prefixHelp} error={prefixError}>
              <MaxLengthInput ref={prefixInput} value={values.prefix} maxLength={formLimits.prefix} autoComplete="off" readOnly={copy.isPending}
                onChange={(event) => change({ prefix: normalizePrefixInput(event.target.value) })} />
            </FormField>
            <div className="md:col-span-2">
              {systemFolder ? (
                <ReadOnlyField label={t("forms:folders.fields.systemDestination")}><DestinationName folder={systemFolder} /></ReadOnlyField>
              ) : (
                <FormField label={t("forms:folders.fields.destination")} error={folderError}>
                  <Picker
                    value={values.folder?.id ?? noFolderValue}
                    onChange={(next) => change({ folder: [values.folder, ...foldersQuery.knownItems].find((item) => item?.id === next) ?? null })}
                    first={{ value: noFolderValue, label: t("forms:folders.fields.destinationOptional") }}
                    selectedOptions={values.folder ? [folderOption(values.folder)] : []}
                    options={foldersQuery.items.map(folderOption)}
                    remote={foldersQuery.remote}
                    onOpenChange={setFoldersOpen}
                    disabled={copy.isPending}
                  />
                </FormField>
              )}
            </div>
          </form> : proposal.isPending ? <FormSkeleton zones={1} /> : <Button type="button" variant="outline"
            disabled={wait.isRunning} onClick={() => void proposal.refetch()}>{wait.label ?? t("common:actions.retry")}</Button>}
        </>}
      </DialogBody>
      <DialogFooter>
        {unavailable ? create ? <Button type="button" onClick={onClose}>{t("common:actions.close")}</Button> : <Button asChild><Link to={templateLibraryPath} replace
          onClick={() => void client.invalidateQueries({ queryKey: templatesQueryRoot, refetchType: "none" })}>{t("forms:templateLibrary.back")}</Link></Button> : recovery ? <>
          <Button type="button" variant="outline" disabled={copy.isPending} onClick={() => setDestinationChanged(false)}>{t("common:actions.back")}</Button>
          <Button type="button" disabled={wait.isRunning} pending={copy.isPending} pendingLabel={t("forms:templateLibrary.destinationChanged.recovering")}
            onClick={() => void send(recovery.body, recovery.destination)}>{wait.label ?? t("forms:templateLibrary.destinationChanged.recover")}</Button>
        </> : <>
          <Button type="button" variant="outline" disabled={copy.isPending} onClick={onClose}>{t("common:actions.cancel")}</Button>
          {readError ? null : <Button form={form} type="submit" disabled={isPending || wait.isRunning} pending={copy.isPending}
            pendingLabel={t("forms:templateLibrary.creating")}>{wait.label ?? t("forms:templateLibrary.create")}</Button>}
        </>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
