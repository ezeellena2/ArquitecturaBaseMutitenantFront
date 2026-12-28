import { Box, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AssistantModelListQuery, AssistantModelPriceResponse } from "@/modules/assistant/api/types";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { CompactIdentity, ListCard } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { MoneyText } from "@/shared/ui/format/MoneyText";
import { Pagination } from "@/shared/ui/Pagination";
import { Section } from "@/shared/ui/Section";
import { StatusDot } from "@/shared/ui/StatusDot";
import type { AssistantScope } from "../api/assistant";
import { assistantModelsKey, fetchAssistantModels } from "../api/models";

const filterKeys = ["active"] as const;
/// El catálogo vive en `?tab=catalog` de la configuración: su búsqueda, su filtro y su página van con prefijo para no pisar
/// `tab` ni los de otra lista de la misma pantalla.
const urlPrefix = "modelos.";

/// Un valor escrito a mano en la dirección que no es un estado no filtra.
const activeFilter = (value: string | undefined) => value === "true" ? true : value === "false" ? false : undefined;

/// «Agregar modelo»: el mismo botón en la banda de la pantalla o en el encabezado de la lista.
export function AddModelButton({ onAdd }: { onAdd: (trigger: HTMLElement) => void }) {
  const { t } = useTranslation("assistant");
  return <Button type="button" variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] px-3 text-[var(--marca-tx)] max-md:px-2 max-md:text-xs"
    onClick={(event) => onAdd(event.currentTarget)}><Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} />{t("settings.addModel")}</Button>;
}

/// F062 (V2G-Catalogo y su M-): el catálogo de modelos, con su buscador y el filtro por estado. El nombre abre el modelo.
/// `addInBand` dice que la pantalla ya muestra `AddModelButton` en su banda, también en el teléfono; sin eso, la compu lo
/// muestra en la banda y el teléfono, en el encabezado de la lista.
export function ModelCatalog({ scope, onEdit, onAdd, addInBand = false }: {
  scope: AssistantScope; onEdit: (model: AssistantModelPriceResponse, trigger: HTMLElement | null) => void; onAdd?: (trigger: HTMLElement) => void; addInBand?: boolean;
}) {
  const { t } = useTranslation(["assistant", "common"]);
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const { filters, pagination, result, paginationProps } = usePagedQuery({ filterKeys, prefix: urlPrefix,
    toQuery: (page, values): AssistantModelListQuery => ({ page: page.page, pageSize: page.pageSize, search: page.search,
      active: activeFilter(values.active) }),
    queryKey: (value) => assistantModelsKey(scope, value), queryFn: fetchAssistantModels, meta: { silent: true },
  });
  const active = activeFilter(filters.values.active);
  const rows = result.data?.items ?? [];
  const search = pagination.search ?? "";
  const filtered = search.trim() !== "" || active !== undefined;

  const state = (model: AssistantModelPriceResponse) => <StatusDot tone={model.isActive ? "success" : "neutral"} label={t(model.isActive ? "assistant:settings.active" : "assistant:settings.inactive")} />;
  const identity = (model: AssistantModelPriceResponse) => <CompactIdentity id={model.id} leading={null} title={model.name}
    label={t("assistant:settings.editNamedModel", { name: model.name })} onOpen={(trigger) => onEdit(model, trigger)} />;
  const columns: Column<AssistantModelPriceResponse>[] = [
    { id: "name", header: t("assistant:settings.name"), type: "custom", cell: identity, mobile: "primary" },
    { id: "providerModelId", header: t("assistant:settings.catalogId"), type: "text", value: (row) => row.providerModelId },
    { id: "inputPricePerMillion", header: t("assistant:settings.catalogInputPrice"), type: "money", precision: "technical-tariff", value: (row) => row.inputPricePerMillion },
    { id: "outputPricePerMillion", header: t("assistant:settings.catalogOutputPrice"), type: "money", precision: "technical-tariff", value: (row) => row.outputPricePerMillion },
    { id: "isActive", header: t("assistant:settings.state"), type: "custom", cell: state },
  ];
  const card = (model: AssistantModelPriceResponse) => <ListCard layout="stacked" title={identity(model)} fields={[
    { label: t("assistant:settings.catalogId"), value: model.providerModelId },
    { label: t("assistant:settings.catalogInputPrice"), value: <MoneyText precision="technical-tariff" value={model.inputPricePerMillion} /> },
    { label: t("assistant:settings.catalogOutputPrice"), value: <MoneyText precision="technical-tariff" value={model.outputPricePerMillion} /> },
    { label: t("assistant:settings.state"), value: state(model) },
  ]} />;
  const empty = filtered ? {
    emptyTitle: t("assistant:settings.noModelMatches"),
    emptyDescription: search.trim() ? t("assistant:settings.noModelMatchesHint") : undefined,
    emptyAction: <Button type="button" variant="outline" onClick={filters.clear}>{t("assistant:settings.clearFilters")}</Button>,
  } : {
    emptyTitle: t("assistant:settings.emptyModels"),
    emptyDescription: onAdd ? t("assistant:settings.emptyModelsHint") : undefined,
  };
  return <div className="max-md:mx-3 max-md:mt-3">
    <Section headingIcon={<Box className="size-4" />} title={t("assistant:settings.models")} tools={phone && onAdd && !addInBand ? <AddModelButton onAdd={onAdd} /> : undefined}>
      <FilterBar phoneTools="compact" className="rounded-none border-0 md:p-4" screen={t("assistant:settings.catalog")}
        label={t("assistant:settings.filterModels")} searchLabel={t("assistant:settings.searchModels")}
        searchValue={search} onSearchChange={pagination.setSearch}
        filters={[{ key: "active", label: t("assistant:settings.modelStateFilter"), menuLabel: t("assistant:settings.modelStateMenu"),
          value: active === undefined ? "" : String(active), active: active !== undefined,
          onChange: (value) => filters.setFilter("active", value === "all" ? undefined : value),
          options: [{ value: "all", label: t("assistant:settings.allModels") }, { value: "true", label: t("assistant:settings.active") }, { value: "false", label: t("assistant:settings.inactive") }] }]}
        clearLabel={rows.length ? t("common:actions.clear") : undefined} onClear={filters.clear} />
      <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(row) => row.id} mobileRow={card} isLoading={result.isPending} isFetching={result.isFetching}
        error={result.isError ? t("assistant:settings.catalogError") : undefined} errorDescription={t("assistant:settings.catalogErrorHint")} failure={result.error}
        onRetry={() => { void result.refetch(); }} {...empty} />
      {paginationProps ? <Pagination {...paginationProps} /> : null}
    </Section>
  </div>;
}
