import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback, useContext, useEffect, useEffectEvent, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isOrganizationUnavailableError, isPermissionLossError } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import type { MeResponse } from "@/shared/api/types";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useFormat } from "@/shared/format/useFormat";
import { useFileUpload } from "@/shared/hooks/useFileUpload";
import { useUnsavedChangesGuard } from "@/shared/hooks/useUnsavedChangesGuard";
import { Button } from "@/shared/ui/button";
import { ConcurrencyBanner } from "@/shared/ui/ConcurrencyBanner";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Textarea } from "@/shared/ui/textarea";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import type { FormEntryOptionSource } from "../../api/entry";
import { formRecordsByFormQueryRoot, type FormRecordScope } from "../../api/records";
import type { FormRecordCorrected, FormRecordCorrection, FormRecordDetailResponse } from "../../api/types";
import { fetchFormRecordCorrection, fetchRecordCorrectionOptions, sameFormCorrectionOperation, sendFormCorrection } from "../../api/workflow";
import { FormRecordScopeContext } from "../../hooks/formRecordScope";
import { applyEntryDependentDefaults, useEntryDependentOptions } from "../../hooks/useEntryDependentOptions";
import { maxAttachedBytes } from "../../hooks/useFormEntryUpload";
import { changedEntryQuestions, useEntryServerErrors } from "../../hooks/useEntryServerErrors";
import { readCurrentRecordId, refreshRecordWorkflow } from "../../hooks/useRecordWorkflow";
import { hasFormRecordReadForbidden } from "../../hooks/useFormRecordsForbidden";
import { canReadFormRecords } from "../../registration";
import { entryProjection, entryRowValues, serializeEntry } from "../../lib/entryProjection";
import { acceptedEntryFields, reconcileEntryDraft, validateEntryDraft } from "../../lib/entrySubmission";
import { correctionDefinitionChanged, correctionOptionsChanged, initialCorrectionDraft, originalCorrectionValue, type CorrectionDraft } from "../../lib/recordCorrection";
import { withRetainedEntryFiles } from "../../lib/recordForm";
import { formatRecordValue } from "../../lib/values";
import { RecordForm, RecordLoadingBars } from "./RecordForm";

interface CorrectionShell {
  title: string;
  versionNumber: number;
  /** El aviso de que otra persona la cambió: en la pantalla completa, donde van los carteles; en el panel, arriba de todo. */
  banner?: ReactNode;
  actions: ReactNode;
  content: ReactNode;
  onCancel: () => void;
}

interface Props {
  formId: string;
  detail: FormRecordDetailResponse;
  scope: FormRecordScope;
  compact?: boolean;
  onCancel: () => void;
  /** No se pudo abrir: la respuesta cambió o ya no está; indica cuál quedó vigente y si otra la reemplazó. */
  onChanged: (outcome: { recordId: string; replaced: boolean }) => void;
  /** «Ver lo nuevo», con la respuesta vigente: la misma o la corrección que la reemplazó. */
  onSeeNew: (recordId: string) => void;
  onSaved: (result: FormRecordCorrected) => void;
  shell: (parts: CorrectionShell) => ReactNode;
}

const correctionQueryKeys = ["vista", "respuesta"] as const;
const reasonMaxLength = validationConstraints.FormRecordVoidHttpRequest.reason.maxLength;

/** Los 409 que dejan corregir: los resuelve la misma pantalla, sin perder lo editado. */
const editableConflicts = new Set([
  "Request.InProgress", "Forms.Entry.VersionChanged", "Forms.Record.OptionWithdrawn", "Forms.Offer.RecipientDataMissing",
]);

/** Otra persona, u otra pestaña, la corrigió, la aprobó o la anuló: quien corrige elige qué hacer con lo escrito. */
function replacedRecord(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 409 && !editableConflicts.has(error.code ?? "");
}

/** Le sacaron el permiso mientras corregía. Una organización que dejó de estar disponible dice su propio motivo. */
function lostPermission(error: ApiError): boolean {
  return error.code === "Forms.Record.NotAllowed" || isPermissionLossError(error) && !isOrganizationUnavailableError(error);
}

/** El envío no tuvo respuesta: pudo haberse guardado, y repetirlo con la misma clave lo dice. */
function unansweredSend(error: ApiError | null): boolean {
  return error !== null && (error.isNetworkError || error.status >= 500 || error.code === "Request.InProgress");
}

/** Avisa si la pantalla se cierra sola. Quien sale a propósito llama antes a lo que devuelve: ya sabe por qué se cierra. */
function useClosedByScreen(notify: () => void): () => void {
  const onPurpose = useRef(false);
  const closed = useEffectEvent(() => { if (!onPurpose.current) notify(); });
  useEffect(() => () => closed(), []);
  return useCallback(() => { onPurpose.current = true; }, []);
}

/** Al irse después de un rechazo se vuelve a leer: pudo cambiar la respuesta o el permiso. */
function rereadAfter(client: QueryClient, formId: string, rejection: unknown) {
  if (rejection) void refreshRecordWorkflow(client, formId);
  if (rejection instanceof ApiError && rejection.status === 403) void client.invalidateQueries({ queryKey: currentUserQueryKey });
}

/**
 * La corrección trabaja con lo que se leyó al abrirla. Lo que se vuelve a leer mientras tanto solo sirve para avisar que otra
 * persona la cambió: nunca borra lo escrito ni cambia la versión que se manda (concurrencia.md).
 */
export function RecordCorrection(props: Props) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const client = useQueryClient();
  const readScope = useContext(FormRecordScopeContext);
  const { formId, detail, onChanged } = props;
  // El alcance también es el de la apertura: si cambian los permisos, lo dice el servidor al guardar.
  const [scope] = useState(props.scope);
  const query = useQuery({
    queryKey: [...formRecordsByFormQueryRoot(formId, scope), "correction", detail.id],
    queryFn: ({ signal }) => fetchFormRecordCorrection(formId, detail.id, signal, scope),
    meta: { silent: true }, gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false,
  });
  const refusedStatus = !query.data && query.error instanceof ApiError && (query.error.status === 404 || query.error.status === 409)
    ? query.error.status : null;
  const [resolveAttempt, setResolveAttempt] = useState(0);
  const [resolveError, setResolveError] = useState<unknown>(null);
  const showChanged = useEffectEvent(onChanged);
  useEffect(() => {
    if (refusedStatus === null) return;
    if (refusedStatus === 404) {
      showChanged({ recordId: detail.id, replaced: false });
      void refreshRecordWorkflow(client, formId);
      return;
    }
    let cancelled = false;
    void readCurrentRecordId(client, formId, detail.id, readScope).then(
      (currentId) => {
        if (cancelled) return;
        showChanged({ recordId: currentId, replaced: currentId !== detail.id });
        void refreshRecordWorkflow(client, formId);
      },
      (error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 404) {
          showChanged({ recordId: detail.id, replaced: false });
          void refreshRecordWorkflow(client, formId);
        } else {
          setResolveError(error);
        }
      },
    );
    return () => { cancelled = true; };
  }, [client, detail.id, formId, readScope, refusedStatus, resolveAttempt]);
  const title = t("forms:correction.title", { number: detail.displayNumber });
  if (query.data && !format.isLoading) {
    return <CorrectionEditor {...props} scope={scope} latest={query.data} readError={query.error} title={title} onAdopt={() => query.refetch()} />;
  }
  const displayError = refusedStatus !== null ? resolveError : query.error;
  const retry = () => {
    if (refusedStatus !== null) {
      setResolveError(null);
      setResolveAttempt((attempt) => attempt + 1);
    } else {
      void query.refetch();
    }
  };
  const cancel = () => { rereadAfter(client, formId, resolveError ?? query.error); props.onCancel(); };
  return props.shell({
    title, versionNumber: detail.versionNumber, onCancel: cancel,
    actions: <Button type="button" variant="outline" onClick={cancel}>{t("common:actions.cancel")}</Button>,
    content: displayError ? <div className="space-y-2"><FormError message={apiErrorMessage(displayError, t)} />
      <Button type="button" variant="outline" onClick={retry}>{t("common:actions.retry")}</Button></div>
      : <RecordLoadingBars />,
  });
}

function CorrectionEditor({ formId, detail, scope, compact, latest, title, readError, onAdopt, onCancel, onSeeNew, onSaved, shell }: Props & {
  /** La última lectura de la corrección. La primera es la base de lo que se edita y se manda. */
  latest: FormRecordCorrection;
  title: string;
  /** El error de la última relectura. */
  readError: unknown;
  /** Vuelve a leer la corrección, que llega en la versión activa del formulario. */
  onAdopt: () => Promise<{ data?: FormRecordCorrection; error: unknown }>;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const client = useQueryClient();
  const readScope = useContext(FormRecordScopeContext);
  const form = useId();
  const element = useRef<HTMLFormElement>(null);
  const [entry, setEntry] = useState(latest);
  const [openedVersion] = useState(detail.version);
  const [draft, setDraft] = useState(() => initialCorrectionDraft(entry, detail.questions, format.formatDecimalText));
  const [dirty, setDirty] = useState(false);
  const [discarding, setDiscarding] = useState<"cancel" | "seeNew" | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [savingResult, setSavingResult] = useState(false);
  const [invalid, setInvalid] = useState<ReadonlySet<string>>(new Set());
  const [dismissed, setDismissed] = useState<ApiError | null>(null);
  const [validation, setValidation] = useState<object>();
  const upload = useFileUpload({
    sameOperation: sameFormCorrectionOperation,
    maximumBytes: () => maxAttachedBytes,
    files: (input) => input.files.map(({ file }) => file),
    send: (input, key, { signal, onProgress }) => sendFormCorrection(input, key, signal, onProgress),
  });
  const [switching, setSwitching] = useState(false);
  const [readFailure, setReadFailure] = useState<ApiError | null>(null);
  const failure = upload.error === dismissed ? null : upload.error;
  // Lo dice el 409 del guardado o una relectura, de la corrección o de la ficha que la contiene. Sin la respuesta de un
  // envío, lo releído puede ser lo que guardó esta misma persona.
  const changedMeanwhile = replacedRecord(readError) || latest.version !== entry.version
    || detail.version !== openedVersion && detail.version !== entry.version;
  const conflict = replacedRecord(upload.error) ? upload.error : changedMeanwhile && !unansweredSend(upload.error) ? "read" : null;
  const [kept, setKept] = useState<typeof conflict>(null);
  const saving = upload.isUploading || savingResult;
  const showConflict = conflict !== null && conflict !== kept && !saving;
  const versionChanged = failure?.code === "Forms.Entry.VersionChanged";
  const busy = saving || switching;
  const guard = useUnsavedChangesGuard(dirty || busy, correctionQueryKeys);
  const source = useMemo<FormEntryOptionSource>(() => ({
    queryKeyRoot: [...formRecordsByFormQueryRoot(formId, scope), "correction", detail.id, entry.versionId, "options"],
    fetch: (fieldId, query, signal) => fetchRecordCorrectionOptions(formId, detail.id, fieldId, query, signal, scope),
  }), [detail.id, entry.versionId, formId, scope]);
  const attachmentMap = useMemo(() => withRetainedEntryFiles(draft.files, draft.retained), [draft.files, draft.retained]);
  const projection = useMemo(() => entryProjection(entry.questions, draft.values, attachmentMap, entryRowValues(draft.rows)),
    [entry.questions, draft.values, draft.rows, attachmentMap]);
  const dependent = useEntryDependentOptions(formId, entry.versionId, projection.shown, projection.values, source);
  const oldQuestions = useMemo(() => new Map(detail.questions.map((question) => [question.fieldId, question])), [detail.questions]);
  const wait = useRetryAfterOf(failure);
  const server = useEntryServerErrors(failure);
  const fieldErrors = server.errors;
  const errors = attempted ? { ...validateEntryDraft(entry, draft, invalid, t, draft.retained), ...fieldErrors } : fieldErrors;
  // Los errores se rearman en cada cambio; el foco y las zonas se mueven solo con un intento o una respuesta nueva.
  const errorRequest = useMemo(() => ({ validation, error: upload.error }), [validation, upload.error]);
  const reasonError = attempted && !draft.reason.trim() ? t("forms:workflow.reasonRequired") : failure?.errors?.reason?.[0];
  const missing = dependent.absent ?? projection.shown.find((question) => question.options?.missingData)?.options?.missingData;
  const blocked = versionChanged ? t("forms:recordEntry.adoptVersion")
    : missing ? t("forms:recordEntry.missingData", { name: missing })
    : dependent.pending ? t("common:states.loading") : dependent.failed ? t("common:picker.failed") : wait.label ?? undefined;

  const values = applyEntryDependentDefaults(dependent.defaults, projection, draft.values);
  if (values !== draft.values) setDraft({ ...draft, values });

  const describe = (error: ApiError) => lostPermission(error) ? t("forms:correction.permissionLost") : apiErrorMessage(error, t);
  const rejected = failure && !versionChanged && !replacedRecord(failure) && !Object.keys(fieldErrors).length && !reasonError ? failure : readFailure;
  // Se guarda desde el pie, con el formulario desplazado: lo que hay que leer está arriba.
  const notice = showConflict ? conflict : versionChanged ? failure : rejected;
  useEffect(() => { if (notice) element.current?.scrollIntoView?.({ block: "start" }); }, [notice]);

  // Si otra lectura ya trajo la pérdida del permiso (de corregir o de ver respuestas), la pantalla cambia y se lleva la corrección abierta.
  const closing = useClosedByScreen(() => {
    if (!dirty) return;
    const me = client.getQueryData<MeResponse>(currentUserQueryKey);
    const granted = me?.effectivePermissions.organization;
    if (granted && !granted.includes(scope === "all" ? "formrecords.correct" : "formrecords.create")) {
      toastError(t("forms:correction.permissionLost"));
    } else if (
      (me && (readScope === "all" ? !canReadFormRecords(me) : !me.effectivePermissions.organization.includes("formrecords.create")))
      || hasFormRecordReadForbidden(client, formId)
    ) {
      toastError(t("forms:correction.viewPermissionLost"));
    }
  });

  useEffect(() => {
    if (failure?.code === "Forms.Record.OptionWithdrawn") void client.invalidateQueries({ queryKey: source.queryKeyRoot });
  }, [client, failure?.code, source]);

  function update(change: Partial<CorrectionDraft>) {
    setDraft((current) => ({ ...current, ...change }));
    setDirty(true);
    setReadFailure(null);
    // Un error por pregunta se va al cambiar su pregunta; los demás, con cualquier cambio.
    const questions = (["values", "files", "rows", "retained"] as const)
      .flatMap((field) => field in change ? changedEntryQuestions(draft[field], change[field]) : []);
    if (!server.hasErrors || server.clear(questions)) setDismissed(upload.error);
  }

  /**
   * Pasa a la versión nueva del formulario como la carga: conserva lo compatible y el motivo, y vuelve a validar desde cero.
   * La versión de la respuesta sigue siendo la que se leyó al abrir.
   */
  async function adopt() {
    setSwitching(true);
    setReadFailure(null);
    try {
      const { data: next, error } = await onAdopt();
      if (error instanceof ApiError && !replacedRecord(error)) setReadFailure(error);
      if (!next || next.versionId === entry.versionId) return;
      const accepted = acceptedEntryFields(entry, next);
      setEntry({ ...next, version: entry.version });
      setDraft((current) => ({
        ...current, ...reconcileEntryDraft(entry, next, current),
        retained: Object.fromEntries(Object.entries(current.retained).filter(([fieldId]) => accepted.has(fieldId))),
      }));
      setInvalid(new Set());
      setAttempted(false);
      setDismissed(upload.error);
    } finally {
      setSwitching(false);
    }
  }

  function leave() {
    closing();
    rereadAfter(client, formId, upload.error ?? conflict);
    if (guard.isBlocked) guard.leave(); else onCancel();
  }

  function requestClose() {
    if (busy) return;
    if (dirty) setDiscarding("cancel");
    else leave();
  }

  /** Lleva a la respuesta vigente: la pantalla se lleva la corrección. Si no se puede leer, sigue como estaba. */
  async function seeNew() {
    setSwitching(true);
    setReadFailure(null);
    try {
      const recordId = await readCurrentRecordId(client, formId, detail.id, readScope);
      closing();
      guard.allowNextNavigation();
      void refreshRecordWorkflow(client, formId);
      onSeeNew(recordId);
    } catch (error) {
      if (error instanceof ApiError) setReadFailure(error);
      setSwitching(false);
      setDiscarding(null);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || blocked) return;
    const reason = draft.reason.trim();
    setAttempted(true);
    if (Object.keys(validateEntryDraft(entry, draft, invalid, t, draft.retained)).length || !reason) {
      setValidation({});
      requestAnimationFrame(() => element.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setDismissed(upload.error);
    setReadFailure(null);
    const serialized = serializeEntry(entry.questions, draft.values, draft.files, entryRowValues(draft.rows), draft.retained);
    const keepFileIds = projection.shown.flatMap(({ fieldId }) => draft.retained[fieldId]?.map(({ id }) => id) ?? []);
    const result = await upload.start({ formId, recordId: detail.id, scope, versionId: entry.versionId, version: entry.version, reason, ...serialized, keepFileIds });
    if (result) {
      closing();
      setSavingResult(true);
      guard.allowNextNavigation();
      const refresh = refreshRecordWorkflow(client, formId);
      toastSuccess(t("forms:correction.saved", { number: result.displayNumber }));
      onSaved(result);
      await refresh;
    }
  }

  const body = <form id={form} ref={element} noValidate className="flex min-w-0 scroll-mt-96 flex-col gap-3" onSubmit={(event) => void submit(event)}>
    {correctionDefinitionChanged(entry, detail) ? <p role="status" className="rounded-lg border border-[var(--borde)] bg-[var(--s2)] p-3 text-sm">
      {t("forms:correction.versionChanged", { from: format.formatInteger(detail.versionNumber), to: format.formatInteger(entry.versionNumber) })}
    </p> : correctionOptionsChanged(entry, detail.values) ? <p role="status" className="rounded-lg border border-[var(--borde)] bg-[var(--s2)] p-3 text-sm">
      {t("forms:correction.optionsChanged")}
    </p> : null}
    {missing ? <FormError message={blocked} /> : null}
    {dependent.failed ? <Button type="button" variant="outline" className="self-start" onClick={dependent.retry}>{t("common:actions.retry")}</Button> : null}
    {versionChanged ? <FormError tone="warning" message={<>
      <span>{failure.detail ?? t("forms:recordEntry.versionChanged", { name: entry.name })}</span>
      {readFailure && <span>{describe(readFailure)}</span>}
      <Button type="button" variant="outline" onClick={() => void adopt()} pending={switching}>{t("forms:recordEntry.adoptVersion")}</Button>
    </>} /> : rejected ? <FormError message={describe(rejected)} /> : null}
    {upload.exceededLimit ? <FormError message={t("forms:recordEntry.files.errors.totalSize", { totalSize: format.formatFileSize(upload.exceededLimit) })} /> : null}
    <RecordForm mode="correction" formId={formId} entry={entry} values={draft.values} files={draft.files} rowDrafts={draft.rows} retained={draft.retained}
      disabled={busy} compact={compact} optionSource={source} dependentOptions={dependent.summaries} errors={errors} errorRequest={errorRequest}
      upload={upload.isUploading ? { progress: upload.progress } : undefined}
      onChange={(values) => update({ values })} onFilesChange={(files) => update({ files })} onRowsChange={(rows) => update({ rows })}
      onRemoveRetained={(id) => update({ retained: Object.fromEntries(Object.entries(draft.retained)
        .map(([fieldId, files]) => [fieldId, files.filter((file) => file.id !== id)])) })}
      onValidityChange={(id, valid) => setInvalid((current) => {
        if (current.has(id) === !valid) return current;
        const next = new Set(current);
        if (valid) next.delete(id); else next.add(id);
        return next;
      })}
      before={(question, value) => {
        const original = oldQuestions.get(question.fieldId);
        const previous = originalCorrectionValue(question, value, original, detail.values[question.fieldId]);
        return previous !== undefined ? <div className="mt-1.5 flex items-baseline gap-1 text-xs text-[var(--t2)]">
          <span>{t("forms:correction.before")}</span>{formatRecordValue(previous, original ?? question, format, t)}
        </div> : null;
      }} />
    <div className="border-t border-[var(--borde)] pt-3">
      <FormField label={t("forms:correction.reason")} required error={reasonError}>
        <Textarea value={draft.reason} maxLength={reasonMaxLength} disabled={busy} onChange={(event) => update({ reason: event.target.value })} />
      </FormField>
      <p className="mt-1 text-right text-xs text-[var(--t2)]">
        {t("forms:correction.characters", { current: format.formatInteger(draft.reason.length), max: format.formatInteger(reasonMaxLength) })}
      </p>
    </div>
  </form>;
  // «Ver lo nuevo» pregunta lo mismo que «Cancelar», con el diálogo de la corrección.
  const banner = <ConcurrencyBanner conflict={showConflict} isDirty={false} onContinueEditing={() => setKept(conflict)}
    onSeeNew={() => { if (dirty) setDiscarding("seeNew"); else if (!busy) void seeNew(); }} />;
  // Sueltos: el pie fijo del teléfono le da su medida a cada botón.
  const actions = <>
    <Button type="button" variant="outline" disabled={busy} onClick={requestClose}>{t("common:actions.cancel")}</Button>
    <Button form={form} type="submit" pending={busy} disabledReason={blocked} pendingLabel={t(saving ? "forms:correction.saving" : "common:states.loading")}>
      {wait.label ?? t("forms:correction.save")}
    </Button>
  </>;
  return <>
    {shell({ title, versionNumber: entry.versionNumber, banner, actions, content: body, onCancel: requestClose })}
    <ConfirmDialog open={discarding !== null || guard.isBlocked} title={t("forms:correction.discardTitle")}
      cancelLabel={t("forms:correction.continue")} confirmLabel={t("forms:correction.discard")} destructive
      pending={discarding === "seeNew" ? switching : undefined} pendingLabel={t("common:states.loading")}
      onConfirm={() => { if (discarding === "seeNew" && !guard.isBlocked) void seeNew(); else leave(); }}
      onOpenChange={(open) => { if (!open) { setDiscarding(null); guard.stay(); } }} />
  </>;
}
