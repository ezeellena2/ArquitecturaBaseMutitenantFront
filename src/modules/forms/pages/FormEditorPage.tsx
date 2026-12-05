import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage, apiErrorMessage, isNotFoundError, isPermissionLossError } from "@/shared/api/errorMessage";
import { retryWhileInProgress, useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { AppIconButton } from "@/shared/ui/app/AppBar";
import { AppBarTools } from "@/shared/ui/app/AppBarTools";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { PhoneBand } from "@/shared/ui/app/PhoneBand";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { FormField } from "@/shared/ui/FormField";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { AlertTriangleIcon, EyeIcon } from "@/shared/ui/icons";
import { InfoTip } from "@/shared/ui/InfoTip";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import { homeOf } from "@/tenancy/access";
import {
  createForm,
  createFormPublication,
  fetchForm,
  fetchFormPublication,
  formPublicationQueryKey,
  formQueryKey,
  formsDefinitionsQueryRoot,
  updateFormDraft,
} from "../api/forms";
import { fetchFormRecordFacets, formRecordFacetsQueryKey } from "../api/records";
import type {
  CreateFormRequest,
  FormAudience,
  FormDetailResponse,
  FormPublicationResponse,
  FormPublicationState,
  UpdateFormDraftRequest,
} from "../api/types";
import { MaxLengthInput } from "../components/catalog/CatalogCells";
import { CatalogQuestionFields } from "../components/CatalogQuestionFields";
import { FormConflictDialog } from "../components/FormConflictDialog";
import { FormPreviewDialog, FormPreviewPhone } from "../components/FormPreviewPhone";
import { OfficialPreviewDialog } from "../components/OfficialPreviewDialog";
import { PublicationBand, PublicationStatusHeader } from "../components/PublicationBand";
import { PublishDialog } from "../components/PublishDialog";
import { QuestionEditor, type CatalogQuestionSlotProps } from "../components/QuestionEditor";
import { formErrorField, formFieldErrors, isFormConflict, type FormFieldError } from "../errors";
import {
  applyDraftUpdated,
  draftFromFormDetail,
  emptyNewFormDraft,
  isDraftDirty,
  matchesSavedContentIgnoringIds,
  normalizePrefixInput,
  reconcileDraftWithFresh,
  splitEditorItems,
  toCreateFormRequest,
  toUpdateDraftRequest,
  validateFormDraft,
  type FormDraftState,
} from "../lib/formDraft";
import { formLimits } from "../lib/formLimits";
import {
  groupChannelIssuesByItemKey,
  isPublicationInProgress,
  type UnansweredPublicationAttempt,
} from "../lib/formPublication";
import { cachedFormSummary, createFormTabs, formTabPath, type FormTabKey } from "../lib/formTabs";
import { canReadFormRecords, canReadForms, formsPath } from "../registration";

const audiences: readonly FormAudience[] = ["Employees", "Customers", "Both"];

function errorShownInField(error: unknown): boolean {
  const byCode = formErrorField(error);
  if (byCode === "name" || byCode === "prefix" || byCode === "audience" || byCode === "submitLabel" || byCode === "questions") {
    return true;
  }
  return formFieldErrors(error).length > 0;
}

function serverPlainError(error: unknown, target: "name" | "prefix" | "audience" | "submitLabel"): string | undefined {
  const fromMap = formFieldErrors(error).find((err) => err.list === null && err.field === target)?.message;
  if (fromMap) return fromMap;
  if (error instanceof ApiError && formErrorField(error) === target) {
    return error.detail;
  }
  return undefined;
}

function FormMetadataSection({
  draft,
  editable,
  isNew,
  prefixLocked,
  nameError,
  prefixError,
  submitLabelError,
  audienceError,
  onChange,
}: {
  draft: FormDraftState;
  editable: boolean;
  isNew: boolean;
  prefixLocked: boolean;
  nameError?: string;
  prefixError?: string;
  submitLabelError?: string;
  audienceError?: string;
  onChange: (next: FormDraftState) => void;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const audienceOptions = audiences.map((aud) => ({
    value: aud,
    label: format.formatEnum("FormAudience", aud),
  }));

  return (
    <Section title={t("forms:formEditor.section")} phone="loose">
      <SectionFields className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {editable ? (
          <FormField label={t("forms:formEditor.fields.name")} required error={nameError}>
            <MaxLengthInput
              value={draft.name}
              maxLength={formLimits.name}
              autoComplete="off"
              onChange={(event) => onChange({ ...draft, name: event.target.value })}
            />
          </FormField>
        ) : (
          <ReadOnlyField label={t("forms:formEditor.fields.name")}>{draft.name || <EmptyValue />}</ReadOnlyField>
        )}

        {editable ? (
          <FormField label={t("forms:formEditor.fields.submitLabel")} required error={submitLabelError}>
            <MaxLengthInput
              value={draft.submitLabel}
              maxLength={formLimits.submitLabel}
              autoComplete="off"
              onChange={(event) => onChange({ ...draft, submitLabel: event.target.value })}
            />
          </FormField>
        ) : (
          <ReadOnlyField label={t("forms:formEditor.fields.submitLabel")} muted={!draft.submitLabel.trim()}>
            {draft.submitLabel.trim() || <EmptyValue />}
          </ReadOnlyField>
        )}

        {!editable || prefixLocked ? (
          <ReadOnlyField
            label={t("forms:formEditor.fields.prefix")}
            info={
              prefixLocked ? (
                <InfoTip
                  text={t("forms:formEditor.fields.prefixHelpLocked")}
                  title={t("forms:formEditor.fields.prefix")}
                />
              ) : undefined
            }
          >
            {draft.prefix ? <span className="font-mono">{draft.prefix}</span> : <EmptyValue />}
          </ReadOnlyField>
        ) : (
          <FormField
            label={t("forms:formEditor.fields.prefix")}
            required={!isNew}
            help={isNew ? t("forms:formEditor.fields.prefixHelpNew") : undefined}
            error={prefixError}
          >
            <MaxLengthInput
              value={draft.prefix}
              maxLength={formLimits.prefix}
              autoComplete="off"
              className="font-mono"
              onChange={(event) => onChange({ ...draft, prefix: normalizePrefixInput(event.target.value) })}
            />
          </FormField>
        )}

        <FormField label={t("forms:formEditor.fields.audience")} required={editable} error={audienceError}>
          <Picker
            value={draft.audience}
            disabled={!editable}
            options={audienceOptions}
            onChange={(next) => onChange({ ...draft, audience: next as FormAudience })}
          />
        </FormField>
      </SectionFields>
    </Section>
  );
}

function FormDesignColumns({
  phone,
  draft,
  children,
}: {
  phone: boolean;
  draft: FormDraftState;
  children: ReactNode;
}) {
  const { t } = useTranslation("forms");
  return (
    <div data-slot="form-design" className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_18.75rem]">
      <div className="flex min-w-0 flex-col gap-3.5">{children}</div>
      {phone ? null : (
        <aside aria-label={t("forms:catalog.preview.title")} className="lg:sticky lg:top-0 lg:self-start">
          <div className="flex flex-col gap-2">
            <h2 className="text-[0.8125rem] font-semibold text-[var(--t2)]">{t("forms:catalog.preview.title")}</h2>
            <FormPreviewPhone draft={draft} />
          </div>
        </aside>
      )}
    </div>
  );
}

function PreviewBarTool({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation("forms");
  return (
    <AppBarTools>
      <AppIconButton label={t("forms:catalog.preview.title")} onClick={onOpen}>
        <EyeIcon />
      </AppIconButton>
    </AppBarTools>
  );
}

export interface CatalogEditorIntegration {
  readonly includeCatalogKind?: boolean;
  readonly catalogDisabledReason?: string;
  readonly renderCatalogFields?: (props: CatalogQuestionSlotProps) => ReactNode;
}

function useDefaultCatalogIntegration(override?: CatalogEditorIntegration): Required<Pick<CatalogEditorIntegration, "includeCatalogKind">> & CatalogEditorIntegration {
  const { t } = useTranslation("forms");
  const me = useCurrentUser();
  const canReadCatalogs = me.data?.effectivePermissions.organization.includes("formcatalogs.read") ?? false;
  if (override) {
    return { includeCatalogKind: override.includeCatalogKind ?? true, ...override };
  }
  return {
    includeCatalogKind: true,
    catalogDisabledReason: canReadCatalogs ? undefined : t("forms:formEditor.catalogQuestion.permissionRequired"),
    renderCatalogFields: (slotProps) => <CatalogQuestionFields {...slotProps} canReadCatalogs={canReadCatalogs} />,
  };
}

/** Alta de un formulario en `/org/formularios/nuevo` (`FRM-Editor` s7 y `M-FRM-Editor` s25). */
export function NewFormEditor({ catalogIntegration }: { catalogIntegration?: CatalogEditorIntegration }) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const catalogConfig = useDefaultCatalogIntegration(catalogIntegration);

  const defaultSubmit = t("forms:formEditor.defaultSubmitLabel");
  const [draft, setDraft] = useState<FormDraftState>(() => emptyNewFormDraft(defaultSubmit));
  const [submitted, setSubmitted] = useState(false);
  const [openRequest, setOpenRequest] = useState<{ key: string; round: number } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  useBreadcrumbLeaf(t("forms:form.newTitle"));

  const createMutation = useIdempotentMutation<FormDetailResponse, CreateFormRequest>(
    (request, idempotencyKey) => createForm(request, idempotencyKey),
  );

  const isDirty =
    draft.name.trim() !== ""
    || draft.prefix.trim() !== ""
    || draft.audience !== "Employees"
    || draft.submitLabel.trim() !== defaultSubmit
    || draft.items.length > 0;

  const edit = useEditPage({
    isDirty,
    error: createMutation.error,
    onSeeNew: () => {},
    onContinueEditing: () => {},
    errorMessage: (err) => (errorShownInField(err) ? null : actionErrorMessage(err, t)),
  });

  const validation = submitted
    ? validateFormDraft(draft, { isNew: true, prefixLocked: false }, t, format.formatInteger)
    : { valid: true, errors: { byItemKey: {} } };

  const serverErrs: readonly FormFieldError[] = formFieldErrors(createMutation.error);

  const handleCreate = () => {
    if (createMutation.isPending) return;
    const check = validateFormDraft(draft, { isNew: true, prefixLocked: false }, t, format.formatInteger);
    setSubmitted(true);
    if (!check.valid) {
      const firstKey = Object.keys(check.errors.byItemKey)[0] ?? null;
      if (firstKey) setOpenRequest((prev) => ({ key: firstKey, round: (prev?.round ?? 0) + 1 }));
      return;
    }
    const body = toCreateFormRequest(draft);
    createMutation.mutate(body, {
      onSuccess: (created) => {
        if (!edit.canAct()) return;
        queryClient.setQueryData(formQueryKey(created.id), created);
        void queryClient.invalidateQueries({ queryKey: [...formsDefinitionsQueryRoot, "list"] });
        toastSuccess(t("forms:formEditor.created"));
        edit.allowNextNavigation();
        void navigate(`${formsPath}/${encodeURIComponent(created.id)}`, { replace: true });
      },
    });
  };

  const back = { to: formsPath, label: t("forms:form.backToList") };

  return (
    <>
      <Page
        title={t("forms:form.newTitle")}
        backTo={back}
        banner={edit.banner}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={createMutation.isPending}
              onClick={() => {
                void navigate(formsPath);
              }}
            >
              {t("common:actions.cancel")}
            </Button>
            <Button
              type="button"
              pending={createMutation.isPending}
              pendingLabel={t("common:states.saving")}
              onClick={handleCreate}
            >
              {t("forms:formEditor.create")}
            </Button>
          </>
        }
      >
        {phone ? <PreviewBarTool onOpen={() => setPreviewOpen(true)} /> : null}
        {edit.formError}
        <FormDesignColumns phone={phone} draft={draft}>
          <FormMetadataSection
            draft={draft}
            editable
            isNew
            prefixLocked={false}
            nameError={validation.errors.name ?? serverPlainError(createMutation.error, "name")}
            prefixError={validation.errors.prefix ?? serverPlainError(createMutation.error, "prefix")}
            submitLabelError={serverPlainError(createMutation.error, "submitLabel")}
            audienceError={serverPlainError(createMutation.error, "audience")}
            onChange={(next) => {
              if (createMutation.error) createMutation.reset();
              setDraft(next);
            }}
          />
          <QuestionEditor
            items={draft.items}
            editable
            localErrors={validation.errors.byItemKey}
            serverErrors={serverErrs}
            includeCatalogKind={catalogConfig.includeCatalogKind}
            catalogDisabledReason={catalogConfig.catalogDisabledReason}
            renderCatalogFields={catalogConfig.renderCatalogFields}
            openRequest={openRequest}
            onChange={(items) => {
              if (createMutation.error) createMutation.reset();
              setDraft({ ...draft, items });
            }}
          />
        </FormDesignColumns>
      </Page>
      {edit.leaveDialog}
      {phone ? <FormPreviewDialog draft={draft} open={previewOpen} onOpenChange={setPreviewOpen} /> : null}
    </>
  );
}

function emptyLoadedDetail(id: string): FormDetailResponse {
  return {
    id,
    name: "",
    prefix: "",
    prefixLocked: false,
    audience: "Employees",
    submitLabel: "",
    questions: [],
    titles: [],
    activeVersion: null,
    publication: null,
    canManage: false,
    canPublish: false,
    hasConnectedNumber: false,
    modifiedAtUtc: "1970-01-01T00:00:00Z",
    modifiedBy: "",
    version: 0,
  };
}

/** Ficha de un formulario guardado (`/org/formularios/:id`) con la pestaña «Diseño» y su editor completo (E14 F2, F3 y F5). */
export function SavedFormEditor({
  id,
  catalogIntegration,
}: {
  id: string;
  catalogIntegration?: CatalogEditorIntegration;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const back = { to: formsPath, label: t("forms:form.backToList") };

  const form = useQuery({
    queryKey: formQueryKey(id),
    queryFn: ({ signal }) => fetchForm(id, signal),
    meta: { silent: true, blocksView: true },
  });

  if (!form.isPending && !form.data) {
    return isNotFoundError(form.error) ? (
      <NotFoundPage homePath={homeOf("business")} screen={t("forms:form.screen")} back={back} />
    ) : (
      <LoadErrorPage
        onRetry={() => {
          void form.refetch();
        }}
        screen={t("forms:form.screen")}
        back={back}
      />
    );
  }

  return <LoadedFormEditor key={id} id={id} initialDetail={form.data} catalogIntegration={catalogIntegration} />;
}

function LoadedFormEditor({
  id,
  initialDetail,
  catalogIntegration,
}: {
  id: string;
  initialDetail: FormDetailResponse | undefined;
  catalogIntegration?: CatalogEditorIntegration;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: me } = useCurrentUser();
  const catalogConfig = useDefaultCatalogIntegration(catalogIntegration);

  const [searchParams] = useSearchParams();
  const [loaded, setLoaded] = useState(() => initialDetail !== undefined);
  const [tab, setTab] = useState<FormTabKey>("design");
  const [base, setBase] = useState<FormDetailResponse>(() => initialDetail ?? emptyLoadedDetail(id));
  const [draft, setDraft] = useState<FormDraftState>(() => draftFromFormDetail(initialDetail ?? emptyLoadedDetail(id)));
  const [openRequest, setOpenRequest] = useState<{ key: string; round: number } | null>(() => {
    const questionId = searchParams.get("question");
    if (!questionId || !initialDetail) return null;
    const match = draft.items.find((it) => it.itemKind === "question" && it.question.fieldId === questionId);
    return match && match.itemKind === "question" ? { key: match.question.localKey, round: 1 } : null;
  });
  if (!loaded && initialDetail) {
    const nextDraft = draftFromFormDetail(initialDetail);
    const questionId = searchParams.get("question");
    const match = questionId
      ? nextDraft.items.find((it) => it.itemKind === "question" && it.question.fieldId === questionId)
      : undefined;
    setLoaded(true);
    setBase(initialDetail);
    setDraft(nextDraft);
    if (match && match.itemKind === "question") {
      setOpenRequest({ key: match.question.localKey, round: 1 });
    }
  }
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState<unknown>(null);
  const [conflictFresh, setConflictFresh] = useState<FormDetailResponse | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [conflictUnreadable, setConflictUnreadable] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [officialPreviewOpen, setOfficialPreviewOpen] = useState(false);
  const [recoveringCut, setRecoveringCut] = useState(false);
  const [pollingCut, setPollingCut] = useState(false);
  const [unansweredAttempt, setUnansweredAttempt] = useState<UnansweredPublicationAttempt | null>(null);
  const [repeatingAttempt, setRepeatingAttempt] = useState(false);

  const officialPreviewTriggerRef = useRef<HTMLElement | null>(null);
  const startedHerePubIdRef = useRef<string | null>(null);
  const lifetimeRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    lifetimeRef.current = controller;
    return () => controller.abort();
  }, []);

  useBreadcrumbLeaf(loaded ? base.name : undefined);

  const editable = base.canManage;
  const isDirty = editable && isDraftDirty(draft, base);

  const saveMutation = useMutation({
    mutationFn: (request: UpdateFormDraftRequest) => updateFormDraft(base.id, request),
    meta: { handlesError: true },
  });

  const saving = saveMutation.isPending || recoveringCut;
  const hasSideBySideConflict = isFormConflict(saveError) && conflictFresh !== null && !conflictUnreadable;

  const reloadFreshAsBase = async () => {
    const fresh = await queryClient.fetchQuery({
      queryKey: formQueryKey(base.id),
      queryFn: ({ signal }) => fetchForm(base.id, signal),
      staleTime: 0,
    });
    setBase(fresh);
    setDraft(draftFromFormDetail(fresh));
    setUnansweredAttempt(null);
    setSaveError(null);
    setConflictFresh(null);
    setConflictOpen(false);
    setConflictUnreadable(false);
    setSubmitted(false);
  };

  const edit = useEditPage({
    isDirty,
    error: hasSideBySideConflict ? undefined : saveError,
    onSeeNew: () => {
      void reloadFreshAsBase();
    },
    onContinueEditing: () => {
      setSaveError(null);
    },
    errorMessage: (err) => (errorShownInField(err) ? null : actionErrorMessage(err, t)),
  });

  const validation = submitted
    ? validateFormDraft(draft, { isNew: false, prefixLocked: base.prefixLocked }, t, format.formatInteger)
    : { valid: true, errors: { byItemKey: {} } };

  const serverErrs: readonly FormFieldError[] = formFieldErrors(saveError);

  const handleSave = () => {
    if (saving) return;
    const check = validateFormDraft(draft, { isNew: false, prefixLocked: base.prefixLocked }, t, format.formatInteger);
    setSubmitted(true);
    if (!check.valid) {
      const firstKey = Object.keys(check.errors.byItemKey)[0] ?? null;
      if (firstKey) setOpenRequest((prev) => ({ key: firstKey, round: (prev?.round ?? 0) + 1 }));
      return;
    }
    setSaveError(null);

    const sent = toUpdateDraftRequest(draft, base.version, base.prefixLocked ? base.prefix : undefined);
    saveMutation.mutate(sent, {
      onSuccess: (updated) => {
        if (!edit.canAct()) return;
        const { nextDraft, nextSaved } = applyDraftUpdated(draft, base, sent, updated);
        setBase(nextSaved);
        setDraft(nextDraft);
        setUnansweredAttempt(null);
        setSubmitted(false);
        setSaveError(null);
        setConflictFresh(null);
        setConflictOpen(false);
        setConflictUnreadable(false);
        queryClient.setQueryData(formQueryKey(base.id), nextSaved);
        void queryClient.invalidateQueries({ queryKey: [...formsDefinitionsQueryRoot, "list"] });
        toastSuccess(t("forms:formEditor.saved", { name: nextSaved.name }));
      },
      onError: async (err) => {
        if (!edit.canAct()) return;
        if (err instanceof ApiError && err.isNetworkError) {
          setRecoveringCut(true);
          try {
            const fresh = await fetchForm(base.id);
            if (!edit.canAct()) return;
            if (matchesSavedContentIgnoringIds(sent, fresh)) {
              setBase(fresh);
              setDraft(draftFromFormDetail(fresh));
              setUnansweredAttempt(null);
              setSubmitted(false);
              setSaveError(null);
              setConflictFresh(null);
              setConflictOpen(false);
              queryClient.setQueryData(formQueryKey(base.id), fresh);
              void queryClient.invalidateQueries({ queryKey: [...formsDefinitionsQueryRoot, "list"] });
              toastSuccess(t("forms:formEditor.saved", { name: fresh.name }));
              return;
            }
          } catch {
            // La relectura también falló: se conserva el borrador y la versión previa en pantalla.
          } finally {
            setRecoveringCut(false);
          }
          toastError(t("forms:formEditor.notSaved"));
          return;
        }

        if (isFormConflict(err)) {
          setSaveError(err);
          try {
            const fresh = await fetchForm(base.id);
            if (!edit.canAct()) return;
            setConflictFresh(fresh);
            setConflictUnreadable(false);
            setConflictOpen(true);
          } catch {
            if (!edit.canAct()) return;
            setConflictUnreadable(true);
          }
          return;
        }

        if (err instanceof ApiError && (err.status >= 500 || err.status === 429)) {
          toastError(apiErrorMessage(err, t));
          return;
        }

        setSaveError(err);
        const firstServerErr = formFieldErrors(err).find((fe) => fe.list === "questions" && fe.index !== null);
        if (firstServerErr && firstServerErr.index !== null) {
          const split = splitEditorItems(draft.items);
          const offending = split.questions[firstServerErr.index];
          if (offending) setOpenRequest((prev) => ({ key: offending.localKey, round: (prev?.round ?? 0) + 1 }));
        }
      },
    });
  };

  const handleUseSaved = () => {
    if (!conflictFresh) return;
    setBase(conflictFresh);
    setDraft(draftFromFormDetail(conflictFresh));
    setUnansweredAttempt(null);
    setSaveError(null);
    setConflictFresh(null);
    setConflictOpen(false);
    setSubmitted(false);
    queryClient.setQueryData(formQueryKey(base.id), conflictFresh);
  };

  const handleKeepMine = () => {
    if (!conflictFresh) return;
    const reconciled = reconcileDraftWithFresh(draft, conflictFresh);
    setBase(conflictFresh);
    setDraft(reconciled);
    setUnansweredAttempt(null);
    setSaveError(null);
    setConflictFresh(null);
    setConflictOpen(false);
    queryClient.setQueryData(formQueryKey(base.id), conflictFresh);
  };

  const handleDiscard = () => {
    setDraft(draftFromFormDetail(base));
    setSaveError(null);
    setConflictFresh(null);
    setConflictOpen(false);
    setSubmitted(false);
    setOpenRequest(null);
    setDiscardOpen(false);
  };

  const applyServerStatePreservingDirtyDraft = (fresh: FormDetailResponse) => {
    const dirtyBefore = editable && isDraftDirty(draft, base);
    setBase(fresh);
    if (!dirtyBefore) {
      setDraft(draftFromFormDetail(fresh));
    }
    queryClient.setQueryData(formQueryKey(base.id), fresh);
    void queryClient.invalidateQueries({ queryKey: [...formsDefinitionsQueryRoot, "list"] });
  };

  const reloadFormFromServer = async () => {
    const fresh = await queryClient.fetchQuery({
      queryKey: formQueryKey(base.id),
      queryFn: ({ signal }) => fetchForm(base.id, signal),
      staleTime: 0,
    });
    if (!edit.canAct()) return;
    applyServerStatePreservingDirtyDraft(fresh);
  };

  const notifyOriginatingOutcome = (pub: FormPublicationResponse) => {
    if (startedHerePubIdRef.current !== pub.id) return;
    if (pub.state === "Published") {
      startedHerePubIdRef.current = null;
      toastSuccess(t("forms:publication.toasts.published", { n: format.formatInteger(pub.versionNumber) }));
    } else if (pub.state === "Failed") {
      startedHerePubIdRef.current = null;
      toastError(t("forms:publication.toasts.failed", { n: format.formatInteger(pub.versionNumber) }));
    }
  };

  const activePollPubId =
    base.publication && isPublicationInProgress(base.publication.state) && !pollingCut
      ? base.publication.id
      : null;

  const pollHandlersRef = useRef({
    onSuccess: (_pub: FormPublicationResponse, _freshForm: FormDetailResponse | null) => {},
    onFailure: (_err: unknown) => {},
  });
  useEffect(() => {
    pollHandlersRef.current = {
      onSuccess: (pub, freshForm) => {
        if (!edit.canAct() || base.publication?.id !== pub.id) return;
        if (freshForm) {
          applyServerStatePreservingDirtyDraft(freshForm);
        } else if (
          base.publication.state !== pub.state
          || base.publication.errorCode !== pub.errorCode
          || (base.publication.issues?.length ?? 0) !== (pub.issues?.length ?? 0)
          || base.publication.flowName !== pub.flowName
        ) {
          const nextBase: FormDetailResponse = { ...base, publication: pub };
          setBase(nextBase);
          queryClient.setQueryData(formQueryKey(base.id), nextBase);
          void queryClient.invalidateQueries({ queryKey: [...formsDefinitionsQueryRoot, "list"] });
        }
        notifyOriginatingOutcome(pub);
      },
      onFailure: (err) => {
        if (!edit.canAct() || activePollPubId === null || isPermissionLossError(err)) return;
        setPollingCut(true);
        toastError(t("forms:publication.toasts.pollingCut"));
      },
    };
  });

  useQuery({
    queryKey: activePollPubId
      ? formPublicationQueryKey(base.id, activePollPubId)
      : ([...formsDefinitionsQueryRoot, "detail", base.id, "publications", "idle"] as const),
    queryFn: async ({ signal }) => {
      try {
        const pub = await fetchFormPublication(base.id, activePollPubId!, signal);
        const freshForm = pub.state === "Published" ? await fetchForm(base.id, signal) : null;
        if (!signal.aborted) {
          pollHandlersRef.current.onSuccess(pub, freshForm);
        }
        return pub;
      } catch (err) {
        if (!signal.aborted) {
          pollHandlersRef.current.onFailure(err);
        }
        throw err;
      }
    },
    enabled: activePollPubId !== null,
    refetchInterval: 1_000,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    meta: { silent: true },
  });

  const handlePublicationAccepted = ({
    publicationId,
    state,
    versionNumber,
  }: {
    readonly publicationId: string;
    readonly state: FormPublicationState;
    readonly versionNumber: number;
  }) => {
    startedHerePubIdRef.current = publicationId;
    setPollingCut(false);
    setUnansweredAttempt(null);
    const nextPub: FormPublicationResponse = { id: publicationId, state, versionNumber };
    const nextBase: FormDetailResponse = { ...base, prefixLocked: true, publication: nextPub };
    setBase(nextBase);
    queryClient.setQueryData(formQueryKey(base.id), nextBase);
    void queryClient.invalidateQueries({ queryKey: [...formsDefinitionsQueryRoot, "list"] });
    if (!isPublicationInProgress(state)) {
      notifyOriginatingOutcome(nextPub);
      void reloadFormFromServer();
    }
  };

  const handlePublicationNetworkCut = async (attempt: UnansweredPublicationAttempt) => {
    const previousPubId = base.publication?.id;
    try {
      const fresh = await fetchForm(base.id);
      if (!edit.canAct()) return;
      const appeared = Boolean(
        fresh.publication
          && (fresh.publication.id !== previousPubId || fresh.publication.versionNumber === attempt.versionNumber),
      );
      applyServerStatePreservingDirtyDraft(fresh);
      if (appeared && fresh.publication) {
        startedHerePubIdRef.current = fresh.publication.id;
        setPollingCut(false);
        setUnansweredAttempt(null);
        notifyOriginatingOutcome(fresh.publication);
        return;
      }
    } catch {
      // Si releer también falla por red, conservamos la clave para «Repetir el mismo intento».
    }
    if (!edit.canAct()) return;
    setUnansweredAttempt(attempt);
  };

  const handleRepeatAttempt = async () => {
    if (!unansweredAttempt || repeatingAttempt) return;
    const signal = lifetimeRef.current?.signal;
    if (!signal || signal.aborted) return;
    setRepeatingAttempt(true);
    try {
      const accepted = await retryWhileInProgress(
        () =>
          createFormPublication(
            base.id,
            { contentHash: unansweredAttempt.contentHash },
            unansweredAttempt.idempotencyKey,
          ),
        signal,
      );
      if (!edit.canAct()) return;
      handlePublicationAccepted({
        publicationId: accepted.publicationId,
        state: accepted.state,
        versionNumber: unansweredAttempt.versionNumber,
      });
    } catch (caught) {
      if (!edit.canAct()) return;
      if (caught instanceof ApiError && caught.isNetworkError) {
        await handlePublicationNetworkCut(unansweredAttempt);
      } else {
        setUnansweredAttempt(null);
        try {
          await reloadFormFromServer();
        } catch {
          // Conserva lo visible si la recarga posterior falla.
        }
      }
      if (!isPermissionLossError(caught)) {
        const msg = apiErrorMessage(caught, t);
        if (msg) toastError(msg);
      }
    } finally {
      if (edit.canAct()) setRepeatingAttempt(false);
    }
  };

  const handlePublicationChecked = async (nextPub: FormPublicationResponse) => {
    setPollingCut(false);
    if (nextPub.state === "Published") {
      await reloadFormFromServer();
    } else {
      const nextBase: FormDetailResponse = { ...base, publication: nextPub };
      setBase(nextBase);
      queryClient.setQueryData(formQueryKey(base.id), nextBase);
      void queryClient.invalidateQueries({ queryKey: [...formsDefinitionsQueryRoot, "list"] });
    }
    notifyOriginatingOutcome(nextPub);
  };

  const handleJumpToQuestion = (fieldId: string) => {
    setTab("design");
    const match = draft.items.find((it) => it.itemKind === "question" && it.question.fieldId === fieldId);
    if (match && match.itemKind === "question") {
      setOpenRequest((prev) => ({ key: match.question.localKey, round: (prev?.round ?? 0) + 1 }));
    }
  };

  const handleJumpToTitle = (titleId: string) => {
    setTab("design");
    const match = draft.items.find((it) => it.itemKind === "title" && it.title.titleId === titleId);
    if (match && match.itemKind === "title") {
      setOpenRequest((prev) => ({ key: match.title.localKey, round: (prev?.round ?? 0) + 1 }));
    }
  };

  const channelIssuesByItemKey =
    base.publication?.state === "Failed" && base.publication.issues?.length
      ? groupChannelIssuesByItemKey(base.publication.issues, draft.items, {
          form: base,
          t,
          formatInteger: format.formatInteger,
          formatEnum: format.formatEnum,
        })
      : {};

  const conflictBanner = hasSideBySideConflict ? (
    phone ? (
      <PhoneBand
        tone="warning"
        role="alert"
        icon={<AlertTriangleIcon className="mt-px size-4.5 shrink-0" strokeWidth={2} />}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-2">
          {t("forms:formEditor.conflict.banner")}
          <span className="flex gap-4.5 font-semibold">
            <button type="button" onClick={() => setConflictOpen(true)}>
              {t("forms:formEditor.conflict.reviewPhone")}
            </button>
          </span>
        </span>
      </PhoneBand>
    ) : (
      <Banner
        tone="warning"
        role="alert"
        action={
          <Button type="button" variant="outline" size="sm" onClick={() => setConflictOpen(true)}>
            {t("forms:formEditor.conflict.review")}
          </Button>
        }
      >
        {t("forms:formEditor.conflict.banner")}
      </Banner>
    )
  ) : null;

  const hasActiveVersion = base.activeVersion !== null && base.activeVersion !== undefined;

  const actionsNode =
    editable || base.canPublish || (!phone && hasActiveVersion) ? (
      <PublicationBand
        form={base}
        phone={phone}
        isDirty={isDirty}
        saving={saving}
        pollingCut={pollingCut}
        unansweredAttempt={unansweredAttempt}
        repeatingAttempt={repeatingAttempt}
        onDiscardDraft={() => setDiscardOpen(true)}
        onSaveDraft={handleSave}
        onOpenPublish={() => setPublishOpen(true)}
        onOpenOfficialPreview={() => {
          officialPreviewTriggerRef.current = null;
          setOfficialPreviewOpen(true);
        }}
        onRepeatAttempt={() => {
          void handleRepeatAttempt();
        }}
        onPublicationChecked={handlePublicationChecked}
        onReloadForm={reloadFormFromServer}
      />
    ) : undefined;

  const phoneMoreActions =
    phone && hasActiveVersion
      ? {
          label: t("forms:form.moreActions", { name: base.name }),
          items: [
            {
              label: t("forms:officialPreview.open"),
              onSelect: (trigger: HTMLButtonElement | null) => {
                officialPreviewTriggerRef.current = trigger;
                setOfficialPreviewOpen(true);
              },
            },
          ],
        }
      : undefined;

  const designContent = (
    <>
      {phone ? <PreviewBarTool onOpen={() => setPreviewOpen(true)} /> : null}
      {edit.formError}
      <FormDesignColumns phone={phone} draft={draft}>
        <FormMetadataSection
          draft={draft}
          editable={editable}
          isNew={false}
          prefixLocked={base.prefixLocked}
          nameError={validation.errors.name ?? serverPlainError(saveError, "name")}
          prefixError={validation.errors.prefix ?? serverPlainError(saveError, "prefix")}
          submitLabelError={serverPlainError(saveError, "submitLabel")}
          audienceError={serverPlainError(saveError, "audience")}
          onChange={(next) => {
            if (saveError && !hasSideBySideConflict) setSaveError(null);
            setDraft(next);
          }}
        />
        <QuestionEditor
          items={draft.items}
          editable={editable}
          localErrors={validation.errors.byItemKey}
          serverErrors={serverErrs}
          channelIssuesByItemKey={channelIssuesByItemKey}
          includeCatalogKind={catalogConfig.includeCatalogKind}
          catalogDisabledReason={catalogConfig.catalogDisabledReason}
          renderCatalogFields={catalogConfig.renderCatalogFields}
          openRequest={openRequest}
          onChange={(items) => {
            if (saveError && !hasSideBySideConflict) setSaveError(null);
            setDraft({ ...draft, items });
          }}
        />
      </FormDesignColumns>
    </>
  );

  const back = { to: formsPath, label: t("forms:form.backToList") };
  const canReadFormsFlag = me ? canReadForms(me) : true;
  const canReadRecordsFlag = me ? canReadFormRecords(me) : false;
  const cachedSummary = cachedFormSummary(queryClient, id);
  const facetsCount = useQuery({
    queryKey: formRecordFacetsQueryKey(id, { dimensions: [] }),
    queryFn: ({ signal }) => fetchFormRecordFacets(id, { dimensions: [] }, signal),
    enabled: loaded && hasActiveVersion && canReadRecordsFlag,
    meta: { silent: true },
  });
  // La cantidad que vuelve a leer, como en «Respuestas»; la de la lista guardada solo mientras llega.
  const recordCount = facetsCount.data?.total ?? cachedSummary.recordCount ?? null;

  const handleTabChange = (next: FormTabKey) => {
    if (next === "design") {
      setTab("design");
      return;
    }
    void navigate(formTabPath(base.id, next));
  };

  if (!loaded) {
    return (
      <>
        <Page title={cachedSummary.name ?? t("forms:form.screen")} backTo={back}>
          <FormSkeleton zones={2} />
        </Page>
      </>
    );
  }

  return (
    <>
      <Page
        title={base.name}
        backTo={back}
        status={<PublicationStatusHeader form={base} phone={phone} />}
        banner={
          <>
            {conflictBanner}
            {edit.banner}
          </>
        }
        actions={actionsNode}
        moreActions={phoneMoreActions}
        tabs={createFormTabs(
          t,
          tab,
          handleTabChange,
          { design: designContent },
          {
            canReadForms: canReadFormsFlag,
            canReadRecords: canReadRecordsFlag,
            hasPublishedVersion: hasActiveVersion,
            recordCount,
          },
        )}
      />
      {edit.leaveDialog}
      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title={t("forms:formEditor.discardDialog.title")}
        description={t("forms:formEditor.discardDialog.description")}
        confirmLabel={t("forms:formEditor.discardDialog.confirm")}
        destructive
        onConfirm={handleDiscard}
      />
      <FormConflictDialog
        open={conflictOpen}
        fresh={conflictFresh}
        yours={draft}
        onOpenChange={setConflictOpen}
        onUseSaved={handleUseSaved}
        onKeepMine={handleKeepMine}
      />
      <PublishDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        form={base}
        onJumpToQuestion={handleJumpToQuestion}
        onJumpToTitle={handleJumpToTitle}
        onAccepted={handlePublicationAccepted}
        onNetworkCut={handlePublicationNetworkCut}
        onReloadSaved={(fresh) => {
          setBase(fresh);
          setDraft(draftFromFormDetail(fresh));
          setUnansweredAttempt(null);
          setSaveError(null);
          setConflictFresh(null);
          setConflictOpen(false);
          setSubmitted(false);
          queryClient.setQueryData(formQueryKey(base.id), fresh);
          void queryClient.invalidateQueries({ queryKey: [...formsDefinitionsQueryRoot, "list"] });
        }}
        onSyncPublication={applyServerStatePreservingDirtyDraft}
      />
      {base.activeVersion ? (
        <OfficialPreviewDialog
          open={officialPreviewOpen}
          onOpenChange={setOfficialPreviewOpen}
          formId={base.id}
          versionId={base.activeVersion.id}
          versionNumber={base.activeVersion.number}
          returnFocusTo={officialPreviewTriggerRef}
        />
      ) : null}
      {phone ? <FormPreviewDialog draft={draft} open={previewOpen} onOpenChange={setPreviewOpen} /> : null}
    </>
  );
}

/** Editor de un formulario en `/org/formularios/nuevo` y `/org/formularios/:id` (E14 F3). */
export function FormEditorPage({ catalogIntegration }: { catalogIntegration?: CatalogEditorIntegration } = {}) {
  const { id } = useParams();
  return id ? (
    <SavedFormEditor key={id} id={id} catalogIntegration={catalogIntegration} />
  ) : (
    <NewFormEditor catalogIntegration={catalogIntegration} />
  );
}
