import { useTranslation } from "react-i18next";
import type { CatalogFilters } from "../../hooks/useCatalogFilters";
import { CatalogListCard, CatalogListPhone } from "./CatalogPreviewPhone";
import { SamplePicker } from "./SamplePicker";

/**
 * «Así lo ve quien lo recibe» de un catálogo con filtros: solo la pieza «Persona» o «Cliente» (262) arriba y las opciones, que
 * se actualizan solas (§10, sin «Probar»). En la compu, al costado y sin caja, con el teléfono (FRM-Catalogo-Filtros); en el
 * teléfono, adentro de su caja o su diálogo (`bare`), en una tarjeta sin marco (M-FRM-Catalogo-Filtros).
 */
export function FiltersPreview({ filters, bare = false }: { filters: CatalogFilters; bare?: boolean }) {
  const { t } = useTranslation("forms");
  const list = { preview: filters.preview.data, updating: filters.preview.updating, error: filters.preview.error, onRetry: filters.preview.retry };
  // Suelta, adentro de un diálogo o de una caja que ya llevan ese título.
  if (bare) return <div className="flex flex-col gap-3"><SamplePicker filters={filters} /><CatalogListCard {...list} /></div>;
  return <section aria-label={t("forms:catalog.preview.title")} className="flex flex-col gap-3 self-start">
    <h2 className="text-[0.9375rem] font-semibold">{t("forms:catalog.preview.title")}</h2>
    <SamplePicker filters={filters} />
    <CatalogListPhone {...list} />
  </section>;
}
