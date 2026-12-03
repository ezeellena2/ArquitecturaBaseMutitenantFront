import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { ListRow } from "@/shared/ui/app/ListRow";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { Pagination } from "@/shared/ui/Pagination";
import { Section } from "@/shared/ui/Section";
import { catalogUsedByQueryKey, fetchCatalogUsedBy, type CatalogUsedByQuery } from "../../api/forms";
import type { FormCatalogUsedByRow } from "../../api/types";
import { formPath } from "../../columns";

const usedByFilterKeys = [] as const;

/**
 * Sección «Lo usan» de la ficha de un catálogo guardado (FRM-Catalogo-14 y M-FRM-Catalogo-14, E14 F7): solo cuando quien mira
 * tiene `forms.read`. Sin cantidad en el encabezado de la sección (§1), ordena desde su encabezado «Formulario» (285) y pagina con
 * su propio prefijo `usedBy.` para no mezclarse con la lista de opciones.
 */
export function CatalogUsedBySection({ catalogId }: { catalogId: string }) {
  const { t } = useTranslation(["forms", "common"]);
  const { hash } = useLocation();
  const sectionRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (hash === "#lo-usan") {
      sectionRef.current?.scrollIntoView?.({ block: "start" });
    }
  }, [hash]);

  const { pagination, result: usedBy, paginationProps } = usePagedQuery({
    filterKeys: usedByFilterKeys,
    defaultSort: "name",
    prefix: "usedBy.",
    toQuery: (page): CatalogUsedByQuery => page,
    queryKey: (query) => catalogUsedByQueryKey(catalogId, query),
    queryFn: (query) => fetchCatalogUsedBy(catalogId, query),
    meta: { silent: true },
  });

  const rows = usedBy.data?.items ?? [];
  const columns: Column<FormCatalogUsedByRow>[] = [
    {
      id: "name",
      header: t("forms:catalog.usedBy.formColumn"),
      type: "custom",
      mobile: "primary",
      sortable: true,
      cell: (row) => (
        <Link className="font-medium text-[var(--t1)] hover:underline" to={formPath(row.formId)}>
          {row.name}
        </Link>
      ),
    },
  ];

  const isEmpty = !usedBy.isPending && !usedBy.error && rows.length === 0;

  return (
    <div id="lo-usan" ref={sectionRef}>
      <Section title={t("forms:catalog.usedBy.section")} phone="inset">
        {isEmpty ? (
          <p className="px-4 py-6 text-center text-[0.8125rem] text-[var(--t2)] max-md:text-[0.875rem]">
            {t("forms:catalog.usedBy.empty")}
          </p>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={rows}
              rowKey={(row) => row.formId}
              sort={pagination.sort}
              onSortChange={pagination.setSort}
              mobileRow={(row) => <ListRow key={row.formId} to={formPath(row.formId)} title={row.name} className="last:after:hidden" />}
              isLoading={usedBy.isPending}
              isFetching={usedBy.isFetching}
              error={usedBy.error ? t("forms:catalog.usedBy.loadError") : undefined}
              errorDescription={usedBy.error ? apiErrorMessage(usedBy.error, t) : undefined}
              failure={usedBy.error}
              onRetry={() => {
                void usedBy.refetch();
              }}
              emptyTitle={t("forms:catalog.usedBy.empty")}
            />
            {paginationProps && paginationProps.totalCount > 0 ? (
              <Pagination {...paginationProps} label={t("forms:catalog.usedBy.paginationLabel")} />
            ) : null}
          </>
        )}
      </Section>
    </div>
  );
}
