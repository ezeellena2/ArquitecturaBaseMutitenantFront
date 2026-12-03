import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage, apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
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
import { Input } from "@/shared/ui/input";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import { homeOf } from "@/tenancy/access";
import { createForm, fetchForm, formQueryKey, formsDefinitionsQueryRoot, updateFormDraft } from "../api/forms";
import type {
  CreateFormRequest,
  FormAudience,
  FormDetailResponse,
  FormSummaryResponse,
  UpdateFormDraftRequest,
} from "../api/types";
import { MaxLengthInput } from "../components/catalog/CatalogCells";
import { CatalogQuestionFields } from "../components/CatalogQuestionFields";
import { FormConflictDialog } from "../components/FormConflictDialog";
import { FormPreviewDialog, FormPreviewPhone } from "../components/FormPreviewPhone";
import { FormWhatsAppStatus } from "../components/FormWhatsAppStatus";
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
import { createFormTabs, type FormTabKey } from "../lib/formTabs";
import { formsPath } from "../registration";

const audiences: readonly FormAudience[] = ["Employees", "Customers", "Both"];

function listedFormName(queryClient: QueryClient, id: string): string | undefined {
  for (const [, page] of queryClient.getQueriesData<{ items?: readonly FormSummaryResponse[] }>({
    queryKey: [...formsDefinitionsQueryRoot, "list"],
  })) {
    const match = page?.items?.find((item) => item.id === id);
    if (match) return match.name;
  }
  return undefined;
}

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
    return error.problem.detail || error.message;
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
            <Input
              value={draft.submitLabel}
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

/** Ficha de un formulario guardado (`/org/formularios/:id`) con la pestaña «Diseño» y su editor completo (E14 F2 y F3). */
export function SavedFormEditor({
  id,
  catalogIntegration,
}: {
  id: string;
  catalogIntegration?: CatalogEditorIntegration;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const queryClient = useQueryClient();
  const back = { to: formsPath, label: t("forms:form.backToList") };

  const form = useQuery({
    queryKey: formQueryKey(id),
    queryFn: ({ signal }) => fetchForm(id, signal),
    meta: { silent: true, blocksView: true },
  });

  useBreadcrumbLeaf(form.data?.name);

  if (form.isPending) {
    return (
      <Page title={listedFormName(queryClient, id) ?? t("forms:form.screen")} backTo={back}>
        <FormSkeleton zones={2} />
      </Page>
    );
  }

  if (!form.data) {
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

  return <LoadedFormEditor initialDetail={form.data} catalogIntegration={catalogIntegration} />;
}

function LoadedFormEditor({
  initialDetail,
  catalogIntegration,
}: {
  initialDetail: FormDetailResponse;
  catalogIntegration?: CatalogEditorIntegration;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const queryClient = useQueryClient();
  const catalogConfig = useDefaultCatalogIntegration(catalogIntegration);

  const [tab, setTab] = useState<FormTabKey>("design");
  const [base, setBase] = useState<FormDetailResponse>(initialDetail);
  const [draft, setDraft] = useState<FormDraftState>(() => draftFromFormDetail(initialDetail));
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState<unknown>(null);
  const [conflictFresh, setConflictFresh] = useState<FormDetailResponse | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [conflictUnreadable, setConflictUnreadable] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [recoveringCut, setRecoveringCut] = useState(false);
  const [openRequest, setOpenRequest] = useState<{ key: string; round: number } | null>(null);

  useBreadcrumbLeaf(base.name);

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

  const statusSummary = {
    status: (base.activeVersion ? "Published" : "Draft") as FormSummaryResponse["status"],
    activeVersionNumber: base.activeVersion?.number ?? null,
    publication: base.publication
      ? { state: base.publication.state, versionNumber: base.publication.versionNumber }
      : null,
  };

  const showActions = editable && (!phone || isDirty || saving);
  const actionsNode = showActions ? (
    <>
      <Button
        type="button"
        variant="outline"
        disabled={!isDirty || saving}
        onClick={() => setDiscardOpen(true)}
      >
        {t("forms:formEditor.discard")}
      </Button>
      <Button
        type="button"
        disabled={!isDirty}
        pending={saving}
        pendingLabel={t("common:states.saving")}
        onClick={handleSave}
      >
        {t("forms:formEditor.save")}
      </Button>
    </>
  ) : undefined;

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

  return (
    <>
      <Page
        title={base.name}
        backTo={back}
        status={<FormWhatsAppStatus form={statusSummary} phone={phone} />}
        banner={
          <>
            {conflictBanner}
            {edit.banner}
          </>
        }
        actions={actionsNode}
        tabs={createFormTabs(t, tab, setTab, { design: designContent })}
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
