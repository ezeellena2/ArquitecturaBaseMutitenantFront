import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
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
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { toastSuccess } from "@/shared/ui/sonner";
import { homeOf } from "@/tenancy/access";
import { createForm, fetchForm, formQueryKey, formsDefinitionsQueryRoot } from "../api/forms";
import { fetchFormRecordFacets, formRecordFacetsQueryKey } from "../api/records";
import type { CreateFormRequest, FormAudience, FormDetailResponse } from "../api/types";
import { MaxLengthInput } from "../components/catalog/CatalogCells";
import { CatalogQuestionFields } from "../components/CatalogQuestionFields";
import { FormConflictDialog } from "../components/FormConflictDialog";
import { FormPreviewDialog, FormPreviewPhone } from "../components/FormPreviewPhone";
import { FormWhatsAppStatus } from "../components/FormWhatsAppStatus";
import { OfficialPreviewDialog } from "../components/OfficialPreviewDialog";
import { PublicationBand, PublicationStatusHeader } from "../components/PublicationBand";
import { PublishDialog } from "../components/PublishDialog";
import { QuestionEditor, type CatalogQuestionSlotProps } from "../components/QuestionEditor";
import { formErrorField, formFieldErrors, isShownInFormField, type FormFieldError } from "../errors";
import { useFormPublicationTracking } from "../hooks/useFormPublicationTracking";
import { useSavedFormDraft } from "../hooks/useSavedFormDraft";
import {
  emptyNewFormDraft,
  normalizePrefixInput,
  toCreateFormRequest,
  validateFormDraft,
  type FormDraftState,
  type FormEditorItem,
} from "../lib/formDraft";
import { formLimits } from "../lib/formLimits";
import { groupChannelIssuesByItemKey } from "../lib/formPublication";
import { cachedFormSummary, createFormTabs, formTabPath, type FormTabKey } from "../lib/formTabs";
import { canReadFormRecords, canReadForms, formsPath } from "../registration";

const audiences: readonly FormAudience[] = ["Employees", "Customers", "Both"];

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

const newFormStatus = { status: "Draft", activeVersionNumber: null, publication: null } as const;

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
    errorMessage: (err) => (isShownInFormField(err) ? null : actionErrorMessage(err, t)),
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
        // FRM-Editor s7 y M-FRM-Editor s25: el alta ya es un borrador, con su punto bajo el título y como subtítulo de la barra.
        status={<FormWhatsAppStatus form={newFormStatus} phone={phone} editor />}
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
        {/* Mientras se crea no se edita: lo escrito en ese rato se perdería al abrir el formulario creado. */}
        <fieldset disabled={createMutation.isPending} className="m-0 min-w-0 border-0 p-0">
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
        </fieldset>
      </Page>
      {edit.leaveDialog}
      {phone ? <FormPreviewDialog draft={draft} open={previewOpen} onOpenChange={setPreviewOpen} /> : null}
    </>
  );
}

/** El aviso del 409 con el conflicto lado a lado: «Revisar» abre el diálogo (en el teléfono, en la franja de arriba). */
function FormConflictBanner({ phone, onReview }: { phone: boolean; onReview: () => void }) {
  const { t } = useTranslation("forms");
  return phone ? (
    <PhoneBand tone="warning" role="alert" icon={<AlertTriangleIcon className="mt-px size-4.5 shrink-0" strokeWidth={2} />}>
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        {t("forms:formEditor.conflict.banner")}
        <span className="flex gap-4.5 font-semibold">
          <button type="button" onClick={onReview}>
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
        <Button type="button" variant="outline" size="sm" onClick={onReview}>
          {t("forms:formEditor.conflict.review")}
        </Button>
      }
    >
      {t("forms:formEditor.conflict.banner")}
    </Banner>
  );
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
  const queryClient = useQueryClient();
  const back = { to: formsPath, label: t("forms:form.backToList") };

  const form = useQuery({
    queryKey: formQueryKey(id),
    queryFn: ({ signal }) => fetchForm(id, signal),
    meta: { silent: true, blocksView: true },
  });

  if (form.isPending) {
    return (
      <Page title={cachedFormSummary(queryClient, id).name ?? t("forms:form.screen")} backTo={back}>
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

  return <LoadedFormEditor key={id} saved={form.data} catalogIntegration={catalogIntegration} />;
}

/**
 * El editor con la ficha ya leída: compone el borrador (`useSavedFormDraft`) y la publicación (`useFormPublicationTracking`),
 * que leen y escriben la ficha en su caché, y dibuja la pantalla con sus diálogos.
 */
function LoadedFormEditor({
  saved,
  catalogIntegration,
}: {
  saved: FormDetailResponse;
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

  const editor = useSavedFormDraft(saved, searchParams.get("question"));
  const publication = useFormPublicationTracking(saved, editor.edit.canAct);
  const { draft, edit, validation, saveError } = editor;

  const [tab, setTab] = useState<FormTabKey>("design");
  const [discardOpen, setDiscardOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [officialPreviewOpen, setOfficialPreviewOpen] = useState(false);
  const officialPreviewTriggerRef = useRef<HTMLElement | null>(null);

  useBreadcrumbLeaf(saved.name);

  const editable = saved.canManage;
  const hasActiveVersion = saved.activeVersion !== null && saved.activeVersion !== undefined;

  const openItem = (matches: (item: FormEditorItem) => boolean) => {
    setTab("design");
    const match = draft.items.find(matches);
    if (match) editor.requestOpen(match.itemKind === "question" ? match.question.localKey : match.title.localKey);
  };

  const channelIssuesByItemKey =
    saved.publication?.state === "Failed" && saved.publication.issues?.length
      ? groupChannelIssuesByItemKey(saved.publication.issues, draft.items, {
          form: saved,
          t,
          formatInteger: format.formatInteger,
          formatEnum: format.formatEnum,
        })
      : {};

  const actionsNode =
    editable || saved.canPublish || (!phone && hasActiveVersion) ? (
      <PublicationBand
        form={saved}
        phone={phone}
        isDirty={editor.isDirty}
        saving={editor.saving}
        pollingCut={publication.pollingCut}
        unansweredAttempt={publication.unansweredAttempt}
        repeatingAttempt={publication.repeatingAttempt}
        onDiscardDraft={() => setDiscardOpen(true)}
        onSaveDraft={editor.save}
        onOpenPublish={() => setPublishOpen(true)}
        onOpenOfficialPreview={() => {
          officialPreviewTriggerRef.current = null;
          setOfficialPreviewOpen(true);
        }}
        onRepeatAttempt={() => {
          void publication.repeatAttempt();
        }}
        onPublicationChecked={publication.onChecked}
        onReloadForm={publication.reload}
      />
    ) : undefined;

  const phoneMoreActions =
    phone && hasActiveVersion
      ? {
          label: t("forms:form.moreActions", { name: saved.name }),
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
          prefixLocked={saved.prefixLocked}
          nameError={validation.errors.name ?? serverPlainError(saveError, "name")}
          prefixError={validation.errors.prefix ?? serverPlainError(saveError, "prefix")}
          submitLabelError={serverPlainError(saveError, "submitLabel")}
          audienceError={serverPlainError(saveError, "audience")}
          onChange={editor.change}
        />
        <QuestionEditor
          items={draft.items}
          editable={editable}
          localErrors={validation.errors.byItemKey}
          serverErrors={editor.serverErrors}
          channelIssuesByItemKey={channelIssuesByItemKey}
          includeCatalogKind={catalogConfig.includeCatalogKind}
          catalogDisabledReason={catalogConfig.catalogDisabledReason}
          renderCatalogFields={catalogConfig.renderCatalogFields}
          openRequest={editor.openRequest}
          onChange={(items) => editor.change({ ...draft, items })}
        />
      </FormDesignColumns>
    </>
  );

  const back = { to: formsPath, label: t("forms:form.backToList") };
  const canReadFormsFlag = me ? canReadForms(me) : true;
  const canReadRecordsFlag = me ? canReadFormRecords(me) : false;
  const cachedSummary = cachedFormSummary(queryClient, saved.id);
  const facetsCount = useQuery({
    queryKey: formRecordFacetsQueryKey(saved.id, { dimensions: [] }),
    queryFn: ({ signal }) => fetchFormRecordFacets(saved.id, { dimensions: [] }, signal),
    enabled: hasActiveVersion && canReadRecordsFlag,
    meta: { silent: true },
  });
  // La cantidad que vuelve a leer, como en «Respuestas»; la de la lista guardada solo mientras llega.
  const recordCount = facetsCount.data?.total ?? cachedSummary.recordCount ?? null;

  const handleTabChange = (next: FormTabKey) => {
    if (next === "design") {
      setTab("design");
      return;
    }
    void navigate(formTabPath(saved.id, next));
  };

  return (
    <>
      <Page
        title={saved.name}
        backTo={back}
        status={<PublicationStatusHeader form={saved} phone={phone} />}
        banner={
          <>
            {editor.hasSideBySideConflict ? (
              <FormConflictBanner phone={phone} onReview={() => editor.conflict.setOpen(true)} />
            ) : null}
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
        onConfirm={() => {
          editor.discard();
          setDiscardOpen(false);
        }}
      />
      <FormConflictDialog
        open={editor.conflict.open}
        fresh={editor.conflict.fresh}
        yours={draft}
        onOpenChange={editor.conflict.setOpen}
        onUseSaved={editor.takeSaved}
        onKeepMine={editor.keepMine}
      />
      <PublishDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        form={saved}
        onJumpToQuestion={(fieldId) => openItem((item) => item.itemKind === "question" && item.question.fieldId === fieldId)}
        onJumpToTitle={(titleId) => openItem((item) => item.itemKind === "title" && item.title.titleId === titleId)}
        onAccepted={publication.onAccepted}
        onNetworkCut={publication.onNetworkCut}
        onReloadSaved={editor.resetTo}
        onSyncPublication={publication.putInCache}
      />
      {saved.activeVersion ? (
        <OfficialPreviewDialog
          open={officialPreviewOpen}
          onOpenChange={setOfficialPreviewOpen}
          formId={saved.id}
          versionId={saved.activeVersion.id}
          versionNumber={saved.activeVersion.number}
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
