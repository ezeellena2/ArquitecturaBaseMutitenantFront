import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { Link } from "react-router";
import type { FormatState } from "@/shared/format/useFormat";
import { isColumnVisible, type ColumnChoice } from "@/shared/hooks/useHiddenColumns";
import { ListCard, type ListCardField } from "@/shared/ui/app/ListRow";
import type { Column } from "@/shared/ui/DataTable";
import { DateText } from "@/shared/ui/format/DateText";
import { BooleanText } from "@/shared/ui/format/BooleanText";
import { DocumentIcon } from "@/shared/ui/icons";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { StatusDot, type StatusTone } from "@/shared/ui/StatusDot";
import type { SortableColumn } from "@/shared/ui/tableSort";
import type { FormRecordScope } from "../../api/records";
import type { FormRecordColumnResponse, FormRecordRowResponse, FormRecordState } from "../../api/types";
import { RecordPhotos } from "./RecordFiles";
import { isRecordColumnSortable, quickViewHref, recordFullHref, recordLinkState } from "../../lib/recordFilters";
import {
  columnHeaderLabel,
  columnSortKind,
  formatChannel,
  formatCompaniesCell,
  formatCustomerCell,
  formatRecordCell,
  formatRespondentCell,
} from "../../lib/values";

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
