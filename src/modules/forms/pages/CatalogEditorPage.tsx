import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { Ban, BookOpen, Eye, Folders, MessageCircle, RotateCcw, Trash2, Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useParams } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { actionErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import {
  AssistantProposalChangesSection, AssistantProposalMark, useAssistantProposal, useAssistantProposalConfirmation,
} from "@/shared/assistant-actions";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useListReturn } from "@/shared/hooks/useListReturn";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { AppIconButton } from "@/shared/ui/app/AppBar";
import { AppBarTools } from "@/shared/ui/app/AppBarTools";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { FormField } from "@/shared/ui/FormField";
import { EyeIcon } from "@/shared/ui/icons";
import { Input } from "@/shared/ui/input";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page, SublineSeparator, type PageTab } from "@/shared/ui/Page";
import { loadingBlock } from "@/shared/ui/PageLoading";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { toastSuccess } from "@/shared/ui/sonner";
import { Spinner } from "@/shared/ui/Spinner";
import { Textarea } from "@/shared/ui/textarea";
import { homeOf } from "@/tenancy/access";
import { catalogQueryKey, catalogsQueryRoot, createCatalog } from "../api/catalogs";
import type { CreateFormCatalogRequest, FormCatalogPresentationIssues, FormCatalogResponse, FormCatalogRow } from "../api/types";
import { catalogImportAt, withoutCatalogImportReference } from "../assistant/catalogImportLocation";
import { CatalogBandStatus } from "../components/catalog/CatalogCells";
import { CatalogConflictDialog } from "../components/catalog/CatalogConflictDialog";
import { CatalogDeactivationConfirm } from "../components/catalog/CatalogDeactivationDialog";
import { CatalogDeletionDialog, type CatalogDeletionTarget } from "../components/catalog/CatalogDeletionDialog";
import { AssignFoldersDialog } from "../components/folders/AssignFoldersDialog";
import { CatalogFieldsSection } from "../components/catalog/CatalogFieldsSection";
import { CatalogOriginFields, type CatalogOrigin } from "../components/catalog/CatalogOriginFields";
import { CatalogPreviewPhone, PreviewOptionsCard, type PreviewOption } from "../components/catalog/CatalogPreviewPhone";
import { CatalogUsedBySection } from "../components/catalog/CatalogUsedBySection";
import { FiltersEditor } from "../components/catalog/FiltersEditor";
import { FiltersPreview } from "../components/catalog/FiltersPreview";
import { ImportDialog } from "../components/catalog/ImportDialog";
import { OptionsSection } from "../components/catalog/OptionsSection";
import { PresentationEditor } from "../components/catalog/PresentationEditor";
import { approveProposedCatalog, discardProposedCatalog } from "../documents/api";
import { catalogFieldErrors, isCatalogConflict } from "../errors";
import { catalogQueryOptions } from "../hooks/useCatalogData";
import { rowHasErrors, useCatalogEditor, type CatalogEditor, type CatalogSaveExtra } from "../hooks/useCatalogEditor";
import { useCatalogFieldSources } from "../hooks/useCatalogFieldSources";
import { useCatalogFilters, type CatalogFilters } from "../hooks/useCatalogFilters";
import { useCatalogProposal, useCatalogProposalTargets, type CatalogProposalTargets } from "../hooks/useCatalogProposal";
import { useCatalogTabs, type CatalogRejection, type CatalogTab } from "../hooks/useCatalogTabs";
import { useOptionsActions } from "../hooks/useOptionsActions";
import { catalogLimits } from "../lib/catalogLimits";
import { draftPlaceText, presentedOption, type PresentationSource } from "../lib/catalogPresentation";
import { catalogsPath } from "../registration";

/**
 * El editor de un catálogo, nuevo (`/nuevo`, en una sola vista, donde «Crear catálogo» manda el `POST`) o guardado (`/:id`,
 * V4A-Manual): la banda, una pestaña por grupo de datos y «Descartar» y «Guardar cambios» en el pie. Las pestañas comparten un
 * solo borrador: todo se guarda junto en un `PUT`, con su versión (C3), desde cualquiera; si otra persona guardó, la revisión
 * lado a lado (138). Con `?proposal=<id>`, lo que propone el asistente para las opciones, cargado y sin guardar.
 */
export function CatalogEditorPage() {
  const { id } = useParams();
  return id ? <SavedCatalogEditor key={id} id={id} /> : <NewCatalogEditor />;
}

/** El ‹ vuelve a la lista con sus filtros y a la fila de la que se salió. */
function useCatalogsBack() {
  const { t } = useTranslation("forms");
  return { ...useListReturn(catalogsPath), label: t("catalog.backToList") };
}

/**
 * Un rechazo que se ve debajo de lo que lo causó (un dato, una opción, un campo o «En WhatsApp»); el tope de campos, en la franja.
 * También va en la franja si una opción rechazada no está en la tabla (un borrado de una que ya no está), para no perderlo.
 */
const shownInPlace = (error: unknown, editor: CatalogEditor) =>
  editor.fieldInUse !== null
  || (!editor.hiddenRowErrors && catalogFieldErrors(error).some((item) => item.field === "field" ? editor.fieldIssue !== null : item.field !== "fields"));

const noIssues: FormCatalogPresentationIssues = { count: 0, examples: [] };
const discardWithoutFields = () => true as const;

/**
 * Lo que ve quien lo recibe, armado con «En WhatsApp» (E13): el título y la descripción de cada opción activa del borrador, como
 * los arma el servidor, con lo que no entra marcado; y lo que dice cada lugar en la primera, para «Por ejemplo».
 */
function useCatalogPresentationView(editor: CatalogEditor) {
  const format = useFormat();
  const sourceItem = useCatalogFieldSources(editor.saved?.fields ?? [], editor.rows);
  const source: PresentationSource = { valueType: editor.valueType, fields: editor.presentationFields, sourceItem };
  const shown = editor.rows.filter((row) => row.draft.isActive && !row.pendingDelete);
  const options: PreviewOption[] = shown.filter((row) => row.draft.text.trim())
    .map((row) => presentedOption(row.key, editor.presentation, draftPlaceText(row.draft, source, format)));
  const first = shown[0];
  return { options, example: first ? draftPlaceText(first.draft, source, format) : null };
}

/** «En WhatsApp» de uno a mano (FRM-Catalogo-13): en solo lectura, apagado. */
function CatalogPresentation({ editor, editable, issues, example, headingIcon }: {
  headingIcon?: ReactNode; editor: CatalogEditor; editable: boolean; issues: FormCatalogPresentationIssues; example: ReturnType<typeof useCatalogPresentationView>["example"];
}) {
  return <PresentationEditor value={editor.presentation} onChange={editor.setPresentation} valueType={editor.valueType} fields={editor.presentationFields}
    example={example} issues={issues} editable={editable} error={editor.presentationError} headingIcon={headingIcon} />;
}

/** Al costado en la compu, suelto, sin caja (FRM-Catalogo); en el teléfono, un diálogo desde el ojo de la barra (M-FRM-Catalogo). */
function PreviewAside({ options }: { options: readonly PreviewOption[] }) {
  const { t } = useTranslation("forms");
  return <section aria-label={t("forms:catalog.preview.title")} className="flex flex-col gap-2.5">
    <h2 className="text-[0.9375rem] font-semibold">{t("forms:catalog.preview.title")}</h2>
    <CatalogPreviewPhone options={options} />
  </section>;
}

/** En el teléfono, «Así lo ve quien lo recibe» se abre desde el ojo de la barra: la lista de opciones en una tarjeta, sin el
 * marco del teléfono (M-FRM-Catalogo); con filtros, con la persona o el cliente de ejemplo arriba (M-FRM-Catalogo-Filtros y
 * M-FRM-Catalogo-Contactos). */
function PhonePreviewDialog({ options, filters, open, onOpenChange }: { options: readonly PreviewOption[]; filters: CatalogFilters; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation("forms");
  // Se abre desde la barra, no desde un DialogTrigger: al cerrar, el foco vuelve a ese botón (formularios).
  const restoreFocus = useRestoreFocusOnClose(open);
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
      <DialogHeader><DialogTitle>{t("forms:catalog.preview.title")}</DialogTitle></DialogHeader>
      <DialogBody>{filters.filtered ? <FiltersPreview filters={filters} bare /> : <PreviewOptionsCard options={options} />}</DialogBody>
    </DialogContent>
  </Dialog>;
}

/** En el teléfono, «Así lo ve quien lo recibe» es el ojo de la barra, junto al ⋮ (M-FRM-Catalogo): el título entra entero. */
function PreviewBarButton({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation("forms");
  return <AppBarTools><AppIconButton label={t("forms:catalog.preview.title")} onClick={onOpen}><EyeIcon /></AppIconButton></AppBarTools>;
}

/** El nombre que ya trajo el listado, si se llegó desde ahí: la banda lo muestra mientras carga la ficha. */
function listedName(queryClient: QueryClient, id: string): string | undefined {
  for (const [, page] of queryClient.getQueriesData<{ items?: readonly FormCatalogRow[] }>({ queryKey: [...catalogsQueryRoot, "list"] })) {
    const row = page?.items?.find((item) => item.id === id);
    if (row) return row.name;
  }
  return undefined;
}

/** Mientras carga la ficha (FRM-Catalogo, «Cargando»): la banda con ‹ y el título, y abajo una zona con el aro. */
function CatalogLoading({ id }: { id: string }) {
  const back = useCatalogsBack();
  const { t } = useTranslation("forms");
  const queryClient = useQueryClient();
  return <Page title={listedName(queryClient, id) ?? t("forms:catalog.screen")} backTo={back} phoneBody="gray"
    cover={{ leading: <BookOpen className="size-5" /> }} summary={<span className={cn(loadingBlock, "h-2.5 w-32 bg-current/25")} />}>
    <div data-slot="catalog-loading" className="flex min-h-40 items-center justify-center"><Spinner /></div>
  </Page>;
}

/** Un grupo de datos con «Así lo ve quien lo recibe» al costado; en el teléfono, debajo (V4A-Manual y su M-). */
function WithPreview({ shown, options, filters, children }: { shown: boolean; options: readonly PreviewOption[]; filters: CatalogFilters; children: ReactNode }) {
  const { t } = useTranslation("forms");
  const { phone } = useAppChrome();
  return <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_20rem]">
    <div className="flex min-w-0 flex-col gap-3.5">{children}</div>
    {!shown ? null : !phone ? filters.filtered ? <FiltersPreview filters={filters} /> : <PreviewAside options={options} />
      : <Section title={t("forms:catalog.preview.title")} headingIcon={<Eye className="size-4" />}>
        <SectionFields>{filters.filtered ? <FiltersPreview filters={filters} bare /> : <PreviewOptionsCard options={options} />}</SectionFields>
      </Section>}
  </div>;
}

/** «El catálogo» arriba y, debajo, «En WhatsApp» (a mano) o los filtros; la vista previa, al costado de los dos (FRM-Catalogo-13). */
function CatalogColumns({ phone, options, filters, editable, below, children }: {
  phone: boolean; options: readonly PreviewOption[]; filters: CatalogFilters; editable: boolean; below?: ReactNode; children: ReactNode;
}) {
  return <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_20rem]">
    {filters.filtered ? <div className="flex min-w-0 flex-col gap-3.5">{children}<FiltersEditor filters={filters} editable={editable} headingIcon={<Users className="size-4" />} /></div>
      : below ? <div className="flex min-w-0 flex-col gap-3.5">{children}{below}</div> : children}
    {phone ? null : filters.filtered ? <FiltersPreview filters={filters} /> : <PreviewAside options={options} />}
  </div>;
}

/**
 * Uno guardado: primero su ficha, y el editor se arma con ella ya leída, así guarda con la versión de esa lectura aunque la
 * ficha se relea en el fondo (concurrencia, como el formulario de `useEditForm`). Solo sin nada que mostrar, su 404 o su error:
 * si falla una relectura, la ficha sigue a la vista (errores).
 */
function SavedCatalogEditor({ id }: { id: string }) {
  const back = useCatalogsBack();
  const { t } = useTranslation("forms");
  const catalog = useQuery(catalogQueryOptions(id));
  // La propuesta del asistente va antes del editor: las opciones guardadas que toca llegan al borrador por su consulta.
  const targets = useCatalogProposalTargets(id);
  if (catalog.isPending) return <CatalogLoading id={id} />;
  if (!catalog.data) {
    return isNotFoundError(catalog.error)
      ? <NotFoundPage homePath={homeOf("business")} back={back} />
      : <LoadErrorPage onRetry={() => { void catalog.refetch(); }} screen={t("forms:catalog.screen")} back={back} />;
  }
  return <LoadedCatalogEditor id={id} targets={targets} />;
}

function LoadedCatalogEditor({ id, targets }: { id: string; targets: CatalogProposalTargets }) {
  const back = useCatalogsBack();
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const me = useCurrentUser();
  const navigate = useNavigate();
  const location = useLocation();
  const client = useQueryClient();
  const canReadForms = me.data?.effectivePermissions.organization.includes("forms.read") ?? false;
  const editor = useCatalogEditor(id, { extraRows: targets.rows });
  // Las migas terminan en el nombre del catálogo, como en Rol y Usuario.
  useBreadcrumbLeaf(editor.saved?.name);
  const [deletion, setDeletion] = useState<CatalogDeletionTarget | null>(null);
  const [foldersDialogTrigger, setFoldersDialogTrigger] = useState<HTMLElement | null | undefined>(undefined);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [discardVersion, setDiscardVersion] = useState<number | null>(null);
  // Con el ⋮ que lo abrió, si fue desde ahí: al cerrar, el foco vuelve a ese botón.
  const [importing, setImporting] = useState<{ trigger: HTMLElement | null } | null>(null);
  const [sampleRejections, setSampleRejections] = useState(0);
  const { saved } = editor;
  const filters = useCatalogFilters({ source: saved?.source ?? "Manual", saved, canManage: saved?.canManage ?? false, error: editor.saveError,
    sampleRequiredMessage: t("forms:catalog.errors.sampleRequired") });
  const editableNow = Boolean(saved?.canManage && (saved.isActive || saved.isProposal));
  const optionsActions = useOptionsActions(editor, { editable: editableNow, isNew: false, onImport: (trigger) => setImporting({ trigger }) });
  const proposal = useCatalogProposal(editor, targets);
  const presentationView = useCatalogPresentationView(editor);
  const isDirty = editableNow && (editor.isDirty || filters.isDirty);
  // SavedCatalogEditor ya pidió la propuesta mientras cargaba la ficha.
  const proposedDiscard = useAssistantProposal("formcatalogs.discard@1", discardWithoutFields, undefined, undefined, { readOnMount: false });
  const discardConfirmation = useAssistantProposalConfirmation(proposedDiscard.status === "ready" ? proposedDiscard : undefined);
  const reviewedDiscard = discardConfirmation.open && saved?.canManage && saved.isProposal
    && discardConfirmation.open.proposal.target?.id === id && discardConfirmation.open.proposal.target.version === saved.version
    ? discardConfirmation.open : undefined;
  const decision = useMutation({
    mutationFn: async ({ kind, version }: {
      kind: "approve" | "discard"; version: number; reviewed?: typeof reviewedDiscard;
    }) => {
      if (kind === "approve") return await approveProposedCatalog(id, { version });
      await discardProposedCatalog(id, version);
      return undefined;
    },
    meta: { handlesError: true },
    onSuccess: (result, { version, reviewed }) => {
      if (!edit.canAct()) return;
      if (result) {
        client.setQueryData<FormCatalogResponse>(catalogQueryKey(id), (current) => {
          if (!current || current.version !== version) return current;
          const { isProposal: _isProposal, ...catalog } = current;
          return { ...catalog, isActive: true, usable: !catalog.unusableReason, version: result.version };
        });
        editor.discard(result.version);
        toastSuccess(t("forms:catalog.proposed.approved", { name: saved?.name }));
      } else {
        edit.allowNextNavigation();
        if (reviewed) void reviewed.markApplied();
        void navigate(catalogsPath, { replace: true });
        toastSuccess(t("forms:catalog.proposed.discarded"));
      }
      void client.invalidateQueries({ queryKey: catalogsQueryRoot });
    },
    onSettled: (_result, error, { reviewed }) => {
      setDiscardVersion(null);
      if (error && reviewed) discardConfirmation.close(reviewed.proposalId);
    },
  });
  // El 409 se lee en la revisión lado a lado; si lo guardado ahora no se pudo leer, en el cartel de siempre.
  const conflictInDialog = isCatalogConflict(editor.saveError) && !editor.conflictUnreadable;
  const seeNew = async () => {
    const fresh = await editor.seeNew();
    filters.reset(fresh);
    decision.reset();
  };
  // «Descartar» vuelve a lo guardado; también descarta la propuesta.
  const discard = () => { editor.discard(); filters.reset(); proposal.drop?.(); };
  const edit = useEditPage({
    isDirty,
    error: decision.error ?? (conflictInDialog ? undefined : editor.saveError),
    onSeeNew: () => { void seeNew(); },
    onContinueEditing: () => { decision.reset(); editor.continueEditing(); },
    // Un error de un campo va debajo de lo que lo causó; el resto, en la franja.
    errorMessage: (error) => error !== decision.error && shownInPlace(error, editor) ? null : actionErrorMessage(error, t),
  });

  const manual = saved?.source === "Manual";
  const authoringImport = editableNow && manual ? catalogImportAt(location.state, id, location.search) : undefined;
  // Las pestañas que tienen algo para esta persona: uno con filtros no lleva campos ni opciones propias, y «Lo usan» pide `forms.read`.
  const visibleTabs: CatalogTab[] = ["summary",
    ...(manual && (editableNow || editor.fields.fields.length > 0) ? ["fields"] as const : []),
    ...(manual ? ["options"] as const : ["recipient"] as const),
    ...(canReadForms ? ["usedBy"] as const : []),
    ...(manual ? ["whatsapp"] as const : [])];
  // Dónde está lo que frenó el último guardado. Un campo en uso y una opción con error abren su propio diálogo, que toma el foco.
  const rejectedAt = (): Omit<CatalogRejection, "round"> => {
    if (isCatalogConflict(editor.saveError)) return { tab: null, focus: false };
    if (editor.nameError) return { tab: "summary", focus: true };
    if (editor.fieldInUse) return { tab: "fields", focus: false };
    if (editor.fieldIssue) return { tab: "fields", focus: true };
    if (editor.rows.some(rowHasErrors)) return { tab: "options", focus: false };
    if (editor.sortError) return { tab: "options", focus: true };
    if (filters.sampleError || Object.keys(filters.conditionErrors).length) return { tab: "recipient", focus: true };
    return editor.presentationError ? { tab: "whatsapp", focus: true } : { tab: null, focus: false };
  };
  const tabs = useCatalogTabs({ visible: visibleTabs, preferOptions: targets.forThisCatalog || !!authoringImport,
    rejection: { round: editor.rejections + sampleRejections, ...rejectedAt() } });

  // La ficha ya está leída: sin ella, `SavedCatalogEditor` muestra la carga o su error.
  if (!saved) return null;

  const pendingProposal = saved.isProposal === true;
  const editable = editableNow && !decision.isPending;
  const source = saved.proposal;
  const importOpen = importing !== null || !!authoringImport;
  const closeImport = () => {
    setImporting(null);
    if (authoringImport) void navigate({ pathname: location.pathname, search: withoutCatalogImportReference(location.search), hash: location.hash },
      { replace: true, state: null });
  };
  // Los filtros viajan solo si cambiaron: cambiar el nombre no vuelve a validarlos. `false`: falta la persona de ejemplo.
  const filtersExtra = (): CatalogSaveExtra | undefined | false => {
    const withFilters = filters.isDirty ? filters.request() : null;
    if (!withFilters) return undefined;
    if (!filters.checkSample()) { setSampleRejections((round) => round + 1); return false; }
    return { request: withFilters, view: filters.savedView() };
  };
  // Con la propuesta, la tarjeta pasa a aplicada con la versión que respondió el guardado.
  const savedWith = (message: string) => {
    const markApplied = proposal.markApplied;
    return (version: number) => {
      toastSuccess(message);
      if (markApplied) void markApplied(version);
    };
  };
  const save = () => {
    const extra = filtersExtra();
    if (extra === false) return;
    // Guardar conserva el lugar (F7 del traspaso 15, 160): ni la página ni la búsqueda ni el desplazamiento cambian. Lo que
    // sigue al guardado va en su `onSuccess`, así «Reintentar» del aviso termina igual (errores).
    editor.save(extra, savedWith(t("forms:catalog.saved")));
  };
  // «Dar de baja» y «Reactivar» mandan el mismo guardado, con lo pendiente (C3); `false` si no salió.
  const setActive = (isActive: boolean, onSettled?: () => void) => {
    const extra = filtersExtra();
    return extra !== false && editor.setCatalogActive(isActive, extra,
      savedWith(t(isActive ? "forms:catalog.reactivated" : "forms:catalog.deactivated")), onSettled);
  };
  // El ⋮ de la banda: «Dar de baja» o «Reactivar», una opción común (el rojo va en su confirmación, FRM-Catalogo). En el
  // teléfono, en «Opciones», suma antes lo de esa pestaña: «Importar», «Exportar», la plantilla, «Ordenar por…» y los códigos.
  const savingAny = editor.saving || editor.activating || decision.isPending;
  const statusDisabledReason = editor.saving ? t("forms:catalog.reasons.waitSaving") : undefined;
  const statusItem = saved.isActive
    ? { label: t(phone ? "forms:catalog.actions.deactivateCatalog" : "forms:catalog.actions.deactivate"), icon: Ban, disabledReason: statusDisabledReason, onSelect: () => setConfirmDeactivate(true) }
    : { label: t("forms:catalog.actions.reactivateCatalog"), icon: RotateCcw, disabledReason: statusDisabledReason, onSelect: () => { setActive(true); } };
  const canRemove = saved.canManage && !pendingProposal && me.data?.effectivePermissions.organization.includes("formcatalogs.manage");
  const canManageFolders = me.data?.effectivePermissions.organization.includes("forms.manage") ?? false;
  if (deletion && (!canRemove || isDirty || savingAny)) setDeletion(null);
  const foldersItem = {
    label: t("forms:folders.assignFolders"),
    icon: Folders,
    onSelect: (trigger: HTMLButtonElement | null) => setFoldersDialogTrigger(trigger),
  };
  const removeItem = {
    label: t("forms:catalog.deletion.action"), icon: Trash2, destructive: true,
    disabledReason: savingAny ? t("forms:catalog.reasons.waitSaving") : isDirty ? t("forms:catalog.deletion.unsaved") : undefined,
    onSelect: (trigger: HTMLButtonElement | null) => {
      if (canRemove && !savingAny && !isDirty && edit.canAct()) setDeletion({ id, name: saved.name, version: saved.version, trigger });
    },
  };
  // En el teléfono los cuatro botones de una propuesta no entran: «Descartar propuesta» va en el ⋮, y abajo queda aprobar o, con
  // cambios, guardarlos o descartarlos.
  const discardProposalItem = { label: t("forms:catalog.proposed.discard"), icon: Trash2, destructive: true,
    disabledReason: savingAny ? t("forms:catalog.reasons.waitSaving") : undefined, onSelect: () => setDiscardVersion(saved.version) };
  const showEditActions = !phone || !pendingProposal || isDirty;
  const bandItems = [...(phone && tabs.tab === "options" ? optionsActions.bandItems : []),
    ...(saved.canManage && !pendingProposal ? [foldersItem, statusItem] : []), ...(canRemove ? [removeItem] : []), ...(phone && pendingProposal && editableNow ? [discardProposalItem] : [])];
  const activeCount = saved.itemCounts.active
    + editor.rows.filter((row) => row.isNew && row.draft.isActive).length
    - editor.rows.filter((row) => !row.isNew && row.pendingDelete && row.draft.isActive).length;

  const usedByCount = saved.usedByCount ?? 0;
  const origin = format.formatEnum("FormCatalogSource", saved.source);
  // Sobre la banda de color no se leen el rojo de «No se puede usar» ni la marca del asistente: van en blanco, y el tono lo da
  // el punto.
  const onCover = (content: ReactNode) => phone ? content : <span className="[&_*]:text-[var(--superficie)]">{content}</span>;
  const state = onCover(<CatalogBandStatus catalog={saved} phone={phone} />);
  const proposed = pendingProposal && source;
  const hasNotices = !!edit.formError || proposed || !!proposal.unavailable || proposal.changedSince;
  // Arriba de las pestañas: valen para todas. FRM-Catalogo-Opciones-Propuesta: si falta alguna opción o falla su lectura, se
  // avisa; si cambió desde la propuesta, lo dice; «Lo que cambia» ya va sobre lo de ahora.
  const notices = hasNotices ? <div className="flex flex-col gap-3.5">
    {edit.formError}
    {proposed ? <Banner tone="info">
      {t(source.requestedBy ? "forms:catalog.proposed.attribution" : "forms:catalog.proposed.attributionUnknown", {
        name: source.requestedBy, channel: t(`forms:catalog.proposed.channels.${source.channel}`),
        at: format.formatDateTime(source.requestedAtUtc),
      })}
    </Banner> : null}
    {proposal.unavailable === "missing" ? <Banner tone="warning">{t("forms:catalog.proposal.unavailable")}</Banner> : null}
    {proposal.unavailable === "failed" ? <Banner tone="danger"
      action={<Button type="button" size="sm" variant="outline" pending={proposal.retrying} onClick={proposal.retry}>{t("common:actions.retry")}</Button>}>
      {t("forms:catalog.proposal.loadError")}
    </Banner> : null}
    {proposal.changedSince ? <Banner tone="warning">{t("forms:catalog.proposal.changedSince", { name: saved.name })}</Banner> : null}
  </div> : null;
  const changes = proposal.changeRows.length ? <AssistantProposalChangesSection rows={proposal.changeRows} /> : null;

  const viewOptions = manual && tabs.tab !== "options" ? { label: t("forms:catalog.actions.viewOptions"), onClick: () => tabs.open("options") } : undefined;
  // La vista previa se arma solo en la pestaña abierta: no guarda nada, y con filtros lee del servidor.
  const withPreview = (tab: CatalogTab, content: ReactNode) =>
    <WithPreview shown={tabs.tab === tab} options={presentationView.options} filters={filters}>{content}</WithPreview>;
  const summary = <Section title={t("forms:catalog.section")} headingIcon={<BookOpen className="size-4" />}>
    {/* De dónde salen ya lo dice la banda. */}
    {manual ? <DetailGrid flush phone={phone} className="border-b border-[var(--borde)]" items={[
      { key: "valueType", label: t("forms:catalogs.columns.valueType"), value: format.formatEnum("FormCatalogValueType", saved.valueType) },
      { key: "options", label: t("forms:catalogs.columns.options"), value: format.formatInteger(saved.itemCounts.total) },
      { key: "fields", label: t("forms:catalog.fieldsDialog.list"), value: format.formatInteger(editor.fields.fields.length) },
    ]} /> : null}
    <SectionFields className="grid gap-3.5">
      {editable ? <>
        <FormField label={t("forms:catalog.fields.name")} required error={editor.nameError}>
          <Input value={editor.name} maxLength={catalogLimits.name} onChange={(event) => editor.setName(event.target.value)} autoComplete="off" />
        </FormField>
        <FormField label={t("forms:catalog.fields.description")}>
          <Textarea value={editor.description} maxLength={catalogLimits.description} onChange={(event) => editor.setDescription(event.target.value)} />
        </FormField>
      </> : <>
        <ReadOnlyField label={t("forms:catalog.fields.name")}>{saved.name}</ReadOnlyField>
        <ReadOnlyField long label={t("forms:catalog.fields.description")} muted={!saved.description}>{saved.description || <EmptyValue />}</ReadOnlyField>
      </>}
    </SectionFields>
  </Section>;
  const groups: Record<CatalogTab, { label: string; content: ReactNode }> = {
    summary: { label: t("forms:catalog.tabs.summary"), content: withPreview("summary", summary) },
    fields: { label: t("forms:catalog.fieldsDialog.list"), content: <CatalogFieldsSection editor={editor} editable={editable} /> },
    options: { label: t("forms:catalog.options"),
      content: <OptionsSection editor={editor} editable={editable} isNew={false} actions={optionsActions} rowReview={proposal.rowReview} /> },
    recipient: { label: t("forms:catalog.tabs.recipient"),
      content: withPreview("recipient", <FiltersEditor filters={filters} editable={editable} headingIcon={<Users className="size-4" />} />) },
    usedBy: { label: t("forms:catalog.usedBy.section"), content: <CatalogUsedBySection catalogId={id} /> },
    whatsapp: { label: t("forms:catalog.tabs.whatsapp"), content: withPreview("whatsapp",
      <CatalogPresentation editor={editor} editable={editable} issues={saved.presentationIssues ?? noIssues} example={presentationView.example}
        headingIcon={<MessageCircle className="size-4" />} />) },
  };
  const tabItems = visibleTabs.map((key): PageTab => ({ value: key, label: groups[key].label,
    // Lo que se edita sigue montado al cambiar de pestaña; «Lo usan» solo lee, y pide su página al abrirse.
    keepMounted: key !== "usedBy",
    content: <div ref={tabs.panelRef(key)} tabIndex={-1} className="flex flex-col gap-3.5 outline-none max-md:mx-3 max-md:my-3">
      {/* En el teléfono el cartel iría arriba de la banda: los avisos encabezan la pestaña abierta. */}
      {phone && tabs.tab === key ? <>{notices}{changes}</> : null}{groups[key].content}</div> }));

  return <>
    <Page banner={<>{edit.banner}{phone ? null : <>{notices}{changes}</>}</>} footerActions phoneBody="gray"
      cover={{ leading: <BookOpen className="size-5" />, phoneAction: viewOptions ? <Button type="button" variant="outline" className="min-h-11" onClick={viewOptions.onClick}>{viewOptions.label}</Button> : undefined }}
      title={saved.name}
      titleAside={pendingProposal || proposal.proposing ? onCover(<AssistantProposalMark />) : undefined}
      backTo={back}
      // En la compu, un solo renglón que puede bajar; en el teléfono, el estado va en la barra y el origen, en la banda.
      status={<>
        {usedByCount > 0 ? <><span>{t("forms:catalog.usedBy.band", countOf(format, usedByCount))}</span><SublineSeparator /></> : null}
        {state}
        {phone ? null : <><SublineSeparator /><span>{origin}</span></>}
      </>}
      summary={phone ? origin : undefined}
      barAction={phone ? undefined : viewOptions}
      actions={editableNow ? <>
        {pendingProposal && !phone && <Button type="button" variant="outline" disabled={savingAny}
          onClick={() => setDiscardVersion(saved.version)}>{t("forms:catalog.proposed.discard")}</Button>}
        {showEditActions && <><Button type="button" variant="outline" disabled={savingAny || pendingProposal && !isDirty} onClick={discard}>
          {t("forms:catalog.discard")}
        </Button>
        <Button type="button" variant={pendingProposal && !phone ? "outline" : "default"} disabled={!isDirty || editor.activating || decision.isPending}
          pending={editor.saving} pendingLabel={t("common:states.saving")} onClick={save}>{t("forms:catalog.save")}</Button></>}
        {pendingProposal && !(phone && isDirty) && <Button type="button" pending={decision.isPending && decision.variables?.kind === "approve"}
          disabled={savingAny || importOpen} disabledReason={isDirty ? t("forms:catalog.proposed.saveFirst") : undefined}
          onClick={() => {
            if (!savingAny && !isDirty && !importOpen && edit.canAct()) decision.mutate({ kind: "approve", version: saved.version });
          }}>{t("forms:catalog.proposed.approve")}</Button>}
      </> : undefined}
      moreActions={bandItems.length ? { label: t("forms:catalog.actions.catalogMore", { name: saved.name }), pending: editor.activating, items: bandItems } : undefined}
      tabs={{ label: t("forms:catalog.tabs.label"), value: tabs.tab, onValueChange: (next) => tabs.open(next as CatalogTab), items: tabItems }} />
    {edit.leaveDialog}
    {importOpen ? <ImportDialog catalog={saved} authoring={authoringImport} returnFocusTo={importing?.trigger} onClose={closeImport}
      onCatalogChanged={() => { void editor.seeNew(); }} /> : null}
    <CatalogConflictDialog conflict={editor.conflict} name={editor.name} rows={editor.rows} total={editor.total} active={activeCount}
      valueType={editor.valueType} savedRow={editor.savedRow} fields={editor.fields.fields} savedFields={saved.fields}
      presentation={manual ? editor.presentation : undefined} onContinue={editor.continueEditing} onSeeNew={() => { void seeNew(); }} />
    <ConfirmDialog open={discardVersion !== null || !!reviewedDiscard} onOpenChange={(open) => {
      if (open) return;
      setDiscardVersion(null);
      if (reviewedDiscard) discardConfirmation.close(reviewedDiscard.proposalId);
    }}
      titleAside={reviewedDiscard ? <AssistantProposalMark /> : undefined}
      title={t("forms:catalog.proposed.discardTitle", { name: saved.name })}
      description={t("forms:catalog.proposed.discardDescription")} confirmLabel={t("forms:catalog.proposed.discard")}
      destructive pending={decision.isPending && decision.variables?.kind === "discard"}
      onConfirm={() => {
        const version = reviewedDiscard ? saved.version : discardVersion;
        if (version !== null && saved.canManage && pendingProposal && !savingAny && edit.canAct()) {
          decision.mutate({ kind: "discard", version, reviewed: reviewedDiscard });
        }
      }} />
    {deletion && deletion.id === id && canRemove && <CatalogDeletionDialog target={deletion}
      onClose={() => setDeletion(null)}
      onDeleted={() => {
        if (!edit.canAct()) return;
        edit.allowNextNavigation();
        void navigate(catalogsPath, { replace: true });
      }} />}
    <CatalogDeactivationConfirm open={confirmDeactivate} onOpenChange={setConfirmDeactivate} name={saved.name} used={(saved.usedByCount ?? 0) > 0}
      pending={editor.activating}
      onConfirm={() => { if (editor.saving) return; if (!setActive(false, () => setConfirmDeactivate(false))) setConfirmDeactivate(false); }} />
    {foldersDialogTrigger !== undefined ? (
      <AssignFoldersDialog
        kind="catalog"
        targetId={id}
        targetName={saved.name}
        canManageFolders={canManageFolders}
        returnFocusTo={foldersDialogTrigger}
        onClose={() => setFoldersDialogTrigger(undefined)}
      />
    ) : null}
  </>;
}

function NewCatalogEditor() {
  const back = useCatalogsBack();
  const { t } = useTranslation(["forms", "common"]);
  useBreadcrumbLeaf(t("forms:catalogs.new"));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { phone } = useAppChrome();
  const format = useFormat();
  const [origin, setOrigin] = useState<CatalogOrigin>({ source: "Manual", valueType: "Text" });
  const [pendingOrigin, setPendingOrigin] = useState<CatalogOrigin | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const editor = useCatalogEditor(undefined, { newValueType: origin.valueType });
  const optionsActions = useOptionsActions(editor, { editable: true, isNew: true });
  const filters = useCatalogFilters({ source: origin.source, canManage: true, error: editor.saveError, sampleRequiredMessage: t("forms:catalog.errors.sampleRequired") });
  const presentationView = useCatalogPresentationView(editor);
  // Ninguna elección se descarta en silencio (162): otro origen o tipo pregunta antes, con lo que se va.
  const lostBy = (next: CatalogOrigin) => ({
    options: origin.source === "Manual" && (next.source !== "Manual" || next.valueType !== origin.valueType) ? editor.rows.length : 0,
    conditions: origin.source !== "Manual" && next.source !== origin.source ? filters.draft.conditions.length : 0,
  });
  const applyOrigin = (next: CatalogOrigin) => {
    if (lostBy(next).options) editor.clearItems();
    setOrigin(next);
    setPendingOrigin(null);
  };
  const changeOrigin = (next: CatalogOrigin) => {
    const lost = lostBy(next);
    if (lost.options || lost.conditions) setPendingOrigin(next);
    else applyOrigin(next);
  };
  const pendingLost = pendingOrigin ? lostBy(pendingOrigin) : null;
  // Una clave por formulario (idempotencia): la red y un 5xx la conservan, así un reintento no crea otro catálogo; un 4xx o
  // un pedido corregido salen con otra (datos-y-api).
  const create = useIdempotentMutation((request: CreateFormCatalogRequest, key: string) => createCatalog(request, key),
    { sameOperation: (previous, next) => JSON.stringify(previous) === JSON.stringify(next) });
  const edit = useEditPage({
    isDirty: editor.name.trim() !== "" || editor.description.trim() !== "" || editor.rows.length > 0 || filters.draft.conditions.length > 0
      || editor.fieldsDirty || editor.presentationDirty,
    error: editor.saveError,
    onSeeNew: () => undefined,
    onContinueEditing: () => undefined,
    errorMessage: (error) => shownInPlace(error, editor) ? null : actionErrorMessage(error, t),
  });
  const manual = origin.source === "Manual";

  function submit() {
    const named = Boolean(editor.name.trim());
    if (!named) editor.setNameError(t("forms:catalog.errors.nameRequired"));
    // Sin persona de ejemplo no se crea uno de miembros con condiciones (§10).
    const sampled = manual || filters.checkSample();
    if (!named || !sampled) return;
    const items = manual ? editor.createItems() : [];
    if (!items) return;
    // Uno a mano lleva también sus campos y «En WhatsApp», si se eligieron (E13).
    create.mutate({ name: editor.name, description: editor.description.trim() || null, source: origin.source, valueType: origin.valueType, items,
      ...(manual ? editor.fieldsRequest() : filters.request()) }, {
      onSuccess: (result) => {
        toastSuccess(t("forms:catalog.saved"));
        void queryClient.invalidateQueries({ queryKey: catalogsQueryRoot });
        edit.allowNextNavigation();
        void navigate(`${catalogsPath}/${result.catalog.id}`, { replace: true });
      },
      onError: editor.rejected,
    });
  }

  return <>
    <Page title={t("forms:catalogs.new")} backTo={back} banner={edit.banner} footerActions phoneBody="gray"
      cover={{ leading: <BookOpen className="size-5" /> }} summary={format.formatEnum("FormCatalogSource", origin.source)}
      actions={<>
        <Button type="button" variant="outline" onClick={() => { void navigate(catalogsPath); }}>{t("common:actions.cancel")}</Button>
        <Button type="button" pending={create.isPending} pendingLabel={t("forms:catalog.creating")} onClick={submit}>{t("forms:catalog.create")}</Button>
      </>}
    >
      {phone ? <PreviewBarButton onOpen={() => setPreviewOpen(true)} /> : null}
      <div className="flex flex-col gap-3.5 max-md:p-3">
      {edit.formError}
      <CatalogColumns phone={phone} options={presentationView.options} filters={filters} editable
        below={manual ? <CatalogPresentation editor={editor} editable issues={noIssues} example={presentationView.example} headingIcon={<MessageCircle className="size-4" />} /> : undefined}>
        <Section title={t("forms:catalog.section")} headingIcon={<BookOpen className="size-4" />}>
          <SectionFields className="grid gap-3.5">
            <CatalogOriginFields value={origin} onChange={changeOrigin} />
            {/* «Nombre», como en la ficha guardada; «Nombre del catálogo» es el texto de ejemplo del campo (FRM-Catalogo). */}
            <FormField label={t("forms:catalog.fields.name")} required error={editor.nameError}>
              <Input value={editor.name} maxLength={catalogLimits.name} placeholder={t("forms:catalog.fields.newName")} onChange={(event) => editor.setName(event.target.value)} autoComplete="off" />
            </FormField>
            <FormField label={t("forms:catalog.fields.description")}>
              <Textarea value={editor.description} maxLength={catalogLimits.description} onChange={(event) => editor.setDescription(event.target.value)} />
            </FormField>
          </SectionFields>
        </Section>
      </CatalogColumns>
      {manual ? <OptionsSection editor={editor} editable isNew actions={optionsActions} /> : null}
      </div>
    </Page>
    {edit.leaveDialog}
    {phone ? <PhonePreviewDialog options={presentationView.options} filters={filters} open={previewOpen} onOpenChange={setPreviewOpen} /> : null}
    <ConfirmDialog open={pendingOrigin !== null} onOpenChange={(open) => { if (!open) setPendingOrigin(null); }}
      title={pendingOrigin ? t("forms:catalog.originChange.title", { to: pendingOrigin.source !== origin.source
        ? format.formatEnum("FormCatalogSource", pendingOrigin.source) : format.formatEnum("FormCatalogValueType", pendingOrigin.valueType) }) : ""}
      // Se pierden las opciones (desde «A mano») o las condiciones (desde un origen con filtros), nunca las dos.
      description={!pendingLost ? "" : pendingLost.options
        ? t("forms:catalog.originChange.options", { count: pendingLost.options, n: format.formatInteger(pendingLost.options) })
        : t("forms:catalog.originChange.conditions", { count: pendingLost.conditions, n: format.formatInteger(pendingLost.conditions) })}
      confirmLabel={t("forms:catalog.originChange.confirm")} onConfirm={() => { if (pendingOrigin) applyOrigin(pendingOrigin); }} />
  </>;
}
