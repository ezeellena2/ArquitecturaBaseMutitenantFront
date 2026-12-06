import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { Picker } from "@/shared/ui/Picker";
import { catalogsQueryRoot, fetchCatalogs, type CatalogsQuery } from "../../api/catalogs";
import type { FormCatalogRow, FormCatalogSourceFilter, FormCatalogStatusFilter, FormPersonDataCatalogRow } from "../../api/types";

/** Un catálogo de la lista: el de `GET /catalogs`, o el de una fuente propia, como `GET /person-data/catalogs` (E16). */
type CatalogComboItem = FormCatalogRow | FormPersonDataCatalogRow;
const isCatalogRow = (item: CatalogComboItem): item is FormCatalogRow => "isActive" in item;

export interface CatalogComboProps {
  value: string | null;
  /** El nombre del elegido, que puede no estar entre los primeros: cerrado se lee igual. */
  valueName: string | null;
  onChange: (catalog: { id: string; name: string; row?: FormCatalogRow }) => void;
  except?: { id: string; reason: string };
  /** Por defecto `"Manual"` (E13, campos de otro catálogo); `null` pide los tres orígenes (E14 F4). */
  source?: FormCatalogSourceFilter | null;
  /** Por defecto `"Active"` (E13); `"All"` trae activos, dados de baja y los que no se pueden usar (E14 F4). */
  status?: FormCatalogStatusFilter;
  /** Parámetros adicionales de consulta (p. ej. `sort`), además del paginado y la búsqueda remota. */
  queryParams?: Pick<CatalogsQuery, "sort">;
  /**
   * De dónde salen los catálogos, si no es `GET /catalogs`. «Datos de las personas» (E16) elige de `GET /person-data/catalogs`,
   * los catálogos a mano activos, que pide `formpersondata.manage` y no `formcatalogs.read`. Con ella no valen `source`,
   * `status` ni `queryParams`, y `onChange` no trae `row`.
   */
  resource?: ResourceOptions<FormPersonDataCatalogRow>;
  disabled?: boolean;
  disabledReason?: string;
  id?: string;
  invalid?: boolean;
  describedBy?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

/**
 * Pieza para elegir un catálogo de la organización (111 y 262):
 * - En campos de catálogo (E13): por defecto `source="Manual"` y `status="Active"`, con `except` apagado.
 * - En preguntas «De un catálogo» (E14 F4): `source={null}` y `status="All"`, ofreciendo los tres orígenes y mostrando
 *   apagados con su motivo los dados de baja (`De baja`) y los que no se pueden usar (`unusableReason`), o apagado entero
 *   cuando falta `formcatalogs.read`.
 * - En «Datos de las personas» (E16): con `resource`, la fuente de un dato, sin pedir `formcatalogs.read`.
 */
export function CatalogCombo({
  value,
  valueName,
  onChange,
  except,
  source = "Manual",
  status = "Active",
  queryParams,
  resource,
  disabled,
  disabledReason,
  id,
  invalid,
  describedBy,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: CatalogComboProps) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const [opened, setOpened] = useState(false);
  const sort = queryParams?.sort;

  const catalogs = useMemo<ResourceOptions<CatalogComboItem>>(
    () => resource ? { ...resource, id: (catalog) => catalog.id } : ({
      queryKeyRoot: [...catalogsQueryRoot, "combo", source ?? "all-sources", status, sort ?? "default-sort"],
      id: (catalog) => catalog.id,
      queryFn: (query, signal) =>
        fetchCatalogs(
          {
            ...query,
            ...(sort ? { sort } : {}),
            ...(source === null ? {} : { source }),
            status,
          },
          signal,
        ),
    }),
    [resource, sort, source, status],
  );

  const query = useResourceOptions(catalogs, opened && !disabled);
  const byId = new Map(query.knownItems.map((catalog) => [catalog.id, catalog]));

  const reasonOf = (catalog: CatalogComboItem): string | undefined => {
    if (catalog.id === except?.id) return except.reason;
    if (!isCatalogRow(catalog)) return undefined;
    if (!catalog.isActive) return format.formatEnum("FormCatalogStatus", "Inactive");
    if (!catalog.usable) {
      return catalog.unusableReason
        ? t("forms:formEditor.catalogQuestion.unusableWithReason", {
            reason: format.formatEnum("FormCatalogUnusableReason", catalog.unusableReason),
          })
        : format.formatEnum("FormCatalogStatus", "Unusable");
    }
    return undefined;
  };

  const options = query.items.map((catalog) => {
    const reason = reasonOf(catalog);
    return {
      value: catalog.id,
      label: catalog.name,
      description:
        reason !== undefined || catalog.optionsCount == null
          ? undefined
          : t("forms:catalog.combo.options", { count: catalog.optionsCount, n: format.formatInteger(catalog.optionsCount) }),
      disabledReason: reason,
    };
  });

  return (
    <Picker
      id={id}
      remote={query.remote}
      options={options}
      value={value}
      disabled={disabled}
      disabledReason={disabledReason}
      selectedOptions={value ? [{ value, label: valueName ?? byId.get(value)?.name ?? "" }] : []}
      placeholder={t("forms:catalog.combo.placeholder")}
      aria-invalid={(invalid ?? ariaInvalid) || undefined}
      aria-describedby={describedBy ?? ariaDescribedBy}
      countLabel={(count) => t("forms:catalog.combo.count", { count, n: format.formatInteger(count) })}
      noMatchesLabel={(search) => t("forms:catalog.combo.noMatches", { search })}
      onOpenChange={(open) => {
        if (open && !disabled) setOpened(true);
      }}
      onChange={(next) => {
        if (next !== value) {
          const picked = byId.get(next);
          onChange({ id: next, name: picked?.name ?? "", row: picked && isCatalogRow(picked) ? picked : undefined });
        }
      }}
    />
  );
}
