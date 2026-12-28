/** Catálogo por acceso. Solo el inventario de Plataforma permite comparar accesos sin cambiar de sesión. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { foldText } from "@/shared/lib/text";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { EmptyState } from "@/shared/ui/EmptyState";
import { FilterBar } from "@/shared/ui/FilterBar";
import { FormField } from "@/shared/ui/FormField";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Page } from "@/shared/ui/Page";
import { PageLoading } from "@/shared/ui/PageLoading";
import { Picker } from "@/shared/ui/Picker";
import { Section } from "@/shared/ui/Section";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { homeOf } from "@/tenancy/access";
import { fetchCapabilities } from "../api/capabilities";
import { AssistantCapabilityRow } from "../components/AssistantCapabilityRow";
import { offerPanelExample } from "../lib/panelMemory";

export function AssistantCapabilitiesPage({ me }: ModuleContentProps) {
  return <Catalog me={me} inventory={false} />;
}

export function PlatformAssistantCatalogPage({ me }: ModuleContentProps) {
  return <Catalog me={me} inventory />;
}

function Catalog({ me, inventory }: ModuleContentProps & { inventory: boolean }) {
  const { t, i18n } = useTranslation(["assistant", "common"]);
  const client = useQueryClient();
  const { openModuleSidePanel } = useAppChrome();
  const [all, setAll] = useState(false);
  const [access, setAccess] = useState("platform");
  const [search, setSearch] = useState("");
  const scope = { access: me.access, userId: me.id, tenantId: me.activeTenantId ?? null };
  const canExpand = me.access === "business" && me.effectivePermissions.organization.includes("assistant.configure");
  const view = inventory ? "platform" : canExpand && all ? "organization" : "mine";
  const title = t("capabilities.title");
  const back = { to: homeOf(me.access), label: t("common:home.title") };
  useBreadcrumbLeaf(title);
  const query = useQuery({
    queryKey: ["assistant-capabilities", scope, view, i18n.language, me.effectivePermissions, me.features],
    queryFn: ({ signal }) => fetchCapabilities(scope, view, signal),
    gcTime: 0, meta: { silent: true, blocksView: true },
  });
  if (query.isPending) return <PageLoading />;
  if (query.isError) return <LoadErrorPage screen={title} failure={query.error} back={back} onRetry={() => { void query.refetch(); }} />;
  const selected = inventory ? access : me.access;
  const term = foldText(search.trim());
  const areas = query.data.areas.filter((area) => area.access === selected).map((area) => ({
    ...area, items: area.items.filter((item) => [area.area, item.example, item.description, view === "mine" ? "" : item.permission]
      .some((part) => part && foldText(part).includes(term))),
  })).filter((area) => area.items.length > 0);
  const choose = view === "mine" && openModuleSidePanel ? (example: string) => {
    offerPanelExample(client, scope, example);
    openModuleSidePanel();
  } : undefined;
  return <Page title={title} phoneBody="gray" phoneSubtitle={inventory ? t("common:navigation.platform") : t("title")} backTo={back}
    cover={{ leading: <Sparkles className="size-5" /> }} summary={inventory ? t("capabilities.inventory") : view === "mine" ? t("capabilities.hint") : t("capabilities.organizationHint")}>
    <div className="flex min-w-0 flex-col gap-3.5 max-md:mx-3 max-md:mt-3">
      {inventory ? <div className="md:w-75"><FormField label={t("capabilities.access")}>
        <Picker value={access} onChange={setAccess} options={[
          { value: "platform", label: t("common:navigation.platform") },
          { value: "business", label: t("capabilities.business") },
          { value: "consumer", label: t("capabilities.consumer") },
        ]} />
      </FormField></div> : canExpand ? <SegmentedControl aria-label={t("capabilities.scope")} options={[
        { key: "mine", pressed: !all, label: t("capabilities.mine"), onSelect: () => setAll(false) },
        { key: "organization", pressed: all, label: t("capabilities.all"), onSelect: () => setAll(true) },
      ]} /> : null}
      <div className="max-md:-mx-3 max-md:-mt-3">
        <FilterBar label={t("capabilities.search")} searchLabel={t("capabilities.placeholder")} searchValue={search}
          onSearchChange={setSearch} filters={[]} onClear={() => setSearch("")} phoneTools="inline" />
      </div>
      {!areas.length && <div role="status"><EmptyState title={t(term ? "capabilities.noMatches" : "capabilities.empty")} /></div>}
      {areas.map((area) => <Section key={area.area} title={area.area}>
        <div className="divide-y divide-[var(--borde)]">
          {area.items.map((item) => <AssistantCapabilityRow key={`${item.kind}:${item.key}:${item.version}`}
            item={item} term={term} expanded={view !== "mine"} onChoose={choose} />)}
        </div>
      </Section>)}
    </div>
  </Page>;
}
