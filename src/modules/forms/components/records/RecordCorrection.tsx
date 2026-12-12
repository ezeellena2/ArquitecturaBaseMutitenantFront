import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useFormat } from "@/shared/format/useFormat";
import { useFileUpload } from "@/shared/hooks/useFileUpload";
import { useUnsavedChangesGuard } from "@/shared/hooks/useUnsavedChangesGuard";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Textarea } from "@/shared/ui/textarea";
import { toastSuccess } from "@/shared/ui/sonner";
import type { FormEntryOptionSource } from "../../api/entry";
import { formRecordsByFormQueryRoot, type FormRecordScope } from "../../api/records";
import type { FormRecordCorrected, FormRecordCorrection, FormRecordDetailResponse } from "../../api/types";
import { fetchFormRecordCorrection, fetchRecordCorrectionOptions, sameFormCorrectionOperation, sendFormCorrection } from "../../api/workflow";
import { applyEntryDependentDefaults, useEntryDependentOptions } from "../../hooks/useEntryDependentOptions";
import { maxAttachedBytes } from "../../hooks/useFormEntryUpload";
import { changedEntryQuestions, useEntryServerErrors } from "../../hooks/useEntryServerErrors";
import { refreshRecordWorkflow } from "../../hooks/useRecordWorkflow";
import { entryProjection, entryRowValues, serializeEntry } from "../../lib/entryProjection";
import { acceptedEntryFields, reconcileEntryDraft, validateEntryDraft } from "../../lib/entrySubmission";
import { correctionDefinitionChanged, correctionOptionsChanged, initialCorrectionDraft, originalCorrectionValue, type CorrectionDraft } from "../../lib/recordCorrection";
import { withRetainedEntryFiles } from "../../lib/recordForm";
import { formatRecordValue } from "../../lib/values";
import { RecordForm, RecordLoadingBars } from "./RecordForm";

interface CorrectionShell {
  title: string;
  versionNumber: number;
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
  onChanged: () => void;
  onSaved: (result: FormRecordCorrected) => void;
  shell: (parts: CorrectionShell) => ReactNode;
}

const correctionQueryKeys = ["vista", "respuesta"] as const;
const reasonMaxLength = validationConstraints.FormRecordVoidHttpRequest.reason.maxLength;

/** Los 409 que dejan corregir: los resuelve la misma pantalla, sin perder lo editado. */
const editableConflicts = new Set([
  "Request.InProgress", "Forms.Entry.VersionChanged", "Forms.Record.OptionWithdrawn", "Forms.Offer.RecipientDataMissing",
]);

function changedRecord(error: unknown): boolean {
  return error instanceof ApiError && ([403, 404].includes(error.status)
    || error.status === 409 && !editableConflicts.has(error.code ?? ""));
}

/** La misma ficha vuelve a leer tras guardar o si la versión dejó de admitir cambios. */
export function RecordCorrection(props: Props) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const { formId, detail, scope, onChanged } = props;
  const query = useQuery({
    queryKey: [...formRecordsByFormQueryRoot(formId, scope), "correction", detail.id],
    queryFn: ({ signal }) => fetchFormRecordCorrection(formId, detail.id, signal, scope),
    meta: { silent: true }, gcTime: 0, refetchOnWindowFocus: false,
  });
  const conflict = changedRecord(query.error);
  const showChanged = useEffectEvent(onChanged);
  useEffect(() => { if (conflict) showChanged(); }, [conflict]);
  const title = t("forms:correction.title", { number: detail.displayNumber });
  if (!conflict && query.data && !format.isLoading) {
    return <CorrectionEditor {...props} entry={query.data} title={title} onAdopt={() => query.refetch()} />;
  }
  return props.shell({
    title, versionNumber: detail.versionNumber, onCancel: props.onCancel,
    actions: <Button type="button" variant="outline" onClick={props.onCancel}>{t("common:actions.cancel")}</Button>,
    content: query.error && !conflict ? <div className="space-y-2"><FormError message={apiErrorMessage(query.error, t)} />
      <Button type="button" variant="outline" onClick={() => void query.refetch()}>{t("common:actions.retry")}</Button></div>
      : <RecordLoadingBars />,
  });
}

function CorrectionEditor({ formId, detail, scope, compact, entry, title, onAdopt, onCancel, onChanged, onSaved, shell }: Props & {
  entry: FormRecordCorrection;
  title: string;
  /** Vuelve a leer la corrección, que llega en la versión activa del formulario. */
  onAdopt: () => Promise<{ data?: FormRecordCorrection; error: unknown }>;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const client = useQueryClient();
  const form = useId();
  const element = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState(() => initialCorrectionDraft(entry, detail.questions, format.formatDecimalText));
  const [dirty, setDirty] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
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
  const [adoptError, setAdoptError] = useState<ApiError | null>(null);
  const failure = upload.error === dismissed ? null : upload.error;
  const conflict = changedRecord(failure);
  const versionChanged = failure?.code === "Forms.Entry.VersionChanged";
  const busy = upload.isUploading || savingResult || conflict || switching;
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
  const showConflict = useEffectEvent(() => {
    void refreshRecordWorkflow(client, formId).finally(onChanged);
  });
  useEffect(() => { if (conflict) showConflict(); }, [conflict]);
  useEffect(() => {
    if (failure?.code === "Forms.Record.OptionWithdrawn") void client.invalidateQueries({ queryKey: source.queryKeyRoot });
  }, [client, failure?.code, source]);

  function update(change: Partial<CorrectionDraft>) {
    setDraft((current) => ({ ...current, ...change }));
    setDirty(true);
    // Un error por pregunta se va al cambiar su pregunta; los demás, con cualquier cambio.
    const questions = (["values", "files", "rows", "retained"] as const)
      .flatMap((field) => field in change ? changedEntryQuestions(draft[field], change[field]) : []);
    if (!server.hasErrors || server.clear(questions)) setDismissed(upload.error);
  }

  /** Pasa a la versión nueva como la carga: conserva lo compatible y el motivo, y vuelve a validar desde cero. */
  async function adopt() {
    setSwitching(true);
    setAdoptError(null);
    try {
      const { data: next, error } = await onAdopt();
      if (error instanceof ApiError) setAdoptError(error);
      if (!next || next.versionId === entry.versionId) return;
      const accepted = acceptedEntryFields(entry, next);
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

  function requestClose() {
    if (busy) return;
    if (dirty) setDiscardOpen(true);
    else onCancel();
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
    const serialized = serializeEntry(entry.questions, draft.values, draft.files, entryRowValues(draft.rows), draft.retained);
    const keepFileIds = projection.shown.flatMap(({ fieldId }) => draft.retained[fieldId]?.map(({ id }) => id) ?? []);
    const result = await upload.start({ formId, recordId: detail.id, scope, versionId: entry.versionId, version: entry.version, reason, ...serialized, keepFileIds });
    if (result) {
      setSavingResult(true);
      guard.allowNextNavigation();
      const refresh = refreshRecordWorkflow(client, formId);
      toastSuccess(t("forms:correction.saved", { number: result.displayNumber }));
      onSaved(result);
      await refresh;
    }
  }

  const body = <form id={form} ref={element} noValidate className="flex min-w-0 flex-col gap-3" onSubmit={(event) => void submit(event)}>
    {correctionDefinitionChanged(entry, detail) ? <p role="status" className="rounded-lg border border-[var(--borde)] bg-[var(--s2)] p-3 text-sm">
      {t("forms:correction.versionChanged", { from: format.formatInteger(detail.versionNumber), to: format.formatInteger(entry.versionNumber) })}
    </p> : correctionOptionsChanged(entry, detail.values) ? <p role="status" className="rounded-lg border border-[var(--borde)] bg-[var(--s2)] p-3 text-sm">
      {t("forms:correction.optionsChanged")}
    </p> : null}
    {missing ? <FormError message={blocked} /> : null}
    {dependent.failed ? <Button type="button" variant="outline" className="self-start" onClick={dependent.retry}>{t("common:actions.retry")}</Button> : null}
    {versionChanged ? <FormError tone="warning" message={<>
      <span>{failure.detail ?? t("forms:recordEntry.versionChanged", { name: entry.name })}</span>
      {adoptError && <span>{apiErrorMessage(adoptError, t)}</span>}
      <Button type="button" variant="outline" onClick={() => void adopt()} pending={switching}>{t("forms:recordEntry.adoptVersion")}</Button>
    </>} /> : failure && !conflict && !Object.keys(fieldErrors).length && !reasonError ? <FormError message={apiErrorMessage(failure, t)} /> : null}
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
  const actions = <div className="flex flex-wrap justify-end gap-2 max-md:grid max-md:w-full max-md:grid-cols-2">
    <Button type="button" variant="outline" disabled={busy} onClick={requestClose}>{t("common:actions.cancel")}</Button>
    <Button form={form} type="submit" pending={busy} disabledReason={blocked} pendingLabel={t("forms:correction.saving")}>
      {wait.label ?? t("forms:correction.save")}
    </Button>
  </div>;
  return <>
    {shell({ title, versionNumber: entry.versionNumber, actions, content: body, onCancel: requestClose })}
    <ConfirmDialog open={discardOpen || guard.isBlocked} title={t("forms:correction.discardTitle")}
      cancelLabel={t("forms:correction.continue")} confirmLabel={t("forms:correction.discard")} destructive
      onConfirm={() => { if (guard.isBlocked) guard.leave(); else onCancel(); }}
      onOpenChange={(open) => { if (!open) { setDiscardOpen(false); guard.stay(); } }} />
  </>;
}
