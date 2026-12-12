import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { FieldPathValue } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useMatch, useNavigate, useParams } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useUnsavedChangesGuard } from "@/shared/hooks/useUnsavedChangesGuard";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { FormError } from "@/shared/ui/FormError";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { toastSuccess } from "@/shared/ui/sonner";
import { homeOf } from "@/tenancy/access";
import { fetchFormEntry, formEntryOptionsQueryRoot, formEntryQueryKey, formEntryQueryRoot } from "../api/entry";
import { formsDefinitionsQueryRoot } from "../api/forms";
import { formRecordsByFormQueryRoot } from "../api/records";
import type { FormEntry, FormEntrySubmitted } from "../api/types";
import { EntryPanel } from "../components/entry/EntryPanel";
import { EntrySent } from "../components/entry/EntrySent";
import { RecordForm } from "../components/records/RecordForm";
import { useEntryDependentOptions } from "../hooks/useEntryDependentOptions";
import { useFormEntryUpload } from "../hooks/useFormEntryUpload";
import { entryProjection, entryRowValues, serializeEntry } from "../lib/entryProjection";
import { emptyEntryDraft, reconcileEntryDraft, validateEntryDraft, type EntryDraft } from "../lib/entrySubmission";
import { recordsReturnHref } from "../lib/recordFilters";
import { selectedEntryOptions, type EntryValue } from "../lib/recordForm";
import { canCreateFormRecords, formEntryPath, formsPath } from "../registration";
import { FormRecordsPage } from "./FormRecordsPage";

export function LoadResponsePage({ me }: ModuleContentProps) {
  const { id = "" } = useParams();
  return <EntryWorkspace key={id} formId={id} me={me} />;
}

/** Las rutas de carga y planilla tienen el mismo dueño montado: «Pantalla completa» conserva hasta el intento de subida. */
function EntryWorkspace({ formId, me }: ModuleContentProps & { readonly formId: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const page = useMatch({ path: `${formsPath}/:id/cargar`, end: true }) !== null;
  const [panelSession, setPanelSession] = useState<{ returnHref: string; open: boolean } | null>(null);
  const [savedRecordId, setSavedRecordId] = useState<string | null>(null);
  if (page && panelSession?.open) setPanelSession({ ...panelSession, open: false });
  const panel = !page && panelSession?.open === true && canCreateFormRecords(me);
  function doneInPanel(recordId: string, close: boolean) {
    setSavedRecordId(recordId);
    if (close) setPanelSession(null);
  }
  return <>
    {!page && <FormRecordsPage me={me} entryPanelOpen={panel}
      onOpenEntryPanel={() => setPanelSession({ returnHref: recordsReturnHref(formId, location.search), open: true })}
      savedRecordId={savedRecordId} onSavedRecordHandled={(recordId) => setSavedRecordId((current) => current === recordId ? null : current)} />}
    {(page || panel) && <EntryOpening formId={formId} page={page} returnHref={panelSession?.returnHref ?? formsPath}
      onExpand={() => { void navigate(formEntryPath(formId)); }}
      onPanelClose={() => setPanelSession(null)} onPanelSaved={doneInPanel} />}
  </>;
}

interface FlowProps {
  readonly formId: string;
  readonly page: boolean;
  readonly returnHref: string;
  readonly onExpand: () => void;
  readonly onPanelClose: () => void;
  readonly onPanelSaved: (recordId: string, close: boolean) => void;
}

function unavailable(error: unknown) {
  return error instanceof ApiError && (error.code === "Forms.Entry.Deactivated" || error.code === "Forms.Entry.NotForEmployees");
}

function EntryOpening(props: FlowProps) {
  const { t } = useTranslation(["forms", "errors"]);
  const query = useQuery({
    queryKey: formEntryQueryKey(props.formId),
    queryFn: ({ signal }) => fetchFormEntry(props.formId, signal),
    meta: { silent: true, handlesRateLimit: true },
  });
  useBreadcrumbLeaf(query.data?.name);
  if (query.data) return <EntryComposer {...props} initial={query.data} reload={async () => {
    const next = await query.refetch();
    if (next.error) throw next.error;
    return next.data;
  }} />;
  const title = t("forms:recordEntry.newResponse");
  const back = { to: props.returnHref, label: t("forms:recordEntry.backToForms") };
  const problem = unavailable(query.error);
  const content = query.isPending ? <FormSkeleton zones={2} /> : <FormError message={apiErrorMessage(query.error, t)} />;
  if (!props.page) return <EntryPanel onClose={props.onPanelClose} onExpand={props.onExpand}
    actions={!query.isPending && !problem ? <Button type="button" onClick={() => void query.refetch()}>{t("common:actions.retry")}</Button> : undefined}>
    {content}
  </EntryPanel>;
  if (isNotFoundError(query.error)) return <NotFoundPage homePath={homeOf("business")} screen={title} back={back} />;
  if (query.isError && !problem) return <LoadErrorPage screen={title} back={back} onRetry={() => void query.refetch()} />;
  return <Page title={title} backTo={back}>{content}</Page>;
}

type ComposerProps = FlowProps & {
  readonly initial: FormEntry;
  readonly reload: () => Promise<FormEntry | undefined>;
};

function EntryComposer({ formId, page, initial, reload, returnHref, onExpand, onPanelClose, onPanelSaved }: ComposerProps) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const { phone } = useAppChrome();
  const format = useFormat();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const formIdAttr = useId();
  const element = useRef<HTMLFormElement>(null);
  const pageAtCompletion = useRef(page);
  const [entry, setEntry] = useState(initial);
  const { form, resetTo } = useEditForm({ read: { ...initial, version: initial.versionNumber }, toValues: emptyEntryDraft });
  const { watch, getValues, setValue, reset, formState: { isDirty } } = form;
  const values = watch("values");
  const files = watch("files");
  const rows = watch("rows");
  const [keep, setKeep] = useState(false);
  const [invalid, setInvalid] = useState<ReadonlySet<string>>(new Set());
  const [dismissedError, setDismissedError] = useState<ApiError | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ kind: "invalid" | "first" }>();
  const [confirmPanel, setConfirmPanel] = useState(false);
  const [adoptError, setAdoptError] = useState<ApiError | null>(null);
  const [switching, setSwitching] = useState(false);
  const [sent, setSent] = useState<{ response: FormEntrySubmitted; draft: EntryDraft } | null>(null);
  const upload = useFormEntryUpload();

  const uploadError = upload.error !== dismissedError ? upload.error : null;
  const failure = unavailable(adoptError) || isNotFoundError(adoptError) ? adoptError : uploadError;
  const serverErrors = useMemo(() => Object.fromEntries(Object.entries(failure?.errors ?? {})
    .filter(([field, messages]) => /^(?:questions|answers)\./.test(field) && messages[0])
    .map(([field, messages]) => [field, messages[0]])), [failure]);
  const hasFieldErrors = Object.keys(serverErrors).length > 0;
  const dirty = !sent && (isDirty || Object.values(files).some((items) => items.length > 0));
  const guard = useUnsavedChangesGuard(dirty || upload.isUploading);
  useLayoutEffect(() => { pageAtCompletion.current = page; }, [page]);
  function expand() {
    pageAtCompletion.current = true;
    guard.allowNextNavigation();
    onExpand();
  }
  const expandOnPhone = useEffectEvent(expand);
  useEffect(() => {
    if (phone && !page) expandOnPhone();
  }, [phone, page]);
  const rateLimit = useRetryAfterOf(failure);
  const projection = useMemo(() => entryProjection(entry.questions, values, files, entryRowValues(rows)),
    [entry.questions, values, files, rows]);
  const visibleFields = [...projection.shown, ...Array.from(projection.blocks.values()).flatMap(({ fields, items }) => items.length ? fields : [])];
  const versionChanged = failure?.code === "Forms.Entry.VersionChanged";
  const blocked = unavailable(failure) || isNotFoundError(failure);
  const dependentOptions = useEntryDependentOptions(formId, entry.versionId,
    sent || blocked || versionChanged ? [] : projection.shown, projection.values);
  const absent = dependentOptions.absent ?? visibleFields.find(({ options }) => options?.missingData)?.options?.missingData;
  const missingDataMessage = absent ? t("forms:recordEntry.missingData", { name: absent }) : undefined;
  const busy = upload.isUploading || switching;
  const saveDisabledReason = versionChanged ? t("forms:recordEntry.adoptVersion")
    : missingDataMessage ?? (
      dependentOptions.pending ? t("common:states.loading")
        : dependentOptions.failed ? t("common:picker.failed") : rateLimit.label ?? undefined
    );
  const errors = useMemo(() => attempted ? { ...validateEntryDraft(entry, { values, files, rows }, invalid, t), ...serverErrors } : serverErrors,
    [attempted, entry, values, files, rows, invalid, serverErrors, t]);
  const heading = t("forms:recordEntry.newResponse");
  const subtitle = `${entry.name} · ${t("forms:recordDetail.version", { n: format.formatInteger(entry.versionNumber) })}`;

  useEffect(() => {
    if (!focusRequest && !hasFieldErrors) return;
    const selector = !hasFieldErrors && focusRequest?.kind === "first"
      ? 'input:not([type="file"]):not([disabled]), textarea:not([disabled]), [role="combobox"]:not([aria-disabled="true"])'
      : '[aria-invalid="true"]:not([disabled])';
    element.current?.querySelector<HTMLElement>(selector)?.focus();
  }, [focusRequest, hasFieldErrors, uploadError]);

  useEffect(() => {
    if (uploadError?.code === "Forms.Record.OptionWithdrawn") {
      void queryClient.invalidateQueries({ queryKey: formEntryOptionsQueryRoot(formId, entry.versionId) });
    }
  }, [uploadError, queryClient, formId, entry.versionId]);

  const { defaults } = dependentOptions;
  useEffect(() => {
    if (!defaults.length) return;
    const draft = getValues();
    const current = entryProjection(entry.questions, draft.values, draft.files);
    const additions: Record<string, EntryValue> = {};
    for (const { question, sourceFieldId, dependsOn, single } of defaults) {
      const { fieldId, type } = question;
      // En este intervalo la persona pudo cambiar el origen, ocultar la pregunta o vaciarla de forma explícita.
      if (current.visible.has(fieldId) && draft.values[fieldId] === undefined
        && selectedEntryOptions(current.values[sourceFieldId])[0]?.id === dependsOn) {
        additions[fieldId] = type === "MultiChoice" ? [single] : single;
      }
    }
    if (Object.keys(additions).length) setValue("values", { ...draft.values, ...additions });
  }, [defaults, entry.questions, getValues, setValue]);

  function update<K extends keyof EntryDraft>(field: K, value: FieldPathValue<EntryDraft, K>) {
    setValue(field, value, { shouldDirty: true });
    if (hasFieldErrors) setDismissedError(upload.error);
  }

  function close() {
    if (busy) {
      upload.cancel();
      return;
    }
    if (page) {
      if (!dirty) onPanelClose();
      void navigate(returnHref);
      return;
    }
    if (dirty) setConfirmPanel(true);
    else onPanelClose();
  }

  function clearFeedback() {
    setAdoptError(null);
    setDismissedError(upload.error);
    setAttempted(false);
  }

  async function adopt() {
    setSwitching(true);
    setAdoptError(null);
    try {
      const next = await reload();
      if (!next || next.versionId === entry.versionId) return;
      const draft = reconcileEntryDraft(entry, next, getValues());
      setEntry(next);
      resetTo({ ...next, version: next.versionNumber });
      update("values", draft.values);
      update("files", draft.files);
      update("rows", draft.rows);
      setInvalid(new Set());
      clearFeedback();
    } catch (error) {
      if (error instanceof ApiError) setAdoptError(error);
    } finally {
      setSwitching(false);
    }
  }

  async function submit() {
    if (blocked || busy || saveDisabledReason || rateLimit.isRunning) return;
    const draft = getValues();
    setAttempted(true);
    if (Object.keys(validateEntryDraft(entry, draft, invalid, t)).length) {
      setFocusRequest({ kind: "invalid" });
      return;
    }
    setAdoptError(null);
    setDismissedError(upload.error);
    const payload = serializeEntry(entry.questions, draft.values, draft.files, entryRowValues(draft.rows));
    const response = await upload.start({ formId, versionId: entry.versionId, ...payload });
    if (!response) return;
    void queryClient.invalidateQueries({ queryKey: formRecordsByFormQueryRoot(formId) });
    void queryClient.invalidateQueries({ queryKey: formsDefinitionsQueryRoot });
    void queryClient.invalidateQueries({ queryKey: [...formEntryQueryRoot, "list"] });
    const inPage = pageAtCompletion.current;
    if (!inPage || keep) {
      toastSuccess(t("forms:recordEntry.saved", { number: response.displayNumber }));
      if (!inPage) onPanelSaved(response.recordId, !keep);
      reset({ ...draft, files: {} });
      clearFeedback();
      setFocusRequest({ kind: "first" });
    } else {
      setSent({ response, draft });
      reset(emptyEntryDraft(entry));
    }
  }

  if (sent) return <EntrySent entry={entry} formId={formId} response={sent.response} draft={sent.draft}
    onNext={() => { setSent(null); clearFeedback(); setFocusRequest({ kind: "first" }); }} />;

  const keepAnswers = !blocked && <label className="flex min-w-0 items-center gap-2.5 text-sm">
    <input className="size-4 shrink-0 accent-[var(--marca)]" type="checkbox" checked={keep} disabled={busy}
      onChange={(event) => setKeep(event.target.checked)} />
    {t("forms:recordEntry.keepAnswers")}
  </label>;
  const sendButton = !blocked && <Button type="submit" form={formIdAttr} pending={upload.isUploading}
    pendingLabel={t("forms:recordEntry.submitting")} disabledReason={saveDisabledReason} className={phone ? "w-full" : undefined}>
    {entry.submitLabel}
  </Button>;
  const actions = <div className="flex items-center justify-end gap-2.5">
    {keepAnswers}
    <Button type="button" variant="outline" onClick={close}>{t("common:actions.cancel")}</Button>
    {sendButton}
  </div>;
  let banner: ReactNode;
  if (versionChanged) {
    banner = <FormError tone="warning" message={<>
      <span>{failure.detail ?? t("forms:recordEntry.versionChanged", { name: entry.name })}</span>
      {adoptError && <span>{apiErrorMessage(adoptError, t)}</span>}
      <Button type="button" variant="outline" onClick={() => void adopt()} pending={switching}>{t("forms:recordEntry.adoptVersion")}</Button>
    </>} />;
  } else if (failure && (!hasFieldErrors || blocked)) {
    banner = <FormError message={<>
      <span>{failure.isNetworkError ? t("forms:recordEntry.network") : apiErrorMessage(failure, t)}</span>
      {rateLimit.label && <span className="ml-2">{rateLimit.label}</span>}
      {blocked && <Button variant="outline" asChild><Link to={formsPath}>{t("forms:recordEntry.backToForms")}</Link></Button>}
    </>} />;
  } else if (upload.exceededLimit) {
    banner = <FormError message={t("forms:recordEntry.correctFiles")} />;
  } else if (missingDataMessage) {
    banner = <FormError tone="warning" message={missingDataMessage} />;
  } else if (dependentOptions.failed) {
    banner = <FormError message={<>
      <span>{t("common:picker.failed")}</span>
      <Button type="button" variant="outline" onClick={dependentOptions.retry}>{t("common:actions.retry")}</Button>
    </>} />;
  }
  const content = <form id={formIdAttr} className="flex min-w-0 flex-col gap-3" noValidate ref={element}
    onSubmit={(event) => { event.preventDefault(); void submit(); }}>
    {banner}
    <RecordForm mode="entry" formId={formId} entry={entry} compact={!page || phone} values={values} files={files} rowDrafts={rows}
      dependentOptions={dependentOptions.summaries}
      errors={errors} onChange={(next) => update("values", next)} onFilesChange={(next) => update("files", next)}
      onRowsChange={(next) => update("rows", next)} onValidityChange={(fieldId, valid) => setInvalid((before) => {
        if (before.has(fieldId) === !valid) return before;
        const next = new Set(before);
        if (valid) next.delete(fieldId);
        else next.add(fieldId);
        return next;
      })} disabled={busy || blocked} upload={upload.isUploading ? { progress: upload.progress } : undefined} />
  </form>;
  return <>
    {page ? <Page title={heading} status={subtitle} actions={phone ? sendButton : actions} actionsNotice={phone ? keepAnswers : undefined}
      backTo={{ to: returnHref, label: t("forms:recordEntry.backToForms") }}>
      {content}
    </Page> : <EntryPanel subtitle={subtitle} busy={busy} onClose={close} actions={actions}
      onExpand={expand}>{content}</EntryPanel>}
    <ConfirmDialog open={guard.isBlocked || confirmPanel} title={t("forms:recordEntry.leaveTitle")}
      description={t("forms:recordEntry.leaveDescription")} confirmLabel={t("forms:recordEntry.leave")}
      cancelLabel={t("forms:recordEntry.continue")} destructive
      onOpenChange={(open) => { if (!open) { setConfirmPanel(false); guard.stay(); } }}
      onConfirm={() => {
        upload.cancel();
        onPanelClose();
        if (guard.isBlocked) guard.leave();
      }} />
  </>;
}
