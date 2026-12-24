import type { QueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { Archive, PanelsTopLeft } from "lucide-react";
import { createElement, Fragment, useContext, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { FormatState } from "@/shared/format/useFormat";
import { NumberText } from "@/shared/ui/format/NumberText";
import type { PageTab, PageTabs } from "@/shared/ui/Page";
import { formEntryQueryRoot } from "../api/entry";
import { formsDefinitionsQueryRoot } from "../api/forms";
import { formRecordsByFormQueryRoot, type FormRecordScope } from "../api/records";
import type {
  FormDashboardResponse,
  FormOverviewResponse,
  FormRecordColumnsResponse,
  FormRecordFacetsResponse,
  FormRecordFiltersRequest,
  FormSummaryResponse,
  PagedFormEntries,
  PagedResultOfFormRecordRowResponse,
} from "../api/types";
import { FormRecordScopeContext } from "../hooks/formRecordScope";
import { formDashboardPath, formRecordsPath, formRulesPath, formsPath, formSuggestionsPath } from "../registration";

export type FormTabKey = "records" | "dashboard" | "design" | "rules" | "suggestions";

export interface FormTabsAccess {
  readonly canReadForms?: boolean;
  readonly canReadRecords?: boolean;
  readonly canReadDashboard?: boolean;
  readonly canManageRules?: boolean;
  readonly canManageSuggestions?: boolean;
  readonly suggestionsDisabledReason?: string;
  readonly hasPublishedVersion?: boolean;
  readonly recordCount?: number | null;
}

export interface FormTabSlots {
  readonly records?: ReactNode;
  readonly dashboard?: ReactNode;
  readonly design?: ReactNode;
  readonly rules?: ReactNode;
  readonly suggestions?: ReactNode;
}

/** La portada que comparten las pestañas de un formulario y cada una de sus respuestas. */
export const formCover = { leading: createElement(PanelsTopLeft, { className: "size-5" }) };
const deactivatedCover = { leading: createElement(Archive, { className: "size-5" }) };
export const formCoverOf = (deactivated: boolean) => deactivated ? deactivatedCover : formCover;

/** Todo en el resumen, y no el estado aparte: el estado no se achica y a 768 dejaba la cantidad de a una letra por renglón. */
function RecordBandSummary({ status, deactivated, count }: { status?: string; deactivated: boolean; count?: string }) {
  const { t } = useTranslation("forms");
  const own = useContext(FormRecordScopeContext) === "own";
  const parts = [own ? t("records.ownResponses") : null, own && !deactivated ? null : status, count].filter(Boolean);
  return createElement(Fragment, null, ...parts.map((part, index) => createElement(Fragment, { key: index }, index > 0 ? " · " : null,
    createElement("span", part === count ? { className: "whitespace-nowrap" } : null, part))));
}

/**
 * La banda de «Respuestas», «Por aprobar» y «Tablero»: la versión publicada, o la baja con la versión del historial, y cuántas
 * respuestas hay. Quien lee solo lo suyo ve «Mis respuestas» en lugar de la versión publicada.
 */
export function formRecordHeader(
  t: TFunction,
  format: FormatState,
  columns: FormRecordColumnsResponse | undefined,
  count: string | undefined,
) {
  const n = columns?.activeVersionNumber == null ? undefined : format.formatInteger(columns.activeVersionNumber);
  const status = n === undefined ? undefined
    : t(columns?.deactivatedAtUtc ? "forms:forms.status.deactivatedVersion" : "forms:records.bandStatus", { n });
  const deactivated = Boolean(columns?.deactivatedAtUtc);
  return {
    cover: formCoverOf(deactivated),
    summary: status || count ? createElement(RecordBandSummary, { status, deactivated, count }) : undefined,
  };
}

/** Ruta de cada pestaña de un formulario guardado (E15 F2). */
export function formTabPath(formId: string, tab: FormTabKey): string {
  switch (tab) {
    case "records":
      return formRecordsPath(formId);
    case "dashboard":
      return formDashboardPath(formId);
    case "design":
      return `${formsPath}/${encodeURIComponent(formId)}`;
    case "rules":
      return formRulesPath(formId);
    case "suggestions":
      return formSuggestionsPath(formId);
  }
}

function isEmptyRecordFilters(filters: FormRecordFiltersRequest | null | undefined): boolean {
  if (!filters) return true;
  return (
    !filters.search &&
    !filters.companies?.length &&
    !filters.respondents?.length &&
    !filters.versions?.length &&
    !filters.channel?.length &&
    !filters.state?.length &&
    filters.unresolvedActions == null &&
    !filters.received &&
    !filters.conditions?.length
  );
}

/** Nombre y cantidad de respuestas ya leídos en caché de listados o consultas sin filtro del mismo formulario. */
export function cachedFormSummary(
  queryClient: QueryClient,
  id: string,
  scope?: FormRecordScope,
): { name?: string; recordCount?: number | null } {
  if (scope === "own") {
    for (const [, page] of queryClient.getQueriesData<PagedFormEntries>({ queryKey: [...formEntryQueryRoot, "list"] })) {
      const match = page?.items.find((item) => item.id === id);
      if (match) return { name: match.name, recordCount: match.ownCount };
    }
    return {};
  }
  let name: string | undefined;
  let recordCount: number | null | undefined;

  for (const [, page] of queryClient.getQueriesData<{ items?: readonly FormSummaryResponse[] }>({
    queryKey: [...formsDefinitionsQueryRoot, "list"],
  })) {
    const match = page?.items?.find((item) => item.id === id);
    if (match) {
      name ??= match.name;
      if (match.recordCount != null) recordCount ??= match.recordCount;
    }
  }

  for (const [, page] of queryClient.getQueriesData<{ items?: readonly FormOverviewResponse[] }>({
    queryKey: [...formsDefinitionsQueryRoot, "overview"],
  })) {
    const match = page?.items?.find((item) => item.id === id);
    if (match) {
      name ??= match.name;
      recordCount ??= match.recordCount;
    }
  }

  if (recordCount == null) {
    for (const [key, data] of queryClient.getQueriesData<
      FormRecordFacetsResponse | PagedResultOfFormRecordRowResponse | FormDashboardResponse
    >({ queryKey: formRecordsByFormQueryRoot(id) })) {
      const kind = key[3];
      const req = key[4] as { filters?: FormRecordFiltersRequest | null } | undefined;
      if (!data || !isEmptyRecordFilters(req?.filters)) continue;
      if (kind === "facets" && "total" in data) {
        recordCount = data.total;
        break;
      }
      if (kind === "search" && "totalCount" in data) {
        recordCount = data.totalCount;
        break;
      }
      if (kind === "dashboard" && "total" in data) {
        recordCount = data.total;
        break;
      }
    }
  }

  return { name, recordCount };
}

/**
 * Las pestañas de un formulario guardado, armadas exclusivamente para `Page tabs` (E14 F2 y E15 F2, decisiones 79 y 193):
 * «Respuestas» (con su cantidad) y «Tablero» van antes de «Diseño» cuando hay `formrecords.read` y versión publicada;
 * «Diseño» requiere `forms.read`. Con una sola pestaña visible, `Page` dibuja el contenido sin barra; desde dos, aparece.
 */
export function createFormTabItems(
  t: TFunction,
  slots: FormTabSlots,
  access: FormTabsAccess = {},
): PageTab[] {
  const showRecords = Boolean(access.canReadRecords && access.hasPublishedVersion);
  const showDesign = access.canReadForms ?? true;
  const items: PageTab[] = [];

  if (showRecords) {
    items.push({
      value: "records",
      label: t("forms:form.tabs.records"),
      count: access.recordCount != null ? createElement(NumberText, { value: access.recordCount }) : undefined,
      content: slots.records ?? null,
    });
    if (access.canReadDashboard !== false) {
      items.push({
        value: "dashboard",
        label: t("forms:form.tabs.dashboard"),
        content: slots.dashboard ?? null,
      });
    }
  }

  if (showDesign) {
    items.push({
      value: "design",
      label: t("forms:form.tabs.design"),
      content: slots.design ?? null,
    });
  }

  if (access.canManageRules) items.push({ value: "rules", label: t("forms:form.tabs.rules"), content: slots.rules ?? null });
  if (access.canManageSuggestions) items.push({ value: "suggestions", label: t("forms:form.tabs.suggestions"), content: slots.suggestions ?? null,
    disabledReason: access.suggestionsDisabledReason });

  return items;
}

export function createFormTabs(
  t: TFunction,
  value: FormTabKey,
  onValueChange: (value: FormTabKey) => void,
  slots: FormTabSlots,
  access: FormTabsAccess = {},
): PageTabs {
  return {
    label: t("forms:form.tabsLabel"),
    value,
    onValueChange: (next) => onValueChange(next as FormTabKey),
    items: createFormTabItems(t, slots, access),
  };
}
