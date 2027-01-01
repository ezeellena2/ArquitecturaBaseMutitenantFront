import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { organizationReload } from "@/shared/api/organizationAvailability";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { toastError } from "@/shared/ui/sonner";
import {
  facetResourceOptions,
  fetchFormRecordColumns,
  fetchFormRecordFacets,
  formRecordColumnsQueryKey,
  formRecordFacetsQueryKey,
  formRecordsSearchQueryKey,
  searchFormRecords,
} from "../api/records";
import type {
  FormRecordColumnResponse,
  FormRecordFacetsRequest,
  PagedResultOfFormRecordRowResponse,
  SearchFormRecordsRequest,
} from "../api/types";
import { filterableQuestionColumns, toApiRecordSort } from "../lib/recordFilters";
import { FormRecordScopeContext } from "./formRecordScope";
import { useFormRecordsForbidden } from "./useFormRecordsForbidden";
import type { FormRecordViewState } from "./useFormRecordViewState";

const emptyColumns: readonly FormRecordColumnResponse[] = [];

export interface FormRecordsDataInput {
  readonly scopeKey: string;
  readonly formId: string;
  readonly view: FormRecordViewState;
  /** La planilla pide su página; el tablero, que lee el suyo, no. */
  readonly activeTab: "records" | "dashboard";
  /** Con «Filtros» abierto se piden también las facetas de «Cargó» y de las preguntas de opciones. */
  readonly filtersMenuOpen: boolean;
  readonly activeFacet?: string;
  readonly companyOptionsOpen: boolean;
}

/**
 * Lo que leen «Respuestas» y «Tablero» de un formulario (E15): las columnas, el total sin filtros, las facetas de «Empresa» y
 * «Filtros» (las mismas en las dos pestañas) y la página de la planilla, con los filtros solo en el cuerpo de los pedidos.
 * - Un 403 de cualquiera retira todo (`useFormRecordsForbidden`).
 * - Si la página pedida quedó fuera de rango al cambiar el total, salta a la última.
 * - FRM-Respuestas s12: si falla una relectura teniendo filas, conserva las de antes y avisa con «Reintentar». También si
 *   falla una página, un filtro o un orden nuevos: keepPreviousData sostiene las de antes solo mientras espera, así que
 *   quedan las últimas que llegaron (`previousPage`). Se recuerda qué pedido fue, no sus filas: se leen de la caché, donde
 *   las alcanzan la relectura y la purga de un 403.
 */
export function useFormRecordsData({ scopeKey, formId, view, activeTab, filtersMenuOpen, companyOptionsOpen, activeFacet }: FormRecordsDataInput) {
  const scope = useContext(FormRecordScopeContext);
  const { t } = useTranslation(["forms", "common"]);
  const queryClient = useQueryClient();

  const columnsQuery = useQuery({
    queryKey: formRecordColumnsQueryKey(formId, scope),
    queryFn: ({ signal }) => fetchFormRecordColumns(formId, signal, scope),
    enabled: Boolean(formId),
    meta: { silent: true, blocksView: true },
  });
  const dynamicColumns = columnsQuery.data?.columns ?? emptyColumns;
  const activeVersionNumber = columnsQuery.data?.activeVersionNumber ?? null;
  const showChannel = Boolean(columnsQuery.data && "canLoad" in columnsQuery.data);
  const published = Boolean(formId) && activeVersionNumber != null;

  const facetsTotalQuery = useQuery({
    queryKey: formRecordFacetsQueryKey(formId, { dimensions: [] }, scope),
    queryFn: ({ signal }) => fetchFormRecordFacets(formId, { dimensions: [] }, signal, scope),
    enabled: published,
    meta: { silent: true },
  });

  const visibleFacetDimensions = useMemo(() => {
    if (!filtersMenuOpen) return ["company"];
    const choiceKeys = filterableQuestionColumns(dynamicColumns)
      .filter((col) => col.type === "Choice" || col.type === "MultiChoice")
      .map((col) => `field:${col.fieldId}`);
    const base = ["company", ...(scope === "own" ? [] : ["respondent"]), ...(showChannel ? ["channel"] : [])];
    // Las preguntas retiradas de muchas versiones pueden superar el contrato. Ninguna se elimina del menú.
    if (base.length + choiceKeys.length <= validationConstraints.FormRecordFacetsHttpRequest.dimensions.maxItems) {
      return [...base, ...choiceKeys];
    }
    return activeFacet && choiceKeys.includes(activeFacet) ? [...base, activeFacet] : base;
  }, [filtersMenuOpen, dynamicColumns, scope, showChannel, activeFacet]);

  const facetsRequest = useMemo<FormRecordFacetsRequest>(
    () => ({ dimensions: visibleFacetDimensions, ...(view.apiFilters ? { filters: view.apiFilters } : {}) }),
    [visibleFacetDimensions, view.apiFilters],
  );
  const facetsQuery = useQuery({
    queryKey: formRecordFacetsQueryKey(formId, facetsRequest, scope),
    queryFn: ({ signal }) => fetchFormRecordFacets(formId, facetsRequest, signal, scope),
    enabled: published,
    placeholderData: keepPreviousData,
    meta: { silent: true },
  });
  const facetsMap = useMemo(
    () => new Map((facetsQuery.data?.dimensions ?? []).map((dim) => [dim.key, dim])),
    [facetsQuery.data],
  );

  // «Empresa» pide sus opciones al servidor si son más que las de la faceta, o si la faceta no llegó.
  const companyFacet = facetsMap.get("company");
  const companyRemote = Boolean(companyFacet?.hasMore) || (facetsQuery.isError && !companyFacet);
  const companyResource = useMemo(() => facetResourceOptions(formId, "company", view.apiFilters, scope), [formId, view.apiFilters, scope]);
  const companyOptions = useResourceOptions(companyResource, published && companyRemote && companyOptionsOpen);

  const apiSort = useMemo(() => toApiRecordSort(view.sort, dynamicColumns), [view.sort, dynamicColumns]);
  const searchRequest = useMemo<SearchFormRecordsRequest>(
    () => ({ page: view.page, pageSize: view.pageSize, ...apiSort, ...(view.apiFilters ? { filters: view.apiFilters } : {}) }),
    [view.page, view.pageSize, apiSort, view.apiFilters],
  );
  const searchQuery = useQuery({
    queryKey: formRecordsSearchQueryKey(formId, searchRequest, scope),
    queryFn: ({ signal }) => searchFormRecords(formId, searchRequest, signal, scope),
    enabled: published && activeTab === "records",
    placeholderData: keepPreviousData,
    meta: { silent: true, blocksView: true },
  });

  const forbiddenError = useFormRecordsForbidden(
    scopeKey,
    formId,
    [columnsQuery.error, searchQuery.error, facetsQuery.error, facetsTotalQuery.error, companyOptions.error],
  );

  const settledPage = searchQuery.isPlaceholderData ? undefined : searchQuery.data;
  const settledCount = settledPage?.items.length;
  const settledTotal = settledPage?.totalCount;
  const { page, pageSize, setPage } = view;
  useEffect(() => {
    if (settledCount !== 0 || settledTotal === undefined || settledTotal === 0) return;
    const lastPage = Math.max(1, Math.ceil(settledTotal / pageSize));
    if (lastPage !== page) setPage(lastPage);
  }, [settledCount, settledTotal, page, pageSize, setPage]);

  const [lastSettledRequest, setLastSettledRequest] = useState<SearchFormRecordsRequest>();
  if (settledPage && lastSettledRequest !== searchRequest) setLastSettledRequest(searchRequest);
  const previousPage = searchQuery.isError && !searchQuery.data && lastSettledRequest
    ? queryClient.getQueryData<PagedResultOfFormRecordRowResponse>(formRecordsSearchQueryKey(formId, lastSettledRequest, scope))
    : undefined;
  const hasPreviousRows = searchQuery.data !== undefined || previousPage !== undefined;
  const lastNotifiedErrorAt = useRef<number>(0);
  useEffect(() => {
    // La organización en mantenimiento ya la dice la app entera.
    if (!searchQuery.isError || !hasPreviousRows || forbiddenError || organizationReload(searchQuery.error)) return;
    if (searchQuery.errorUpdatedAt === lastNotifiedErrorAt.current) return;
    lastNotifiedErrorAt.current = searchQuery.errorUpdatedAt;
    toastError(t("forms:records.refreshError"), {
      action: {
        label: t("common:actions.retry"),
        onClick: () => {
          void searchQuery.refetch();
        },
      },
    });
  }, [searchQuery.isError, hasPreviousRows, searchQuery.errorUpdatedAt, searchQuery, forbiddenError, t]);

  return {
    columnsQuery,
    dynamicColumns,
    activeVersionNumber,
    facetsTotalQuery,
    facetsQuery,
    facetsMap,
    companyFacet,
    companyRemote,
    companyOptions,
    apiSort,
    searchQuery,
    settledPage,
    previousPage,
    forbiddenError,
  };
}

export type FormRecordsData = ReturnType<typeof useFormRecordsData>;
