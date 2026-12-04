import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { countOf } from "@/shared/format/countOf";
import type { FormatState } from "@/shared/format/useFormat";
import { ListCard } from "@/shared/ui/app/ListRow";
import type { Column } from "@/shared/ui/DataTable";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { NumberText } from "@/shared/ui/format/NumberText";
import type { FormCatalogRow, FormLastRecordSummaryResponse, FormOverviewResponse, FormSummaryResponse } from "./api/types";
import { CatalogStatusText, SourceText, ValueTypeText } from "./components/catalog/CatalogCells";
import { FormWhatsAppStatus } from "./components/FormWhatsAppStatus";
import { catalogsPath, formRecordQuickViewPath, formRecordsPath, formsPath } from "./registration";

/** La ficha de un formulario guardado, que abre en «Diseño» (275). */
export const formPath = (id: string) => `${formsPath}/${encodeURIComponent(id)}`;

/** La ficha de un formulario abierta en una pregunta específica («Ir a la pregunta», E14 F7). */
export const formQuestionPath = (formId: string, fieldId: string) =>
  `${formPath(formId)}?question=${encodeURIComponent(fieldId)}`;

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
  { canReadRecords = false }: { canReadRecords?: boolean } = {},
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
    header: t("forms:forms.columns.status"),
    type: "custom",
    sortable: true,
    sortAs: "status",
    cell: (form) => <FormWhatsAppStatus form={form} />,
  };

  if (canReadRecords) {
    return [
      nameColumn,
      statusColumn,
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
    statusColumn,
    {
      id: "updatedAtUtc",
      header: t("forms:forms.columns.updatedAtUtc"),
      type: "dateTime",
      sortable: true,
      value: (form) => form.updatedAtUtc,
    },
  ];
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

/// M-FRM-Formularios y M-FRM-Formularios-15 (263 y 275): tarjeta sin datos unidos con «·» debajo del nombre.
export function formPhoneRow(
  form: FormSummaryResponse,
  t: TFunction,
  { canReadRecords = false }: { canReadRecords?: boolean } = {},
): ReactNode {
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
          {
            label: t("forms:forms.columns.lastRecordAtUtc"),
            value: form.lastRecord ? <DateText value={form.lastRecord.submittedAtUtc} kind="dateTime" /> : <EmptyValue />,
          },
          { label: t("forms:forms.columns.status"), value: <FormWhatsAppStatus form={form} /> },
        ]}
      />
    );
  }

  return <ListCard key={form.id} to={formPath(form.id)} title={form.name} fields={[
    { label: t("forms:forms.columns.questionCount"), value: <NumberText value={form.questionCount} /> },
    { label: t("forms:forms.columns.updatedAtUtc"), value: <DateText value={form.updatedAtUtc} kind="dateTime" /> },
    { label: t("forms:forms.columns.status"), value: <FormWhatsAppStatus form={form} /> },
  ]} />;
}

/// M-FRM-Formularios-15 para quien solo tiene `formrecords.read` (263 y 275): la tarjeta abre «Respuestas», con Respuestas y Recibida.
export function formOverviewPhoneRow(form: FormOverviewResponse, t: TFunction): ReactNode {
  return (
    <ListCard
      key={form.id}
      to={formRecordsPath(form.id)}
      title={form.name}
      fields={[
        { label: t("forms:forms.columns.recordCount"), value: <NumberText value={form.recordCount} /> },
        {
          label: t("forms:forms.columns.lastRecordAtUtc"),
          value: form.lastRecord ? <DateText value={form.lastRecord.submittedAtUtc} kind="dateTime" /> : <EmptyValue />,
        },
      ]}
    />
  );
}

/// Las columnas del listado (FRM-Catalogos-14, E14 F7): todas ordenan en el back (264); «Lo usan» ordena cuando quien mira tiene `forms.read`.
export function createCatalogColumns(
  t: TFunction,
  format: FormatState,
  { canReadForms = false }: { canReadForms?: boolean } = {},
): Column<FormCatalogRow>[] {
  return [
    { id: "name", header: t("forms:catalogs.columns.name"), type: "custom", mobile: "primary", sortable: true, className: "w-[26%]",
      cell: (catalog) => <Link className="font-medium text-[var(--t1)] hover:underline" to={catalogPath(catalog.id)}>{catalog.name}</Link> },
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
            aria-label={t("forms:catalogs.usedByLink", { name: catalog.name })}>
            {t("forms:catalogs.usedBy", countOf(format, catalog.usedByCount))}
          </Link>
        : <EmptyValue />,
    },
    { id: "status", header: t("forms:catalogs.columns.status"), type: "custom", sortable: true, sortAs: "status", cell: (catalog) => <CatalogStatusText catalog={catalog} /> },
  ];
}

/// M-FRM-Catalogos-14 (263 y 285): en el teléfono cada catálogo es una tarjeta con de dónde salen, quién lo usa y el estado.
export function catalogPhoneRow(catalog: FormCatalogRow, t: TFunction, format: FormatState): ReactNode {
  return <ListCard key={catalog.id} to={catalogPath(catalog.id)} title={catalog.name} fields={[
    { label: t("forms:catalogs.columns.source"), value: <SourceText catalog={catalog} /> },
    { label: t("forms:catalogs.columns.usedBy"), value: catalog.usedByCount ? t("forms:catalogs.usedBy", countOf(format, catalog.usedByCount)) : <EmptyValue /> },
    { label: t("forms:catalogs.columns.status"), value: <CatalogStatusText catalog={catalog} /> },
  ]} />;
}
