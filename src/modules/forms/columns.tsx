import type { TFunction } from "i18next";
import { FileText, Folders, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { countOf } from "@/shared/format/countOf";
import type { FormatState } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Avatar } from "@/shared/ui/Avatar";
import type { Column } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { EnumText } from "@/shared/ui/format/EnumText";
import { NumberText } from "@/shared/ui/format/NumberText";
import { StatusDotMark } from "@/shared/ui/StatusDot";
import type { SortableColumn } from "@/shared/ui/tableSort";
import type { FormLibraryItem } from "./api/templates";
import type {
  FormCatalogResponse,
  FormCatalogRow,
  FormEntryListItem,
  FormLastRecordSummaryResponse,
  FormOverviewResponse,
  FormSummaryResponse,
} from "./api/types";
import { CatalogStatusText, SourceText, ValueTypeText } from "./components/catalog/CatalogCells";
import { FolderBadges } from "./components/folders/FolderBadges";
import { FormWhatsAppStatus } from "./components/FormWhatsAppStatus";
import { catalogStatus } from "./lib/catalogStatus";
import { isFormActivePublished } from "./lib/formLifecycle";
import { catalogsPath, formApprovalQueuePath, formRecordQuickViewPath, formRecordsPath, formsPath } from "./registration";

/** La ficha de un formulario guardado, que abre en «Diseño» (275). */
export const formPath = (id: string) => `${formsPath}/${encodeURIComponent(id)}`;

/** La ficha de un formulario abierta en una pregunta específica («Ir a la pregunta», E14 F7). */
export const formQuestionPath = (formId: string, fieldId: string) =>
  `${formPath(formId)}?question=${encodeURIComponent(fieldId)}`;

/** «Reactivar» desde el ⋮ de la lista (131): lleva al formulario y abre ahí su diálogo, el de publicar. */
export const formReactivateParam = "reactivate";

/** La ficha de un formulario dado de baja con el diálogo «Reactivar» abierto (FRM-Formularios-17 y M-FRM-Formularios-17). */
export const formReactivatePath = (id: string) => `${formPath(id)}?${formReactivateParam}=1`;

/** El editor de un catálogo guardado. */
export const catalogPath = (id: string) => `${catalogsPath}/${encodeURIComponent(id)}`;

/** «Ver usos»: el editor del catálogo en su pestaña «Lo usan». */
export const catalogUsedByPath = (id: string) => `${catalogPath(id)}?tab=usedBy`;

/** El cuadrado con el ícono de una fila compacta de Formularios (tableros LC4-V4A-Formularios, -Catalogos y -Biblioteca). */
const rowIcon = (Icon: LucideIcon) => <Avatar initials="" className="bg-[var(--marca-t)] text-[var(--marca-tx)]" icon={<Icon className="size-4" />} />;

/** El segundo dato va a la derecha, contra el ⋮. */
const secondColumn = "w-[36%] text-right";

function renderRecordCount(formId: string, count: number | null | undefined, hasPlanilla: boolean): ReactNode {
  const value = <NumberText value={count ?? 0} />;
  return hasPlanilla ? <Link className="inline-flex items-center font-semibold text-[var(--marca-tx)] hover:underline max-md:min-h-11 max-md:min-w-11 max-md:justify-end" to={formRecordsPath(formId)}>{value}</Link> : value;
}

function renderLastRecord(formId: string, lastRecord: FormLastRecordSummaryResponse | null | undefined): ReactNode {
  return lastRecord
    ? <Link className="inline-flex items-center font-mono text-[var(--marca-tx)] hover:underline max-md:min-h-11" to={formRecordQuickViewPath(formId, lastRecord.id)}>{lastRecord.displayNumber}</Link>
    : <EmptyValue />;
}

type FormPendingCount = { id: string; pending?: number | null };

/** «3 por aprobar» al lado del nombre: lleva a la cola. Sin nada por aprobar, no va. */
export function formPendingLink(form: FormPendingCount, t: TFunction): ReactNode {
  return form.pending ? <Link className="inline-flex items-center text-xs font-semibold text-[var(--marca-tx)] hover:underline max-md:min-h-11"
    to={formApprovalQueuePath(form.id)}>{t("forms:approval.pendingCount", { count: form.pending })}</Link> : null;
}

/**
 * La fila de quien no puede leer el diseño (solo carga, solo ve respuestas o solo aprueba): el nombre lleva directo a su
 * tarea, sin la ficha breve, que pediría el formulario.
 */
export function formLinkIdentity(
  form: { name: string; folders?: FormSummaryResponse["folders"]; folderCount?: number | null },
  to: string,
  aside?: ReactNode,
): ReactNode {
  const badges = form.folders?.length ? <FolderBadges folders={form.folders} totalCount={form.folderCount} /> : null;
  return <div className="flex min-w-0 flex-[1_1_10rem] flex-wrap items-center gap-1.5">
    <Link to={to} className={cn("flex min-h-11 max-w-fit min-w-0 flex-[1_1_10rem] items-center gap-2 rounded-md text-sm font-semibold text-[var(--t1)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--foco)]", badges && "basis-auto")}>
      {rowIcon(FileText)}<span className="min-w-0 wrap-anywhere">{form.name}</span>
    </Link>
    {badges}
    {aside}
  </div>;
}

/** Lo habitual es un punto junto al nombre; el lector dice su palabra. */
function activeIdentity(state: string) {
  return {
    mark: <StatusDotMark tone="success" />,
    status: <span className="sr-only">{state}</span>,
  };
}

/** Publicado y sin nada en curso: lo habitual. Lo demás (borrador, de baja, publicando, con error) se escribe. */
const isSteadyForm = (form: FormSummaryResponse) =>
  isFormActivePublished(form) && (!form.publication || form.publication.state === "Published");

/** La fila de quien ve los formularios: el nombre abre la ficha breve y, al lado, el punto de publicado y lo que espera aprobación. */
export function formIdentity(form: FormSummaryResponse, label: string, pending: ReactNode, t: TFunction, open: (trigger: HTMLElement) => void): ReactNode {
  const active = isSteadyForm(form) ? activeIdentity(t("forms:forms.status.published")) : undefined;
  const badges = form.folders?.length ? <FolderBadges folders={form.folders} totalCount={form.folderCount} /> : null;
  return <CompactIdentity id={form.id} leading={rowIcon(FileText)} onOpen={open} title={label} mark={active?.mark}
    status={active || pending || badges ? <>{active?.status}{badges}{pending}</> : null} />;
}

/** La versión de uno publicado; las excepciones van escritas en su lugar. */
export function formSummary(form: FormSummaryResponse, t: TFunction, format: FormatState): ReactNode {
  return isSteadyForm(form) && form.activeVersionNumber != null
    ? <span className="text-[var(--t2)]">{t("forms:recordDetail.version", { n: format.formatInteger(form.activeVersionNumber) })}</span>
    : <FormWhatsAppStatus form={form} />;
}

/** Una fila en el teléfono. Sin ⋮, el segundo dato guarda su margen contra el borde. */
export function compactRow(identity: ReactNode, summary: ReactNode, actions?: ReactNode): ReactNode {
  return <CompactPhoneRow identity={identity} trailing={actions} summary={actions ? summary : <span className="mr-2 inline-block">{summary}</span>} />;
}

type Identity<TRow> = (row: TRow) => ReactNode;
const nameColumn = <TRow,>(header: string, cell: Identity<TRow>, sortable = true): Column<TRow> =>
  ({ id: "name", header, type: "custom", mobile: "primary", sortable, cell });

/// Columnas de «Formularios» (LC4-V4A-Formularios): el formulario y su versión o su estado. Lo demás, en la ficha breve.
export function createFormColumns(t: TFunction, format: FormatState, identity: Identity<FormSummaryResponse>): Column<FormSummaryResponse>[] {
  return [
    nameColumn(t("forms:forms.columns.name"), identity),
    { id: "summary", header: t("forms:forms.columns.summary"), type: "custom", className: secondColumn, cell: (form) => formSummary(form, t, format) },
  ];
}

function recordSortColumns(t: TFunction): SortableColumn[] {
  return [
    { id: "recordCount", header: t("forms:forms.columns.recordCount"), type: "integer", sortable: true },
    { id: "lastRecordNumber", header: t("forms:forms.columns.lastRecordNumber"), type: "custom", sortable: true, sortAs: "number" },
    { id: "lastRecordAtUtc", header: t("forms:forms.columns.lastRecordAtUtc"), type: "dateTime", sortable: true },
  ];
}

const nameSort = (t: TFunction): SortableColumn => ({ id: "name", header: t("forms:forms.columns.name"), type: "text", sortable: true });
const pendingSort = (t: TFunction, canDecide: boolean): SortableColumn[] =>
  canDecide ? [{ id: "pending", header: t("forms:approval.pending"), type: "integer", sortable: true }] : [];

/** «Ordenar por» conserva todo lo que ordena el back (264), aunque el dato se lea en la ficha. */
export function formSortColumns(t: TFunction, { canReadRecords, canDecide, whatsAppConnected }: {
  canReadRecords: boolean; canDecide: boolean; whatsAppConnected?: boolean;
}): SortableColumn[] {
  const status: SortableColumn[] = [
    { id: "status", header: t("forms:forms.columns.status"), type: "custom", sortable: true, sortAs: "status" },
    ...(whatsAppConnected ? [{ id: "appOnly", header: t("forms:forms.columns.appOnly"), type: "custom", sortable: true }] : []),
  ];
  return [
    nameSort(t),
    ...(canReadRecords ? [...status, ...recordSortColumns(t)] : [
      { id: "questionCount", header: t("forms:forms.columns.questionCount"), type: "integer", sortable: true },
      ...status,
      { id: "updatedAtUtc", header: t("forms:forms.columns.updatedAtUtc"), type: "dateTime", sortable: true },
    ]),
    ...pendingSort(t, canDecide),
  ];
}

/** La ficha breve de un formulario: su estado y versión, dónde se completa, para quién es y lo que salió de las columnas. */
export function formDetail(form: FormSummaryResponse, label: string, t: TFunction, { canReadRecords, canDecide }: {
  canReadRecords: boolean; canDecide: boolean;
}): ReactNode {
  return <>
    <p className="pb-3 font-semibold wrap-anywhere">{label}</p>
    <DetailGrid layout="summary" items={[
      { key: "status", label: t("forms:forms.columns.status"), value: <FormWhatsAppStatus form={form} /> },
      // Sin un número conectado, todos se completan en la app: no hay nada que distinguir.
      ...(form.whatsAppConnected ? [{ key: "appOnly", label: t("forms:forms.columns.appOnly"),
        value: t(form.appOnly ? "forms:forms.completion.appOnly" : "forms:forms.completion.appAndWhatsApp") }] : []),
      { key: "audience", label: t("forms:formEditor.fields.audience"), value: <EnumText enum="FormAudience" value={form.audience} /> },
      { key: "questions", label: t("forms:forms.columns.questionCount"), value: <NumberText value={form.questionCount} /> },
      ...(canReadRecords ? [
        { key: "records", label: t("forms:forms.columns.recordCount"), value: renderRecordCount(form.id, form.recordCount, form.activeVersionNumber != null) },
        { key: "lastRecord", label: t("forms:forms.columns.lastRecordNumber"), value: renderLastRecord(form.id, form.lastRecord) },
        { key: "lastRecordAt", label: t("forms:forms.columns.lastRecordAtUtc"), value: <DateText value={form.lastRecord?.submittedAtUtc} kind="dateTime" /> },
      ] : []),
      ...(canDecide ? [{ key: "pending", label: t("forms:approval.pending"), value: formPendingLink(form, t) ?? <NumberText value={0} /> }] : []),
      { key: "updated", label: t("forms:forms.columns.updatedAtUtc"), value: <DateText value={form.updatedAtUtc} kind="dateTime" /> },
    ]} />
  </>;
}

/// Quien solo tiene `formrecords.read` (`GET /overview`): el nombre abre «Respuestas» (275), con cuántas hay.
export function createFormOverviewColumns(t: TFunction, identity: Identity<FormOverviewResponse>): Column<FormOverviewResponse>[] {
  return [
    nameColumn(t("forms:forms.columns.name"), identity),
    { id: "recordCount", header: t("forms:forms.columns.recordCount"), type: "integer", sortable: true, className: secondColumn, value: (form) => form.recordCount },
  ];
}

export function formOverviewSortColumns(t: TFunction, canDecide: boolean): SortableColumn[] {
  return [nameSort(t), ...recordSortColumns(t), ...pendingSort(t, canDecide)];
}

export function lastOwnEntry(form: FormEntryListItem, t: TFunction): ReactNode {
  return form.lastOwn
    ? <Link className="inline-flex items-center font-mono text-[var(--t1)] hover:underline max-md:min-h-11"
      to={formRecordQuickViewPath(form.id, form.lastOwn.id)}>{form.lastOwn.displayNumber}</Link>
    : <span className="text-[var(--t3)]">{t("forms:forms.entries.empty")}</span>;
}

/// Quien solo carga: el nombre abre sus cargas y al lado va la última.
export function createOwnEntryColumns(t: TFunction, identity: Identity<FormEntryListItem>): Column<FormEntryListItem>[] {
  return [
    nameColumn(t("forms:forms.columns.name"), identity),
    { id: "lastOwnNumber", header: t("forms:forms.entries.last"), type: "custom", sortAs: "number", sortable: true, className: secondColumn,
      cell: (form) => lastOwnEntry(form, t) },
  ];
}

export function ownEntrySortColumns(t: TFunction): SortableColumn[] {
  return [
    nameSort(t),
    { id: "ownCount", header: t("forms:forms.entries.count"), type: "integer", sortable: true },
    { id: "lastOwnNumber", header: t("forms:forms.entries.last"), type: "custom", sortable: true, sortAs: "number" },
    { id: "lastOwnAtUtc", header: t("forms:forms.columns.lastRecordAtUtc"), type: "dateTime", sortable: true },
  ];
}

/// Quien solo aprueba: el nombre abre la cola, con cuántas esperan.
export function createApprovalColumns<TRow extends FormPendingCount>(t: TFunction, identity: Identity<TRow>): Column<TRow>[] {
  return [
    nameColumn(t("forms:forms.columns.name"), identity, false),
    { id: "pending", header: t("forms:approval.pending"), type: "integer", className: secondColumn, value: (form) => form.pending ?? 0 },
  ];
}

/** Uno activo lleva el punto al lado del nombre y su origen; las excepciones van escritas en lugar del origen (LC4-V4A-Catalogos). */
export function catalogSummary(catalog: FormCatalogRow, t: TFunction): ReactNode {
  return catalogStatus(catalog) === "Active" ? <span className="text-[var(--t2)]">{t(`forms:catalogs.origins.${catalog.source}`)}</span>
    : <CatalogStatusText catalog={catalog} />;
}

export function catalogIdentity(catalog: FormCatalogRow, label: string, format: FormatState, open: (trigger: HTMLElement) => void): ReactNode {
  const active = catalogStatus(catalog) === "Active" ? activeIdentity(format.formatEnum("FormCatalogStatus", "Active")) : undefined;
  const badges = catalog.folders?.length ? <FolderBadges folders={catalog.folders} totalCount={catalog.folderCount} /> : null;
  return <CompactIdentity id={catalog.id} leading={rowIcon(Folders)} onOpen={open} title={label} mark={active?.mark}
    status={active || badges ? <>{active?.status}{badges}</> : null} />;
}

export function createCatalogColumns(t: TFunction, identity: Identity<FormCatalogRow>): Column<FormCatalogRow>[] {
  return [
    nameColumn(t("forms:catalogs.columns.name"), identity),
    { id: "summary", header: t("forms:catalogs.columns.summary"), type: "custom", className: secondColumn, cell: (catalog) => catalogSummary(catalog, t) },
  ];
}

/// Todas ordenan en el back (264); «Lo usan», cuando quien mira tiene `forms.read`.
export function catalogSortColumns(t: TFunction, canReadForms: boolean): SortableColumn[] {
  return [
    { id: "name", header: t("forms:catalogs.columns.name"), type: "text", sortable: true },
    { id: "source", header: t("forms:catalogs.columns.source"), type: "custom", sortable: true, sortAs: "status" },
    { id: "valueType", header: t("forms:catalogs.columns.valueType"), type: "custom", sortable: true, sortAs: "status" },
    { id: "optionsCount", header: t("forms:catalogs.columns.options"), type: "integer", sortable: true },
    { id: "usedByCount", header: t("forms:catalogs.columns.usedBy"), type: "integer", sortable: canReadForms },
    { id: "status", header: t("forms:catalogs.columns.status"), type: "custom", sortable: true, sortAs: "status" },
  ];
}

/** Lo que salió de las columnas, leído del catálogo al abrir la ficha breve. */
export function catalogDetail(catalog: FormCatalogResponse, label: string, t: TFunction, format: FormatState, canReadForms: boolean): ReactNode {
  return <>
    <p className="pb-3 font-semibold wrap-anywhere">{label}</p>
    <DetailGrid layout="summary" items={[
      { key: "status", label: t("forms:catalogs.columns.status"), value: <CatalogStatusText catalog={catalog} /> },
      ...(catalog.description ? [{ key: "description", label: t("forms:catalog.fields.description"), value: catalog.description }] : []),
      { key: "source", label: t("forms:catalogs.columns.source"), value: <SourceText catalog={catalog} /> },
      ...(catalog.source === "Manual" ? [
        { key: "valueType", label: t("forms:catalogs.columns.valueType"), value: <ValueTypeText catalog={catalog} /> },
        { key: "options", label: t("forms:catalogs.columns.options"), value: <NumberText value={catalog.itemCounts.total} /> },
      ] : []),
      ...(canReadForms ? [{ key: "usedBy", label: t("forms:catalogs.columns.usedBy"), value: catalog.usedByCount
        ? <Link className="text-[var(--marca-tx)] hover:underline" to={catalogUsedByPath(catalog.id)}>{t("forms:catalogs.usedBy", countOf(format, catalog.usedByCount))}</Link>
        : <EmptyValue /> }] : []),
    ]} />
  </>;
}

/// La biblioteca (LC4-V4A-Biblioteca): la plantilla y su categoría. El back la entrega ordenada y no ofrece otro orden.
export function createTemplateColumns(t: TFunction, identity: Identity<FormLibraryItem>): Column<FormLibraryItem>[] {
  return [
    nameColumn(t("forms:templateLibrary.template"), identity, false),
    { id: "category", header: t("forms:templateLibrary.category"), type: "text", className: secondColumn, value: (item) => item.category.name },
  ];
}

export function templateIdentity(item: FormLibraryItem, open: (trigger: HTMLElement) => void): ReactNode {
  return <CompactIdentity id={item.id} leading={rowIcon(FileText)} title={item.name} onOpen={open} />;
}
