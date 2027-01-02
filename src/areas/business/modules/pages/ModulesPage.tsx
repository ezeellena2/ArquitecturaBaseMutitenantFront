// Catálogo del núcleo. Cambiar de organización descarta la lista y la ficha aunque coincida la clave del módulo.
import { useQuery } from "@tanstack/react-query";
import { CircleMinus, Contact, Send } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { usePermissions } from "@/auth/usePermissions";
import { contactQueryKey, fetchContact } from "@/shared/api/contact";
import type { OrganizationModuleResponse } from "@/shared/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { CompactPhoneRow } from "@/shared/ui/app/ListRow";
import type { Column } from "@/shared/ui/DataTable";
import { PagedTable } from "@/shared/ui/PagedTable";
import { GridIcon } from "@/shared/ui/icons";
import { Page } from "@/shared/ui/Page";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import { activeOrganization } from "@/tenancy/access";
import { fetchOrganizationModules, organizationModulesQueryKey } from "../api/modules";
import { ModuleDetail, ModuleIdentity, ModuleSummary } from "../ModuleInfo";

import { WithdrawProposal } from "../ModuleProposals";
import { ModuleRequestDialog, type ModuleIntent } from "../ModuleRequestDialog";

export function ModulesPage() {
  const { data: me } = useCurrentUser();
  const { can } = usePermissions();
  const organization = activeOrganization(me);
  if (!me || !organization) return null;
  const scope = JSON.stringify([me.id, organization.id, me.culture, can("modules.manage")]);
  return <ModuleList key={scope} scope={scope} organization={organization.name} hasEmail={!!me.email} manage={can("modules.manage")} />;
}

function ModuleList({ organization, scope, manage, hasEmail }: { organization: string; scope: string; manage: boolean; hasEmail: boolean }) {
  const [intent, setIntent] = useState<ModuleIntent>();
  const { t } = useTranslation("modules");
  const format = useFormat();
  const modules = useQuery({
    queryKey: [...organizationModulesQueryKey(), scope], queryFn: ({ signal }) => fetchOrganizationModules(undefined, signal),
    meta: { silent: true, blocksView: true }, gcTime: 0,
  });
  const contact = useQuery({ queryKey: contactQueryKey, queryFn: ({ signal }) => fetchContact(signal), staleTime: Infinity, meta: { silent: true } });
  const { selection, open, close } = useQuickDetail(scope, modules.isFetching);
  const rows = modules.isSuccess ? modules.data : [];
  const active = rows.filter((row) => row.state === "On");
  const outages = active.filter((row) => !row.available).length;
  const count = t("summary", { organization, active: format.formatInteger(active.length), total: format.formatInteger(rows.length) });
  const summary = !rows.length ? organization : outages ? t("summaryOutages", {
    summary: count, outages: t("outages", { count: outages, total: format.formatInteger(outages) }),
  }) : count;

  const identity = (row: OrganizationModuleResponse) =>
    <ModuleIdentity row={row} open={(trigger) => open(row.key, trigger, rows.indexOf(row))} />;
  const rowActions = (row: OrganizationModuleResponse) => {
    if (!manage || !row.can.length) return null;
    const cancel = row.can.includes("cancelRequest");
    const label = cancel ? t("actions.cancel") : t(row.state === "On" ? "actions.extend" :
      row.state === "Rejected" ? "actions.again" : "actions.request");
    return <RowActions label={t("actions.menu", { module: row.name })} title={row.name} actions={[
      { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: Contact,
        onSelect: (trigger) => open(row.key, trigger, rows.indexOf(row)) },
      { label, accessibleName: label, icon: cancel ? CircleMinus : Send, destructive: cancel,
        onSelect: (trigger) => setIntent({ row, trigger }) },
    ]} />;
  };
  const columns: Column<OrganizationModuleResponse>[] = [
    { id: "name", header: t("module"), type: "custom", mobile: "primary", cell: identity },
    { id: "until", header: t("until"), type: "custom", className: "w-[36%] text-right",
      cell: (row) => <div className="text-right text-[var(--t2)] wrap-anywhere"><ModuleSummary row={row} manage={manage} /></div> },
  ];
  if (manage && rows.some((row) => row.can.length))
    columns.push({ id: "actions", header: t("actions.header"), type: "actions", cell: rowActions });
  const selected = selection && rows.some((row) => row.key === selection.id) ? selection : null;
  if (selection && !selected) close();

  return <>
    <Page title={t("title")} cover={{ leading: <GridIcon className="size-5" /> }} summary={summary} phoneBody="flush">
      <Surface className="overflow-hidden" phoneFlush>
        <PagedTable columns={columns} rows={rows} rowKey={(row) => row.key} openRowKey={selected?.id}
          mobileRow={(row) => <CompactPhoneRow identity={identity(row)} trailing={rowActions(row)} summary={<ModuleSummary row={row} manage={manage} />} />}
          isLoading={modules.isPending} isFetching={modules.isFetching} failure={modules.error}
          error={modules.isError ? t("loadError") : undefined} onRetry={() => void modules.refetch()}
          emptyTitle={t("empty")} emptyDescription={t("emptyHint")} />
        {rows.length ? <p className="border-t border-[var(--borde)] px-4 py-3 text-sm text-[var(--t2)]">
          {t("count", { count: rows.length, total: format.formatInteger(rows.length) })}
        </p> : null}
      </Surface>
      {contact.data?.supportEmail && modules.isSuccess ? <p className="mt-3 px-4 text-sm text-[var(--t2)] wrap-anywhere md:px-0">
        {t("support", { email: contact.data.supportEmail })}
      </p> : null}
    </Page>
    {manage && !intent && modules.isSuccess && !modules.isFetching ?
      <WithdrawProposal rows={rows} organization={organization} hasEmail={hasEmail} /> : null}
    {manage && intent ? <ModuleRequestDialog {...intent} latest={rows.find((row) => row.key === intent.row.key)}
      organization={organization} hasEmail={hasEmail} onClose={() => setIntent(undefined)} onView={() => {
        setIntent(undefined);
        void modules.refetch();
        if (intent.trigger) open(intent.row.key, intent.trigger, rows.findIndex((row) => row.key === intent.row.key));
      }} /> : null}
    {selected ? <QuickDetail selection={selected} title={t("detail")} onClose={close}
      queryKey={organizationModulesQueryKey(selected.id)}
      load={async (signal) => (await fetchOrganizationModules(selected.id, signal)).find((row) => row.key === selected.id)}
      matches={(row) => row.key === selected.id} onMissing={() => modules.refetch()}>
      {(row) => <ModuleDetail row={row} manage={manage} />}
    </QuickDetail> : null}
  </>;
}
