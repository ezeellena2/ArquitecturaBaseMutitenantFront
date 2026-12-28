import { DocumentReadingSection } from "../documents/components/DocumentReadingSection";
import { canAttachOriginal, canReadQuestion, readingQuestionId, unavailableAutoLoad } from "../documents/lib/documentReading";
import { recordScopeKey } from "../lib/recordFilters";
import { apiTypeOfQuestion } from "../lib/formDraft";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, CirclePlay, Copy, Folders, GitBranch, ListChecks, MoreHorizontal, ScanText, SlidersHorizontal, Sparkles, Trash2, Workflow } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { sameRequestBody, useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useListReturn } from "@/shared/hooks/useListReturn";
import { cn } from "@/shared/lib/utils";
import { AppIconButton } from "@/shared/ui/app/AppBar";
import { AppBarTools } from "@/shared/ui/app/AppBarTools";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { PhoneBand } from "@/shared/ui/app/PhoneBand";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { FormField } from "@/shared/ui/FormField";
import { AlertTriangleIcon, EyeIcon, InfoIcon } from "@/shared/ui/icons";
import { InfoTip } from "@/shared/ui/InfoTip";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { toastSuccess } from "@/shared/ui/sonner";
import { Textarea } from "@/shared/ui/textarea";
import { homeOf } from "@/tenancy/access";
import { createForm, fetchForm, formQueryKey, formsDefinitionsQueryRoot } from "../api/forms";
import { fetchOrganizationFormSettings, organizationFormSettingsKey } from "../api/settings";
import { fetchFormRecordFacets, formRecordFacetsQueryKey } from "../api/records";
import type { CreateFormRequest, FormAudience, FormDetailResponse } from "../api/types";
import { formReactivateParam } from "../columns";
import { MaxLengthInput } from "../components/catalog/CatalogCells";
import { CatalogQuestionFields } from "../components/CatalogQuestionFields";
import { CopyFormDialog } from "../components/CopyFormDialog";
import { AssignFoldersDialog } from "../components/folders/AssignFoldersDialog";
import { DeactivationDetailsDialog } from "../components/DeactivationDetailsDialog";
import { DesignCard, type DesignCardRow } from "../components/design/DesignCards";
import { DesignViewSwitch } from "../components/design/DesignViewSwitch";
import { FormBandLoading } from "../components/FormBandLoading";
import { FormConflictDialog } from "../components/FormConflictDialog";
import { FormPreviewDialog, FormPreviewPhone } from "../components/FormPreviewPhone";
import { FormWhatsAppStatus } from "../components/FormWhatsAppStatus";
import { DeactivateFormDialog, RemoveFormDialog } from "../components/LifecycleDialogs";
import { OfficialPreviewDialog } from "../components/OfficialPreviewDialog";
import { DraftActions, PublicationBand, PublicationStatusHeader } from "../components/PublicationBand";
import { PublishDialog } from "../components/PublishDialog";
import { QuestionEditor, type CatalogQuestionSlotProps } from "../components/QuestionEditor";
import { formErrorField, formFieldErrors, isShownInFormField, type FormFieldError } from "../errors";
import { useComponentCount } from "../hooks/useComponentCount";
import { useFormPublicationTracking } from "../hooks/useFormPublicationTracking";
import { useSavedFormDraft } from "../hooks/useSavedFormDraft";
import {
  emptyNewFormDraft,
  normalizePrefixInput,
  toCreateFormRequest,
  toQuestionInput,
  validateFormDraft,
  type FormDraftState,
  type FormEditorItem,
} from "../lib/formDraft";
import { rejectedQuestionKey, serverErrorView, type FormDesignView } from "../lib/formDesignViews";
import { formLimits } from "../lib/formLimits";
import { openPublicationReason, removeDisabledReason } from "../lib/formLifecycle";
import { formPublishDisabledReason, groupChannelIssuesByItemKey } from "../lib/formPublication";
import { cachedFormSummary, createFormTabs, formCover, formCoverOf, formTabPath, type FormTabKey } from "../lib/formTabs";
import { useFolderBreadcrumb } from "../lib/folderNavigation";
import { canManageFormRules, canManageFormSuggestions, canReadFormRecords, canReadForms, formsPath } from "../registration";

const audiences: readonly FormAudience[] = ["Employees", "Customers", "Both"];

function serverPlainError(error: unknown, target: "name" | "prefix" | "audience" | "submitLabel" | "appOnly" | "offerWhen"): string | undefined {
  const fromMap = formFieldErrors(error).find((err) => err.list === null && err.field === target)?.message;
  if (fromMap) return fromMap;
  if (error instanceof ApiError && formErrorField(error) === target) {
    return error.detail;
  }
  return undefined;
}

/** Los datos del formulario: todos en el alta; en uno guardado, «General» o «Canales» (lienzo V4B-Editor). */
function FormMetadataSection({
  part = "general",
  draft,
  editable,
  isNew,
  prefixLocked,
  showChannel,
  showOfferWhen,
  audienceId,
  channelError,
  nameError,
  prefixError,
  submitLabelError,
  audienceError,
  offerWhenError,
  onChange,
}: {
  part?: "general" | "channels";
  draft: FormDraftState;
  editable: boolean;
  isNew: boolean;
  prefixLocked: boolean;
  showChannel?: boolean;
  showOfferWhen?: boolean;
  audienceId?: string;
  channelError?: string;
  nameError?: string;
  prefixError?: string;
  submitLabelError?: string;
  audienceError?: string;
  offerWhenError?: string;
  onChange: (next: FormDraftState) => void;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const audienceOptions = audiences.map((aud) => ({
    value: aud,
    label: format.formatEnum("FormAudience", aud),
  }));
  const general = part === "general";
  const offerLabel = t("forms:formEditor.fields.offerWhen");
  const offerHelp = t(draft.appOnly ? "forms:formEditor.fields.offerAppOnly" : "forms:formEditor.fields.offerWhenHelp");

  return (
    <Section title={t(general ? "forms:formEditor.section" : "forms:formEditor.views.channels")} headingIcon={<SlidersHorizontal className="size-4" />}>
      <SectionFields className="grid grid-cols-1 gap-3.5 @xl:grid-cols-2">
        {general ? <>{editable ? (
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
        )}</> : null}

        {!general && showChannel ? <FormField label={t("forms:publication.destination.label")} error={channelError}>
          <Picker
            value={draft.appOnly ? "app" : "both"}
            disabled={!editable}
            options={[
              { value: "both", label: t("forms:publication.destination.both") },
              { value: "app", label: t("forms:publication.destination.app"),
                disabledReason: draft.audience === "Customers" ? t("forms:publication.destination.customersOnly") : undefined },
            ]}
            onChange={(target) => onChange({ ...draft, appOnly: target === "app" })}
          />
        </FormField> : null}
        <FormField label={t("forms:formEditor.fields.audience")} required={editable} error={audienceError}>
          <Picker
            id={audienceId}
            value={draft.audience}
            disabled={!editable}
            options={audienceOptions}
            onChange={(next) => {
              const audience = next as FormAudience;
              onChange({ ...draft, audience, appOnly: audience === "Customers" ? false : draft.appOnly });
            }}
          />
        </FormField>
        {!general && showOfferWhen ? <div className="@xl:col-span-2">
          {editable && !draft.appOnly ? <FormField label={offerLabel} help={offerHelp} error={offerWhenError}>
            <Textarea value={draft.offerWhen ?? ""} maxLength={formLimits.offerWhen}
              onChange={(event) => onChange({ ...draft, offerWhen: event.target.value })} />
          </FormField> : <ReadOnlyField label={offerLabel} control="area" info={<InfoTip title={offerLabel} text={offerHelp} />}>
            {draft.offerWhen || <EmptyValue />}
          </ReadOnlyField>}
        </div> : null}
      </SectionFields>
    </Section>
  );
}

/** Después de llevar a la persona a la parte con el error, el foco va al campo que hay que corregir. */
function useFocusInvalidField() {
  const area = useRef<HTMLDivElement>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (round) area.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [round]);
  return { area, focusInvalid: () => setRound((previous) => previous + 1) };
}

/** Las preguntas con lo que las acompaña: al costado, o debajo si no entra. */
function FormDesignColumns({ children, aside, preview }: { children: ReactNode; aside: ReactNode; preview: boolean }) {
  return <div data-slot="form-design" className={cn("grid items-start gap-3.5",
    aside && (preview ? "@3xl:grid-cols-[minmax(0,1fr)_21rem] @6xl:grid-cols-[minmax(0,1fr)_28rem]" : "@3xl:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]"))}>
    <div className="flex min-w-0 flex-col gap-3.5">{children}</div>
    {aside ? <div className="flex min-w-0 flex-col gap-3.5">{aside}</div> : null}
  </div>;
}

/** Cómo lo ve quien lo completa, al lado de la pregunta que se está editando. */
function DraftPreview({ draft, openKey }: { draft: FormDraftState; openKey: string | null }) {
  const { t } = useTranslation("forms");
  const expanded = draft.items.some((item) => item.itemKind === "question"
    && (item.question.kind === "Rows" || item.question.kind === "Calculation" || Boolean(item.question.visibleIf?.length)));
  return <aside aria-label={t("forms:catalog.preview.title")} className="@3xl:sticky @3xl:top-0">
    <Section title={t("forms:catalog.preview.title")} headingIcon={<EyeIcon className="size-4" />}>
      <SectionFields><FormPreviewPhone draft={draft} expanded={expanded} focusKey={openKey} /></SectionFields>
    </Section>
  </aside>;
}

/** Los tres datos de arriba de «Diseño»: preguntas, obligatorias y prefijo. */
function DesignNumbers({ draft }: { draft: FormDraftState }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const questions = draft.items.flatMap((item) => item.itemKind === "question" && item.question.kind !== "Rows" ? [item.question] : []);
  const required = questions.filter((question) => question.kind !== "Calculation" && toQuestionInput(question).required).length;
  return <DetailGrid layout="stacked" className="grid-cols-3 px-1" items={[
    { key: "questions", label: t("formEditor.overview.questions"), value: format.formatInteger(questions.length) },
    { key: "required", label: t("formEditor.overview.required"), value: format.formatInteger(required) },
    { key: "prefix", label: t("formEditor.overview.prefix"), value: draft.prefix || <EmptyValue /> },
  ].map((item) => ({ ...item, compact: true, valueClassName: "text-base font-semibold tabular-nums" }))} />;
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

/** M-FRM-Editor-Baja: en un dado de baja, la ⓘ de la barra abre quién lo dio de baja, cuándo y qué pasa en WhatsApp. */
function DeactivationBarTool({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation("forms");
  return (
    <AppBarTools>
      <AppIconButton label={t("forms:form.deactivation.details")} onClick={onOpen}>
        <InfoIcon />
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

  const { data: me } = useCurrentUser();
  const filesAvailable = me?.moduleCapabilities?.some((item) => item.key === "form-files" && item.available) ?? false;
  const fileSettings = useQuery({
    queryKey: organizationFormSettingsKey,
    queryFn: ({ signal }) => fetchOrganizationFormSettings(signal),
    enabled: filesAvailable,
    meta: { silent: true },
  }).data;
  const maxFileMiB = fileSettings && Math.min(fileSettings.maxFileMiB, fileSettings.platformMaxFileMiB);

  const defaultSubmit = t("forms:formEditor.defaultSubmitLabel");
  const [draft, setDraft] = useState<FormDraftState>(() => emptyNewFormDraft(defaultSubmit));
  const [submitted, setSubmitted] = useState(false);
  const [openRequest, setOpenRequest] = useState<{ key: string | null; round: number } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [openQuestion, setOpenQuestion] = useState<string | null>(null);

  useBreadcrumbLeaf(t("forms:form.newTitle"));

  const { area: dataArea, focusInvalid } = useFocusInvalidField();
  const createMutation = useIdempotentMutation<FormDetailResponse, CreateFormRequest>(
    (request, idempotencyKey) => createForm(request, idempotencyKey),
    { sameOperation: sameRequestBody },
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
      setOpenRequest((prev) => ({ key: firstKey, round: (prev?.round ?? 0) + 1 }));
      if (!firstKey) focusInvalid();
      return;
    }
    const body = toCreateFormRequest(draft);
    createMutation.mutate(body, {
      onError: (error) => {
        // Lo rechazado puede estar tapado por la pregunta abierta: se abre la que corresponde, o se la cierra y se va al dato.
        const rejected = rejectedQuestionKey(error, draft.items);
        if (!edit.canAct() || (!rejected && !serverErrorView(error))) return;
        setOpenRequest((prev) => ({ key: rejected, round: (prev?.round ?? 0) + 1 }));
        if (!rejected) focusInvalid();
      },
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

  const back = { ...useListReturn(formsPath), label: t("forms:form.backToList") };

  return (
    <>
      <Page
        title={t("forms:form.newTitle")}
        cover={formCover}
        phoneBody="gray"
        backTo={back}
        // FRM-Editor s7 y M-FRM-Editor s25: el alta ya es un borrador, y lo dice su banda.
        summary={<FormWhatsAppStatus form={newFormStatus} phone editor />}
        footerActions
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
        <fieldset disabled={createMutation.isPending} className="@container m-0 min-w-0 border-0 p-0 max-md:px-3 max-md:pt-3">
          <FormDesignColumns preview={!phone || openQuestion !== null} aside={!phone || openQuestion ? <DraftPreview draft={draft} openKey={openQuestion} /> : null}>
            {/* Con una pregunta abierta, los datos siguen montados y escondidos: conservan lo escrito y sus errores. */}
            <div ref={dataArea} hidden={openQuestion !== null}>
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
            </div>
            <QuestionEditor
              items={draft.items}
              filesAvailable={filesAvailable}
              maxFileMiB={maxFileMiB}
              editable
              localErrors={validation.errors.byItemKey}
              serverErrors={serverErrs}
              dependentListsAllowed={draft.audience !== "Customers"}
              includeCatalogKind={catalogConfig.includeCatalogKind}
              catalogDisabledReason={catalogConfig.catalogDisabledReason}
              renderCatalogFields={catalogConfig.renderCatalogFields}
              openRequest={openRequest}
              onOpenChange={setOpenQuestion}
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
  const back = { ...useListReturn(formsPath), label: t("forms:form.backToList") };

  const form = useQuery({
    queryKey: formQueryKey(id),
    queryFn: ({ signal }) => fetchForm(id, signal),
    meta: { silent: true, blocksView: true },
  });

  if (form.isPending) {
    return <FormBandLoading id={id} title={t("forms:form.screen")} back={back} />;
  }

  if (!form.data) {
    return isNotFoundError(form.error) ? (
      <NotFoundPage homePath={homeOf("business")} back={back} />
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
  const [searchParams, setSearchParams] = useSearchParams();

  const editor = useSavedFormDraft(saved, searchParams.get("question"));
  const publication = useFormPublicationTracking(saved, editor.edit.canAct);
  const { draft, edit, validation, saveError } = editor;

  const editable = saved.canManage;
  const filesAvailable = me?.moduleCapabilities?.some((item) => item.key === "form-files" && item.available) ?? false;
  const hasActiveVersion = saved.activeVersion !== null && saved.activeVersion !== undefined;
  const deactivated = saved.deactivated != null;
  const showOfficialPreview = hasActiveVersion && !deactivated && !saved.activeVersion?.appOnly
    && !draft.appOnly && saved.whatsAppConnected !== false;
  // Reactivar es publicar (E17, 175): «Reactivar» apagado dice el mismo motivo que «Publicar en WhatsApp».
  const reactivateReason = formPublishDisabledReason(
    saved,
    { isDirty: editor.isDirty, saving: editor.saving, unansweredAttempt: publication.unansweredAttempt },
    t,
    format.formatInteger,
  );

  const [tab, setTab] = useState<FormTabKey>("design");
  const [view, setView] = useState<FormDesignView>("design");
  const [openQuestion, setOpenQuestion] = useState<string | null>(null);
  const [foldersDialogTrigger, setFoldersDialogTrigger] = useState<HTMLElement | null | undefined>(undefined);
  const { area: designArea, focusInvalid } = useFocusInvalidField();
  // Un campo rechazado o una pregunta por abrir pueden estar en una parte que no se ve: se pasa a ella.
  const [seenError, setSeenError] = useState<unknown>(null);
  if (saveError !== seenError) {
    setSeenError(saveError);
    const errorView = serverErrorView(saveError);
    if (errorView) {
      setView(errorView);
      focusInvalid();
    }
  }
  const openRound = editor.openRequest?.round ?? 0;
  const [seenRound, setSeenRound] = useState(openRound);
  if (openRound !== seenRound) {
    setSeenRound(openRound);
    if (openRound && view !== "questions") setView("design");
  }
  const audienceId = useId();
  const [discardOpen, setDiscardOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  // «Reactivar» del ⋮ de la lista (131) llega con `?reactivate=1` y abre acá su diálogo, si se puede reactivar.
  const [publishOpen, setPublishOpen] = useState(
    () => deactivated && searchParams.get(formReactivateParam) === "1" && reactivateReason === undefined,
  );
  const [officialPreviewOpen, setOfficialPreviewOpen] = useState(false);
  const [deactivationOpen, setDeactivationOpen] = useState(false);
  const [lifecycleAction, setLifecycleAction] = useState<EditorLifecycleAction | null>(null);
  const officialPreviewTriggerRef = useRef<HTMLElement | null>(null);
  // Al darlo de baja desaparece «Más acciones», que tenía el foco: sigue en «Reactivar».
  const justDeactivated = useRef(false);
  useEffect(() => {
    if (!deactivated || !justDeactivated.current) return;
    justDeactivated.current = false;
    requestAnimationFrame(() => {
      // Si ya siguió en otra cosa, no se le saca.
      if (document.activeElement === document.body) document.querySelector<HTMLElement>("[data-slot=publication-actions] button")?.focus();
    });
  }, [deactivated]);

  useBreadcrumbLeaf(saved.name);
  const folder = useFolderBreadcrumb();

  // El pedido de abrir «Reactivar» vale una vez: se saca de la dirección para que volver o recargar no lo repita.
  useEffect(() => {
    if (!searchParams.has(formReactivateParam)) return;
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete(formReactivateParam);
      return next;
    }, { replace: true });
  }, [searchParams, setSearchParams]);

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
          format,
          formatInteger: format.formatInteger,
          formatEnum: format.formatEnum,
        })
      : {};

  const publicationActions = (
    <PublicationBand
      form={saved}
      isDirty={editor.isDirty}
      saving={editor.saving}
      pollingCut={publication.pollingCut}
      unansweredAttempt={publication.unansweredAttempt}
      repeatingAttempt={publication.repeatingAttempt}
      onOpenPublish={() => setPublishOpen(true)}
      showOfficialPreview={showOfficialPreview}
      onOpenOfficialPreview={(trigger) => {
        officialPreviewTriggerRef.current = trigger;
        setOfficialPreviewOpen(true);
      }}
      onRepeatAttempt={() => {
        void publication.repeatAttempt();
      }}
      onPublicationChecked={publication.onChecked}
      onReloadForm={publication.reload}
    />
  );
  const publicationStatus = <PublicationStatusHeader form={saved} phone={phone} onOpenDeactivation={() => setDeactivationOpen(true)} />;
  const draftActions = editable ? (
    <DraftActions isDirty={editor.isDirty} saving={editor.saving}
      onDiscard={saved.canPublish && saved.publication?.state === "Unconfirmed" && !editor.isDirty && !editor.saving ? undefined : () => setDiscardOpen(true)}
      onSave={() => {
        if (editor.save()) return;
        setView("general");
        focusInvalid();
      }} />
  ) : undefined;

  const openLifecycle = (kind: EditorLifecycleAction["kind"]) => (trigger: HTMLButtonElement | null) =>
    setLifecycleAction({ kind, trigger });

  // FRM-Editor-Baja y M-FRM-Editor-Baja: el ⋮ de un dado de baja lleva Copiar y, separado, Borrar, apagado con su motivo
  // (132 y 211); «Reactivar» está en la banda. Sin el permiso, la opción no se dibuja. La ficha no trae los envíos
  // abiertos (se leen al abrir la ⓘ, 175): si no dejan borrar, lo dice el diálogo con el motivo de la lista.
  const moreActions = deactivated
    ? {
        label: t("forms:form.moreActions", { name: saved.name }),
        items: [
          {
            label: t("forms:folders.assignFolders"),
            icon: Folders,
            hidden: !editable,
            onSelect: (trigger: HTMLButtonElement | null) => setFoldersDialogTrigger(trigger),
          },
          {
            label: t("forms:forms.actions.copy"),
            icon: Copy,
            hidden: !editable,
            // Copiar copia lo guardado: con cambios sin guardar, primero se guardan, como para reactivar.
            disabledReason: editor.isDirty || editor.saving ? t("forms:publication.reasons.unsavedChanges") : undefined,
            onSelect: openLifecycle("copy"),
          },
          {
            label: t("forms:forms.actions.remove"),
            icon: Trash2,
            destructive: true,
            hidden: !editable,
            disabledReason: removeDisabledReason(
              { activeVersionNumber: saved.activeVersion?.number ?? null, hasRecords: saved.hasRecords, publication: saved.publication ?? null },
              t,
              format.formatInteger,
            ),
            onSelect: openLifecycle("remove"),
          },
        ],
      }
    : undefined;

  const componentCount = useComponentCount(saved, draft.appOnly ?? false);
  const readingQuestions = draft.items.flatMap((item) => item.itemKind === "question" ? [item.question] : []);
  const documentReading = draft.reading;
  const readingAttachments = readingQuestions.filter(canAttachOriginal).map((question) => ({
    id: readingQuestionId(question), label: question.label,
  }));
  const readingBlocked = documentReading && unavailableAutoLoad(readingQuestions, documentReading)
    ? t("forms:documents.autoLoadBlocked") : saved.autoLoadBlockedReason ?? undefined;
  const hasAssistant = me?.features.includes("assistant") ?? false;
  const canSeeReading = Boolean(documentReading) || (hasAssistant && editable);
  const conditional = readingQuestions.filter((question) => question.visibleIf?.length);
  const publicationOpen = openPublicationReason(saved.publication, t, format.formatInteger);
  const unsaved = editor.isDirty || editor.saving ? t("forms:publication.reasons.unsavedChanges") : undefined;

  const settingsRows: DesignCardRow[] = [
    { key: "showIf", icon: GitBranch, title: t("forms:formEditor.overview.showIf"),
      detail: conditional.length === 0 ? t("forms:formEditor.overview.showIfNone")
        : conditional.length === 1 ? conditional[0].label.trim() || t("forms:formEditor.questions.untitled")
          : t("forms:formEditor.overview.showIfCount", { n: format.formatInteger(conditional.length) }),
      onSelect: () => { if (conditional.length === 1) editor.requestOpen(conditional[0].localKey); else setView("questions"); } },
    ...(hasAssistant ? [{ key: "assistant", icon: Sparkles, title: t("forms:formEditor.overview.assistant"),
      detail: draft.appOnly ? t("forms:formEditor.fields.offerAppOnly")
        : t(draft.offerWhen?.trim() ? "forms:formEditor.overview.assistantSet" : "forms:formEditor.overview.assistantNone"),
      onSelect: () => setView("channels") }] : []),
    ...(canSeeReading ? [{ key: "reading", icon: ScanText, title: t("forms:formEditor.overview.reading"),
      detail: t(documentReading ? "forms:documents.readingEnabled" : "forms:documents.readingDisabled"),
      onSelect: () => setView("reading") }] : []),
  ];
  const afterRows: DesignCardRow[] = [
    ...(me && canManageFormRules(me) ? [{ key: "rules", icon: Workflow, title: t("forms:formEditor.overview.rules"),
      detail: t("forms:formEditor.overview.rulesDetail"), onSelect: () => { void navigate(formTabPath(saved.id, "rules")); } }] : []),
    ...(me && canManageFormSuggestions(me) ? [{ key: "suggestions", icon: CirclePlay, title: t("forms:formEditor.overview.suggestions"),
      detail: t("forms:formEditor.overview.suggestionsDetail"),
      disabledReason: draft.appOnly ? t("forms:formEditor.fields.offerAppOnly") : undefined,
      onSelect: () => { void navigate(formTabPath(saved.id, "suggestions")); } }] : []),
  ];
  // Un dado de baja tiene Copiar y Borrar en su ⋮ (FRM-Editor-Baja).
  const actionRows: DesignCardRow[] = deactivated ? [] : [
    ...(editable ? [{ key: "folders", icon: Folders, title: t("forms:folders.assignFolders"), detail: t("forms:folders.section"),
      onSelect: (trigger: HTMLButtonElement | null) => setFoldersDialogTrigger(trigger) }] : []),
    ...(editable ? [{ key: "copy", icon: Copy, title: t("forms:forms.actions.copy"), detail: t("forms:formEditor.overview.copyDetail"),
      disabledReason: unsaved, onSelect: openLifecycle("copy") }] : []),
    ...(saved.canPublish && hasActiveVersion ? [{ key: "deactivate", icon: Ban, title: t("forms:forms.actions.deactivate"),
      detail: t("forms:formEditor.overview.deactivateDetail"), destructive: true, disabledReason: publicationOpen ?? unsaved,
      onSelect: openLifecycle("deactivate") }] : []),
  ];

  const views: FormDesignView[] = ["design", "general", "questions", "channels", ...(canSeeReading ? ["reading" as const] : [])];
  const shownView = views.includes(view) ? view : "design";
  const showsQuestions = shownView === "design" || shownView === "questions";
  const editingQuestion = showsQuestions && openQuestion !== null;
  const metadata = {
    draft, editable, audienceId,
    isNew: false,
    prefixLocked: saved.prefixLocked,
    showChannel: saved.whatsAppConnected ?? saved.hasConnectedNumber,
    showOfferWhen: hasAssistant,
    channelError: serverPlainError(saveError, "appOnly"),
    nameError: validation.errors.name ?? serverPlainError(saveError, "name"),
    prefixError: validation.errors.prefix ?? serverPlainError(saveError, "prefix"),
    submitLabelError: serverPlainError(saveError, "submitLabel"),
    audienceError: serverPlainError(saveError, "audience"),
    offerWhenError: serverPlainError(saveError, "offerWhen"),
    onChange: editor.change,
  };
  const viewsWithErrors = new Set<FormDesignView>([
    ...(metadata.nameError ?? metadata.prefixError ?? metadata.submitLabelError ?? metadata.audienceError ? ["general" as const] : []),
    ...(metadata.channelError ?? metadata.offerWhenError ? ["channels" as const] : []),
  ]);
  const designContent = (
    <div className="@container flex min-w-0 flex-col gap-3.5 max-md:px-3 max-md:pt-3">
      {phone && deactivated ? <DeactivationBarTool onOpen={() => setDeactivationOpen(true)} /> : null}
      {phone && !deactivated ? <PreviewBarTool onOpen={() => setPreviewOpen(true)} /> : null}
      {edit.formError}
      {editingQuestion ? null : <DesignViewSwitch value={shownView} views={views} withErrors={viewsWithErrors} onChange={setView} />}
      {shownView === "design" && !editingQuestion ? <DesignNumbers draft={draft} /> : null}
      {/* Escondida y no desmontada: al volver de «General» sigue abierta la misma pregunta. */}
      <div hidden={!showsQuestions}>
        <FormDesignColumns preview={editingQuestion} aside={editingQuestion ? <DraftPreview draft={draft} openKey={openQuestion} />
          : shownView === "design" ? <>
            <DesignCard title={t("forms:formEditor.overview.settings")} icon={SlidersHorizontal} rows={settingsRows} />
            <DesignCard title={t("forms:formEditor.overview.after")} icon={ListChecks} rows={afterRows} />
            <DesignCard title={t("forms:formEditor.overview.more")} icon={MoreHorizontal} rows={actionRows} />
          </> : null}>
          <QuestionEditor
            items={draft.items}
            filesAvailable={filesAvailable}
            maxFileMiB={saved.maxFileMiB}
            editable={editable}
            localErrors={validation.errors.byItemKey}
            serverErrors={editor.serverErrors}
            componentCount={componentCount}
            channelIssuesByItemKey={draft.appOnly ? undefined : channelIssuesByItemKey}
            appOnly={draft.appOnly || saved.whatsAppConnected === false}
            dependentListsAllowed={draft.audience !== "Customers"}
            onUseAppOnly={editable && draft.audience !== "Customers" && (saved.whatsAppConnected ?? saved.hasConnectedNumber)
              ? () => editor.change({ ...draft, appOnly: true }) : undefined}
            includeCatalogKind={catalogConfig.includeCatalogKind}
            catalogDisabledReason={catalogConfig.catalogDisabledReason}
            renderCatalogFields={catalogConfig.renderCatalogFields}
            openRequest={editor.openRequest}
            onOpenChange={setOpenQuestion}
            onChange={(items) => editor.change({ ...draft, items })}
          />
        </FormDesignColumns>
      </div>
      {shownView === "general" || shownView === "channels"
        ? <div ref={designArea}><FormMetadataSection part={shownView} {...metadata} /></div> : null}
      {shownView === "reading" ? <DocumentReadingSection
        reading={documentReading} source={saved.readingTemplate}
        questions={readingQuestions.filter(canReadQuestion).map((question) => ({
          id: readingQuestionId(question), label: question.label, type: apiTypeOfQuestion(question), required: question.required,
          ...(question.catalogId && { catalog: { id: question.catalogId, label: question.catalogName ?? question.label } }),
        }))}
        attachments={readingAttachments}
        allowCatalogLookup={me?.effectivePermissions.organization.includes("formcatalogs.read")}
        onChange={editable ? (reading) => editor.change({ ...draft, reading, ...(!reading && { autoLoad: false }) }) : undefined}
        autoLoad={{ enabled: draft.autoLoad === true, blockedReason: readingBlocked,
          onChange: editable ? (autoLoad) => editor.change({ ...draft, autoLoad }) : undefined }}
        form={hasActiveVersion && me ? { id: saved.id, scope: recordScopeKey(me), canReadExamples: canReadFormRecords(me) } : undefined} /> : null}
    </div>
  );

  const back = { ...useListReturn(formsPath), label: t("forms:form.backToList") };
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
    void navigate(formTabPath(saved.id, next), { state: folder });
  };

  return (
    <>
      <Page
        title={saved.name}
        cover={{ ...formCoverOf(deactivated), actions: publicationActions }}
        phoneBody="gray"
        footerActions
        backTo={back}
        summary={publicationStatus}
        banner={
          <>
            {editor.hasSideBySideConflict ? (
              <FormConflictBanner phone={phone} onReview={() => editor.conflict.setOpen(true)} />
            ) : null}
            {edit.banner}
          </>
        }
        actions={draftActions}
        moreActions={moreActions}
        tabs={createFormTabs(
          t,
          tab,
          handleTabChange,
          { design: designContent },
          {
            canReadForms: canReadFormsFlag,
            canReadRecords: canReadRecordsFlag,
            canManageRules: me ? canManageFormRules(me) : false,
            canManageSuggestions: me ? canManageFormSuggestions(me) : false,
            suggestionsDisabledReason: draft.appOnly ? t("forms:formEditor.fields.offerAppOnly") : undefined,
            hasPublishedVersion: hasActiveVersion,
            recordCount,
          },
        )}
      />
      {edit.leaveDialog}
      {foldersDialogTrigger !== undefined ? (
        <AssignFoldersDialog
          kind="form"
          targetId={saved.id}
          targetName={saved.name}
          canManageFolders={editable}
          returnFocusTo={foldersDialogTrigger}
          onClose={() => setFoldersDialogTrigger(undefined)}
        />
      ) : null}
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
        showOfferWhen={me?.features.includes("assistant")}
        onOpenChange={editor.conflict.setOpen}
        onUseSaved={editor.takeSaved}
        onKeepMine={editor.keepMine}
      />
      <PublishDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        form={saved}
        onJumpToQuestion={(fieldId) => openItem((item) => item.itemKind === "question" && item.question.fieldId === fieldId)}
        onJumpToAudience={() => {
          setTab("design");
          setView("general");
          requestAnimationFrame(() => document.getElementById(audienceId)?.focus());
        }}
        onJumpToTitle={(titleId) => openItem((item) => item.itemKind === "title" && item.title.titleId === titleId)}
        onAccepted={publication.onAccepted}
        onNetworkCut={publication.onNetworkCut}
        onReloadSaved={editor.resetTo}
        onSyncPublication={publication.putInCache}
      />
      {saved.activeVersion && showOfficialPreview ? (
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
      <DeactivationDetailsDialog form={saved} open={deactivationOpen} onOpenChange={setDeactivationOpen} />
      {lifecycleAction?.kind === "copy" ? (
        <CopyFormDialog form={saved} returnFocusTo={lifecycleAction.trigger} onClose={() => setLifecycleAction(null)} />
      ) : null}
      {lifecycleAction?.kind === "deactivate" ? (
        <DeactivateFormDialog form={saved} returnFocusTo={lifecycleAction.trigger} onClose={() => setLifecycleAction(null)}
          onDeactivated={() => {
            justDeactivated.current = true;
            // La baja cambia la versión de la ficha: el borrador sigue sobre la nueva y no da un conflicto falso al guardar.
            fetchForm(saved.id).then((fresh) => { if (edit.canAct()) editor.rebase(fresh); }, () => undefined);
          }} />
      ) : null}
      {lifecycleAction?.kind === "remove" ? (
        <RemoveFormDialog
          form={{ id: saved.id, name: saved.name, prefix: saved.prefix, activeVersionNumber: saved.activeVersion?.number ?? null }}
          version={saved.version}
          explainBlock
          returnFocusTo={lifecycleAction.trigger}
          onClose={() => setLifecycleAction(null)}
          onRemoved={() => {
            // Borrado, no hay nada que guardar: vuelve a la lista sin preguntar por lo que quedó escrito.
            edit.allowNextNavigation();
            void navigate(formsPath, { replace: true });
          }}
        />
      ) : null}
    </>
  );
}

/** Lo elegido en «Más acciones», o en el ⋮ de un dado de baja (FRM-Editor-Baja), que se abre sobre el formulario. */
interface EditorLifecycleAction {
  readonly kind: "copy" | "deactivate" | "remove";
  /** La fila o el ⋮ de la banda, que recupera el foco cuando se cierra el diálogo. */
  readonly trigger: HTMLButtonElement | null;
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
