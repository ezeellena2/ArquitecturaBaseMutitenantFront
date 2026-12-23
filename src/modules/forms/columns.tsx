import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { countOf } from "@/shared/format/countOf";
import type { FormatState } from "@/shared/format/useFormat";
import { isColumnVisible, type ColumnChoice } from "@/shared/hooks/useHiddenColumns";
import { ListCard, type ListCardField } from "@/shared/ui/app/ListRow";
import type { Column } from "@/shared/ui/DataTable";
import { DateText } from "@/shared/ui/format/DateText";
import { BooleanText } from "@/shared/ui/format/BooleanText";
import { DocumentIcon } from "@/shared/ui/icons";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { NumberText } from "@/shared/ui/format/NumberText";
import { StatusDot, type StatusTone } from "@/shared/ui/StatusDot";
import type { SortableColumn } from "@/shared/ui/tableSort";
import type { FormRecordScope } from "./api/records";
import type {
  FormCatalogRow,
  FormEntryListItem,
  FormLastRecordSummaryResponse,
  FormOverviewResponse,
  FormRecordColumnResponse,
  FormRecordRowResponse,
  FormRecordState,
  FormSummaryResponse,
} from "./api/types";
import { CatalogStatusText, SourceText, ValueTypeText } from "./components/catalog/CatalogCells";
import { FormWhatsAppStatus } from "./components/FormWhatsAppStatus";
import { RecordPhotos } from "./components/records/RecordFiles";
import { isRecordColumnSortable, quickViewHref, recordFullHref, recordLinkState } from "./lib/recordFilters";
import {
  columnHeaderLabel,
  columnSortKind,
  formatChannel,
  formatCompaniesCell,
  formatCustomerCell,
  formatRecordCell,
  formatRespondentCell,
} from "./lib/values";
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

function renderRecordCountCell(formId: string, count: number | null | undefined, hasPlanilla: boolean): ReactNode {
  const safeCount = count ?? 0;
  return hasPlanilla ? (
    <Link className="font-semibold text-[var(--marca-tx)] hover:underline" to={formRecordsPath(formId)}>
      <NumberText value={safeCount} />
    </Link>
  ) : (
    <NumberText value={safeCount} />
  );
}

function renderLastRecordCell(formId: string, lastRecord: FormLastRecordSummaryResponse | null | undefined): ReactNode {
  return lastRecord ? (
    <Link
      className="font-mono text-[0.78125rem] text-[var(--t1)] hover:underline"
      to={formRecordQuickViewPath(formId, lastRecord.id)}
    >
      {lastRecord.displayNumber}
    </Link>
  ) : (
    <EmptyValue />
  );
}

function createRecordSummaryColumns<TRow extends { id: string; recordCount?: number | null; lastRecord?: FormLastRecordSummaryResponse | null }>(
  t: TFunction,
  hasPlanilla: (row: TRow) => boolean,
): Column<TRow>[] {
  return [
    {
      id: "recordCount",
      header: t("forms:forms.columns.recordCount"),
      type: "custom",
      sortable: true,
      sortAs: "number",
      className: "w-28 text-right tabular-nums",
      cell: (row) => renderRecordCountCell(row.id, row.recordCount, hasPlanilla(row)),
    },
    {
      id: "lastRecordNumber",
      header: t("forms:forms.columns.lastRecordNumber"),
      type: "custom",
      sortable: true,
      sortAs: "number",
      className: "w-36",
      cell: (row) => renderLastRecordCell(row.id, row.lastRecord),
    },
    {
      id: "lastRecordAtUtc",
      header: t("forms:forms.columns.lastRecordAtUtc"),
      type: "dateTime",
      sortable: true,
      value: (row) => row.lastRecord?.submittedAtUtc ?? null,
    },
  ];
}

/// Columnas del listado «Formularios» (FRM-Formularios y FRM-Formularios-15): todas ordenan en el servidor (264).
export function createFormColumns(
  t: TFunction,
  { canReadRecords = false, whatsAppConnected }: { canReadRecords?: boolean; whatsAppConnected?: boolean } = {},
): Column<FormSummaryResponse>[] {
  const nameColumn: Column<FormSummaryResponse> = {
    id: "name",
    header: t("forms:forms.columns.name"),
    type: "custom",
    mobile: "primary",
    sortable: true,
    className: canReadRecords ? "w-[28%]" : "w-[32%]",
    cell: (form) => <Link className="font-medium text-[var(--t1)] hover:underline" to={formPath(form.id)}>{form.name}</Link>,
  };
  const statusColumn: Column<FormSummaryResponse> = {
    id: "status",
    header: t(whatsAppConnected ? "forms:forms.filters.status" : "forms:forms.columns.status"),
    type: "custom",
    sortable: true,
    sortAs: "status",
    cell: (form) => <FormWhatsAppStatus form={form} />,
  };
  const channelColumns: Column<FormSummaryResponse>[] = whatsAppConnected === false ? [] : [statusColumn];
  if (whatsAppConnected) channelColumns.push(formCompletionColumn(t));

  if (canReadRecords) {
    return [
      nameColumn,
      ...channelColumns,
      ...createRecordSummaryColumns<FormSummaryResponse>(t, (form) => form.activeVersionNumber !== null),
    ];
  }

  return [
    nameColumn,
    {
      id: "questionCount",
      header: t("forms:forms.columns.questionCount"),
      type: "integer",
      sortable: true,
      className: "w-28",
      value: (form) => form.questionCount,
    },
    ...channelColumns,
    {
      id: "updatedAtUtc",
      header: t("forms:forms.columns.updatedAtUtc"),
      type: "dateTime",
      sortable: true,
      value: (form) => form.updatedAtUtc,
    },
  ];
}

function formCompletionLabel(t: TFunction, appOnly: boolean | undefined) {
  return t(appOnly ? "forms:forms.completion.appOnly" : "forms:forms.completion.appAndWhatsApp");
}

function formCompletionColumn<Row extends { appOnly?: boolean }>(t: TFunction): Column<Row> {
  return { id: "appOnly", header: t("forms:forms.columns.appOnly"), type: "custom", sortable: true,
    cell: (form) => formCompletionLabel(t, form.appOnly) };
}

function formCompletionField(t: TFunction, appOnly: boolean | undefined): ListCardField {
  return { label: t("forms:forms.columns.appOnly"), value: formCompletionLabel(t, appOnly) };
}

/// «Última respuesta» de la tarjeta del teléfono (M-FRM-Formularios-17 y sus tableros siguientes): el número, como texto,
/// porque la tarjeta entera ya es un enlace; sin respuestas, «—».
function lastRecordPhoneField(t: TFunction, lastRecord: FormLastRecordSummaryResponse | null | undefined): ListCardField {
  return { label: t("forms:forms.columns.lastRecordNumber"), value: lastRecord ? lastRecord.displayNumber : <EmptyValue /> };
}

type FormPendingCount = { id: string; pending?: number | null };

function formPendingCount(form: FormPendingCount, t: TFunction, mobile = false): ReactNode {
  if (!form.pending) return <NumberText value={0} />;
  return <Link
    className={mobile
      ? "relative z-10 -my-3 inline-flex min-h-11 items-center pr-6 font-semibold text-[var(--marca-tx)] hover:underline"
      : "font-semibold text-[var(--marca-tx)] hover:underline"}
    to={formApprovalQueuePath(form.id)}
    aria-label={t("forms:approval.pendingCount", { count: form.pending })}
  ><NumberText value={form.pending} /></Link>;
}

export function formPendingColumn<TRow extends FormPendingCount>(t: TFunction, sortable = true): Column<TRow> {
  return {
    id: "pending", header: t("forms:approval.pending"), type: "custom", sortable, sortAs: "number",
    className: "w-28 text-right tabular-nums", cell: (form) => formPendingCount(form, t),
  };
}

export function formPendingField(form: FormPendingCount, t: TFunction, inLink = false): ListCardField {
  return {
    label: t("forms:approval.pending"),
    value: inLink ? <NumberText value={form.pending ?? 0} /> : formPendingCount(form, t, true),
  };
}

/// Columnas del listado cuando quien consulta solo tiene `formrecords.read` (`GET /overview`, FRM-Formularios-15): el nombre abre «Respuestas» (275).
export function createFormOverviewColumns(t: TFunction): Column<FormOverviewResponse>[] {
  return [
    {
      id: "name",
      header: t("forms:forms.columns.name"),
      type: "custom",
      mobile: "primary",
      sortable: true,
      className: "w-[36%]",
      cell: (form) => <Link className="font-medium text-[var(--t1)] hover:underline" to={formRecordsPath(form.id)}>{form.name}</Link>,
    },
    ...createRecordSummaryColumns<FormOverviewResponse>(t, () => true),
  ];
}

/// M-FRM-Formularios, M-FRM-Formularios-15 y M-FRM-Formularios-17 (263 y 275): tarjeta sin datos unidos con «·» debajo del
/// nombre y, arriba a la derecha, el ⋮ de la fila (E17). Con permiso de respuestas lleva Respuestas, Última respuesta y En
/// WhatsApp, como M-FRM-Formularios-17, que reemplaza la «Recibida» de la E15.
export function formPhoneRow(
  form: FormSummaryResponse,
  t: TFunction,
  { canReadRecords = false, canDecide = false, actions, entry, whatsAppConnected }: {
    canReadRecords?: boolean; canDecide?: boolean; actions?: ReactNode; entry?: ReactNode; whatsAppConnected?: boolean;
  } = {},
): ReactNode {
  const channelFields: ListCardField[] = whatsAppConnected === false ? [] : [
    { label: t(whatsAppConnected ? "forms:forms.filters.status" : "forms:forms.columns.status"), value: <FormWhatsAppStatus form={form} /> },
  ];
  if (whatsAppConnected) channelFields.push(formCompletionField(t, form.appOnly));
  if (canReadRecords) {
    const count = form.recordCount ?? 0;
    const hasPlanilla = form.activeVersionNumber !== null;
    return (
      <ListCard
        key={form.id}
        to={formPath(form.id)}
        title={form.name}
        fields={[
          {
            label: t("forms:forms.columns.recordCount"),
            value: hasPlanilla ? (
              <Link
                className="relative z-10 -my-3 inline-flex min-h-11 items-center pr-6 font-semibold text-[var(--marca-tx)] hover:underline"
                to={formRecordsPath(form.id)}
              >
                <NumberText value={count} />
              </Link>
            ) : (
              <NumberText value={count} />
            ),
          },
          lastRecordPhoneField(t, form.lastRecord),
          ...(canDecide ? [formPendingField(form, t)] : []),
          ...channelFields,
        ]}
        trailing={actions}
        footer={entry}
      />
    );
  }

  return <ListCard key={form.id} to={formPath(form.id)} title={form.name} trailing={actions} footer={entry} fields={[
    { label: t("forms:forms.columns.questionCount"), value: <NumberText value={form.questionCount} /> },
    { label: t("forms:forms.columns.updatedAtUtc"), value: <DateText value={form.updatedAtUtc} kind="dateTime" /> },
    ...(canDecide ? [formPendingField(form, t)] : []),
    ...channelFields,
  ]} />;
}

/// M-FRM-Formularios-17 para quien solo tiene `formrecords.read` (263 y 275): la tarjeta abre «Respuestas», con Respuestas y
/// Última respuesta.
export function formOverviewPhoneRow(form: FormOverviewResponse, t: TFunction, entry?: ReactNode, canDecide = false): ReactNode {
  return (
    <ListCard
      key={form.id}
      to={formRecordsPath(form.id)}
      title={form.name}
      footer={entry}
      fields={[
        { label: t("forms:forms.columns.recordCount"), value: <NumberText value={form.recordCount} /> },
        lastRecordPhoneField(t, form.lastRecord),
        ...(canDecide ? [formPendingField(form, t)] : []),
      ]}
    />
  );
}

function lastOwnEntryLink(form: FormEntryListItem, t: TFunction): ReactNode {
  return form.lastOwn ? (
    <Link className="relative z-10 font-mono text-[0.78125rem] text-[var(--t1)] hover:underline"
      to={formRecordQuickViewPath(form.id, form.lastOwn.id)}>{form.lastOwn.displayNumber}</Link>
  ) : <span className="text-[var(--t3)]">{t("forms:forms.entries.empty")}</span>;
}

export function createOwnEntryColumns(t: TFunction): Column<FormEntryListItem>[] {
  return [
    { id: "name", header: t("forms:forms.columns.name"), type: "custom", mobile: "primary", sortable: true,
      cell: (form) => <Link className="font-medium text-[var(--t1)] hover:underline" to={formRecordsPath(form.id)}>{form.name}</Link> },
    { id: "ownCount", header: t("forms:forms.entries.count"), type: "integer", sortable: true, value: (form) => form.ownCount },
    { id: "lastOwnNumber", header: t("forms:forms.entries.last"), type: "custom", sortAs: "number", sortable: true,
      cell: (form) => lastOwnEntryLink(form, t) },
    { id: "lastOwnAtUtc", header: t("forms:forms.columns.lastRecordAtUtc"), type: "dateTime", sortable: true,
      value: (form) => form.lastOwn?.submittedAtUtc ?? null },
  ];
}

export function formOwnEntryPhoneRow(form: FormEntryListItem, t: TFunction, entry?: ReactNode): ReactNode {
  return <ListCard key={form.id} to={formRecordsPath(form.id)} title={form.name}
    trailing={entry ? <span className="mr-2">{entry}</span> : undefined}
    className={entry ? "pr-24 [&_dl]:mt-4 [&_dl]:-mr-20" : undefined} fields={[
    { label: t("forms:forms.entries.count"), value: <NumberText value={form.ownCount} /> },
    { label: t("forms:forms.entries.last"), value: lastOwnEntryLink(form, t) },
    { label: t("forms:forms.columns.lastRecordAtUtc"), value: <DateText value={form.lastOwn?.submittedAtUtc ?? null} kind="dateTime" /> },
  ]} />;
}

/// Las columnas del listado (FRM-Catalogos-14, E14 F7): todas ordenan en el back (264); «Lo usan» ordena cuando quien mira tiene `forms.read`.
export function createCatalogColumns(
  t: TFunction,
  format: FormatState,
  { canReadForms, identity }: { canReadForms: boolean; identity: (row: FormCatalogRow) => string } = {
    canReadForms: false,
    identity: (row) => row.name,
  },
): Column<FormCatalogRow>[] {
  return [
    { id: "name", header: t("forms:catalogs.columns.name"), type: "custom", mobile: "primary", sortable: true, className: "w-[26%]",
      cell: (catalog) => <Link className="font-medium text-[var(--t1)] hover:underline" to={catalogPath(catalog.id)}>{identity(catalog)}</Link> },
    { id: "source", header: t("forms:catalogs.columns.source"), type: "custom", sortable: true, sortAs: "status", cell: (catalog) => <SourceText catalog={catalog} /> },
    { id: "valueType", header: t("forms:catalogs.columns.valueType"), type: "custom", sortable: true, sortAs: "status", cell: (catalog) => <ValueTypeText catalog={catalog} /> },
    { id: "optionsCount", header: t("forms:catalogs.columns.options"), type: "integer", sortable: true, className: "w-24", value: (catalog) => catalog.optionsCount },
    {
      id: "usedByCount",
      header: t("forms:catalogs.columns.usedBy"),
      type: "custom",
      sortable: canReadForms,
      sortAs: "number",
      cell: (catalog) => catalog.usedByCount
        ? <Link className="font-medium text-[var(--marca-tx)] hover:underline" to={`${catalogPath(catalog.id)}#lo-usan`}
            aria-label={t("forms:catalogs.usedByLink", { name: identity(catalog) })}>
            {t("forms:catalogs.usedBy", countOf(format, catalog.usedByCount))}
          </Link>
        : <EmptyValue />,
    },
    { id: "status", header: t("forms:catalogs.columns.status"), type: "custom", sortable: true, sortAs: "status", cell: (catalog) => <CatalogStatusText catalog={catalog} /> },
  ];
}

/// M-FRM-Catalogos-14 (263 y 285): en el teléfono cada catálogo es una tarjeta con de dónde salen, quién lo usa y el estado.
export function catalogPhoneRow(catalog: FormCatalogRow, t: TFunction, format: FormatState, actions: ReactNode, title: string): ReactNode {
  return <ListCard key={catalog.id} to={catalogPath(catalog.id)} title={title} trailing={actions} fields={[
    { label: t("forms:catalogs.columns.source"), value: <SourceText catalog={catalog} /> },
    { label: t("forms:catalogs.columns.usedBy"), value: catalog.usedByCount ? t("forms:catalogs.usedBy", countOf(format, catalog.usedByCount)) : <EmptyValue /> },
    { label: t("forms:catalogs.columns.status"), value: <CatalogStatusText catalog={catalog} /> },
  ]} />;
}

/** Si una pregunta se ve sin tocar «Columnas»: las retiradas y las subcolumnas de un campo «Filtro» (E16, precisión 10), no. */
function recordColumnVisibleByDefault(col: FormRecordColumnResponse): boolean {
  return !col.retired && col.catalogField?.role !== "Filter";
}

export function recordWorkflowColumns(
  approvals: boolean, unresolvedOnly: boolean, rows: readonly FormRecordRowResponse[],
) {
  return {
    state: approvals || rows.some(({ state }) => state != null && state !== "Received"),
    unresolvedActions: unresolvedOnly || rows.some((row) => row.hasUnresolvedActions),
    corrected: rows.some((row) => row.corrected),
    pdf: rows.some((row) => row.hasPdf),
  };
}

type WorkflowColumns = ReturnType<typeof recordWorkflowColumns>;
const recordStateTones: Record<FormRecordState, StatusTone> = {
  Received: "neutral", PendingApproval: "pending", Approved: "success", Rejected: "danger", Voided: "neutral", Superseded: "neutral",
};

function workflowColumnChoices(t: TFunction, visible?: WorkflowColumns): ColumnChoice[] {
  if (!visible) return [];
  return [
    ...(visible.state ? [{ id: "state", label: t("forms:records.columns.state") }] : []),
    ...(visible.unresolvedActions ? [{ id: "unresolvedActions", label: t("forms:records.columns.rules") }] : []),
    ...(visible.corrected ? [{ id: "corrected", label: t("forms:records.columns.corrected") }] : []),
    ...(visible.pdf ? [{ id: "pdf", label: t("forms:records.columns.pdf") }] : []),
  ];
}

function recordWorkflowField(row: FormRecordRowResponse, id: string, t: TFunction): ReactNode {
  switch (id) {
    case "state": {
      const state = row.state ?? "Received";
      return <StatusDot tone={recordStateTones[state]} label={t(`forms:recordStates.${state}`)} />;
    }
    case "unresolvedActions": return row.hasUnresolvedActions ? <StatusDot tone="warning" label={t("forms:approval.unresolved")} /> : <EmptyValue />;
    case "corrected": return row.corrected ? <BooleanText value /> : <EmptyValue />;
    case "pdf": return row.hasPdf
      ? <span className="inline-flex items-center gap-1.5"><DocumentIcon aria-hidden="true" className="size-4" />{t("forms:records.columns.pdf")}</span>
      : <EmptyValue />;
    default: return null;
  }
}

/** «Columnas» de la planilla de respuestas (precisión 1): N° no se oculta; se ocultan las fijas Recibida, Cargó, Canal y
 * Empresas, y cada pregunta, con las retiradas y las subcolumnas de los filtros ocultas por defecto. */
export function formRecordColumnChoices(columns: readonly FormRecordColumnResponse[], t: TFunction, scope?: FormRecordScope, workflow?: WorkflowColumns): ColumnChoice[] {
  return [
    { id: "submittedAtUtc", label: t("forms:records.columns.submittedAtUtc") },
    ...(scope === "own" ? [] : [{ id: "respondent", label: t("forms:records.columns.respondent") }]),
    { id: "channel", label: t("forms:records.columns.channel") },
    ...workflowColumnChoices(t, workflow),
    { id: "companies", label: t(scope === "own" ? "forms:records.filters.company" : "forms:records.columns.companies") },
    ...columns.map((col) => ({ id: col.key, label: columnHeaderLabel(col), defaultVisible: recordColumnVisibleByDefault(col) })),
  ];
}

/** Las preguntas que se ven, según «Columnas». */
export function visibleRecordQuestionColumns(columns: readonly FormRecordColumnResponse[], columnDiff: readonly string[]) {
  return columns.filter((col) => isColumnVisible({ id: col.key, defaultVisible: recordColumnVisibleByDefault(col) }, columnDiff));
}

/**
 * Las columnas de la planilla de respuestas (FRM-Respuestas): N° fijo a la izquierda, que abre la vista rápida; las fijas
 * que se ven; «Es cliente», después de Cargó, solo si alguna fila de la página es de un cliente (206), y las preguntas que se
 * ven.
 */
export function createFormRecordColumns(input: {
  readonly formId: string;
  readonly scopeKey: string;
  readonly scope?: FormRecordScope;
  readonly currentSearch: string;
  readonly columns: readonly FormRecordColumnResponse[];
  readonly columnDiff: readonly string[];
  readonly hasCustomerOnPage: boolean;
  readonly workflow?: WorkflowColumns;
  readonly format: FormatState;
  readonly t: TFunction;
}): Column<FormRecordRowResponse>[] {
  const { formId, scopeKey, scope, currentSearch, columns, columnDiff, hasCustomerOnPage, workflow, format, t } = input;
  const isFixedVisible = (key: string) => isColumnVisible({ id: key, defaultVisible: true }, columnDiff);
  return [
    {
      id: "number",
      header: t("forms:records.columns.number"),
      type: "custom",
      width: "7.5rem",
      pinned: "left",
      mobile: "primary",
      sortable: true,
      sortAs: "number",
      cell: (row) => (
        <Link
          to={quickViewHref(formId, row.id, currentSearch)}
          data-record-link={row.id}
          className="font-semibold tabular-nums text-[var(--t1)] hover:underline"
        >
          {row.displayNumber}
        </Link>
      ),
    },
    ...(isFixedVisible("submittedAtUtc")
      ? [{
          id: "submittedAtUtc",
          header: t("forms:records.columns.submittedAtUtc"),
          type: "dateTime" as const,
          minWidth: "9.5rem",
          sortable: true,
          value: (row: FormRecordRowResponse) => row.submittedAtUtc,
        }]
      : []),
    ...(scope !== "own" && isFixedVisible("respondent")
      ? [{
          id: "respondent",
          header: t("forms:records.columns.respondent"),
          type: "custom" as const,
          minWidth: "11rem",
          cell: (row: FormRecordRowResponse) => formatRespondentCell(row.respondent, t),
        }]
      : []),
    ...(scope !== "own" && hasCustomerOnPage
      ? [{
          id: "respondentKind",
          header: t("forms:records.columns.respondentKind"),
          type: "custom" as const,
          minWidth: "6.5rem",
          sortable: true,
          sortAs: "boolean" as const,
          cell: (row: FormRecordRowResponse) => formatCustomerCell(row.respondent.kind),
        }]
      : []),
    ...(isFixedVisible("channel")
      ? [{
          id: "channel",
          header: t("forms:records.columns.channel"),
          type: "custom" as const,
          minWidth: "6.5rem",
          sortable: true,
          cell: (row: FormRecordRowResponse) => formatChannel(row.channel, t),
        }]
      : []),
    ...workflowColumnChoices(t, workflow).filter((choice) => isFixedVisible(choice.id)).map((choice): Column<FormRecordRowResponse> => ({
      id: choice.id, header: choice.label, type: "custom", sortable: choice.id !== "pdf",
      sortAs: choice.id === "state" ? "status" : "boolean", minWidth: "6.5rem",
      cell: (row) => recordWorkflowField(row, choice.id, t),
    })),
    ...(isFixedVisible("companies")
      ? [{
          id: "companies",
          header: t(scope === "own" ? "forms:records.filters.company" : "forms:records.columns.companies"),
          type: "custom" as const,
          minWidth: "9.5rem",
          cell: (row: FormRecordRowResponse) => formatCompaniesCell(row.companies),
        }]
      : []),
    ...visibleRecordQuestionColumns(columns, columnDiff).map((col): Column<FormRecordRowResponse> => ({
      id: col.key,
      header: columnHeaderLabel(col),
      type: "custom",
      minWidth: col.type === "LongText"
        ? "14rem"
        : col.type === "Number" || col.type === "Calculation" || col.type === "Date" || col.type === "YesNo"
          ? "8rem"
          : "10rem",
      sortable: isRecordColumnSortable(col),
      sortAs: columnSortKind(col),
      className: !col.catalogField && (col.type === "Number" || col.type === "Calculation") ? "text-right tabular-nums" : undefined,
      cell: (row) => {
        const value = row.values[col.fieldId];
        const text = formatRecordCell(row, col, format, t);
        if (!value || !("files" in value) || value.files.length === 0) return text;
        if (col.type === "Photo") {
          return <RecordPhotos compact files={value.files}
            location={{ formId, scopeKey, recordId: row.id, submittedAtUtc: row.submittedAtUtc }} />;
        }
        return <span className="inline-flex items-center gap-2"><DocumentIcon aria-hidden="true" className="size-4 text-[var(--t2)]" />{text}</span>;
      },
    })),
  ];
}

/**
 * Lo que ofrece «Ordenar por» en la planilla de respuestas: las columnas de la tabla y también las que ordenan y no se ven,
 * las ocultas en «Columnas» (fijas o preguntas) y, si es el orden activo, «Es cliente» sin clientes en la página (206). Así
 * el orden activo siempre se puede leer y cambiar.
 */
export function formRecordSortColumns(input: {
  readonly tableColumns: readonly Column<FormRecordRowResponse>[];
  readonly columns: readonly FormRecordColumnResponse[];
  readonly sort: string;
  readonly workflow?: WorkflowColumns;
  readonly t: TFunction;
}): SortableColumn[] {
  const { tableColumns, columns, sort, workflow, t } = input;
  const activeSortField = sort.replace(/^-/, "");
  const hidden: SortableColumn[] = [
    { id: "submittedAtUtc", header: t("forms:records.columns.submittedAtUtc"), type: "dateTime", sortable: true },
    ...(activeSortField === "respondentKind"
      ? [{ id: "respondentKind", header: t("forms:records.columns.respondentKind"), type: "custom", sortable: true, sortAs: "boolean" as const }]
      : []),
    { id: "channel", header: t("forms:records.columns.channel"), type: "custom", sortable: true },
    ...workflowColumnChoices(t, workflow).filter(({ id }) => id !== "pdf")
      .map(({ id, label }): SortableColumn => ({ id, header: label, type: "custom", sortable: true, sortAs: id === "state" ? "status" : "boolean" })),
    ...columns
      .filter(isRecordColumnSortable)
      .map((col) => ({ id: col.key, header: columnHeaderLabel(col), type: "custom", sortable: true, sortAs: columnSortKind(col) })),
  ];
  return [...tableColumns, ...hidden.filter((col) => !tableColumns.some((shown) => shown.id === col.id))];
}

/**
 * La tarjeta de una respuesta en el teléfono (M-FRM-Respuestas), que abre su pantalla completa: Recibida, Cargó, «Es
 * cliente» o Empresas, y las preguntas visibles que corresponden al tipo de planilla.
 */
export function formRecordPhoneRow(row: FormRecordRowResponse, input: {
  readonly formId: string;
  readonly scope?: FormRecordScope;
  readonly currentSearch: string;
  readonly questions: readonly FormRecordColumnResponse[];
  readonly showChannel: boolean;
  readonly workflow?: WorkflowColumns;
  readonly columnDiff?: readonly string[];
  readonly format: FormatState;
  readonly t: TFunction;
}): ReactNode {
  const { formId, scope, currentSearch, questions, showChannel, workflow, columnDiff = [], format, t } = input;
  const fields: ListCardField[] = [
    { label: t("forms:records.columns.submittedAtUtc"), value: <DateText value={row.submittedAtUtc} kind="dateTime" /> },
    ...(scope === "own" ? [] : [{ label: t("forms:records.columns.respondent"), value: formatRespondentCell(row.respondent, t) }]),
    row.respondent.kind === "Contact" && scope !== "own"
      ? { label: t("forms:records.columns.respondentKind"), value: formatCustomerCell("Contact") }
      : { label: t(scope === "own" ? "forms:records.filters.company" : "forms:records.columns.companies"), value: formatCompaniesCell(row.companies) },
    ...(showChannel ? [{ label: t("forms:records.columns.channel"), value: formatChannel(row.channel, t) }] : []),
    ...workflowColumnChoices(t, workflow).filter((choice) => isColumnVisible(choice, columnDiff))
      .map((choice) => ({ label: choice.label, value: recordWorkflowField(row, choice.id, t) })),
    ...questions.map((column) => ({ label: columnHeaderLabel(column), value: formatRecordCell(row, column, format, t) })),
  ];
  return (
    <ListCard
      to={recordFullHref(formId, row.id, currentSearch)}
      state={recordLinkState(row.displayNumber)}
      title={row.displayNumber}
      fields={fields}
    />
  );
}
