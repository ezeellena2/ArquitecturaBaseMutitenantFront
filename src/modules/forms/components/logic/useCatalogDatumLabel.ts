import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { catalogQueryKey, fetchCatalog } from "../../api/catalogs";
import type { FormQuestionDraft } from "../../lib/formDraft";

/** «Producto · Precio vigente»: cómo se llama en la fórmula un campo del catálogo de una pregunta. */
export function useCatalogDatumLabel(source: FormQuestionDraft | undefined, fieldId: string): string {
  const { t } = useTranslation("forms");
  const catalogId = source?.catalogId ?? "";
  const detail = useQuery({
    queryKey: catalogQueryKey(catalogId),
    queryFn: ({ signal }) => fetchCatalog(catalogId, signal),
    enabled: Boolean(catalogId),
    meta: { silent: true },
  });
  const field = detail.data?.fields?.find((candidate) => candidate.id === fieldId);
  return source ? `${source.label} · ${field?.name ?? t("formEditor.calculation.missingDatum")}` : t("formEditor.calculation.missingDatum");
}
