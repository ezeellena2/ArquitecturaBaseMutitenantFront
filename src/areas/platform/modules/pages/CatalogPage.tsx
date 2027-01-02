// Catálogo de módulos instalados. Cambiar la oferta no edita las habilitaciones de las organizaciones.
import { validationConstraints } from "@/shared/api/generated/validation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Clock, Contact, FileText, Inbox, Library, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { usePermissions } from "@/auth/usePermissions";
import { actionErrorMessage, isConcurrencyConflict } from "@/shared/api/errorMessage";
import { useRecentAuthenticationPurpose } from "@/shared/api/recentAuthentication";
import type { PlatformModuleResponse as Offer } from "@/shared/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { ModuleIcon } from "@/shared/modules/ModuleIcon";
import { ReasonDialog } from "@/shared/platform/ReasonDialog";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Banner } from "@/shared/ui/Banner";
import type { Column } from "@/shared/ui/DataTable";
import { PagedTable } from "@/shared/ui/PagedTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { GridIcon, type IconComponent } from "@/shared/ui/icons";
import { Page } from "@/shared/ui/Page";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { RowActions } from "@/shared/ui/RowActions";
import { toastSuccess } from "@/shared/ui/sonner";
import { StatusDot } from "@/shared/ui/StatusDot";
import { Surface } from "@/shared/ui/Surface";
import { fetchPlatformModules, moduleCatalogQueryKey, platformModulesQueryRoot, updateModuleOffer } from "../api/modules";

type Edit = { row: Offer; trigger: HTMLElement | null };

function useUsage() {
  const { t } = useTranslation("modules");
  const format = useFormat();
  return (count: number) => t("catalog.usage", { count, total: format.formatInteger(count) });
}

function EditOffer({ row, trigger, close }: Edit & { close: () => void }) {
  const { t } = useTranslation(["modules", "common"]);
  const client = useQueryClient();
  const format = useFormat();
  const usage = useUsage();
  const module = row.name;
  useRecentAuthenticationPurpose(t("catalog.proof", { module }));
  return <ReasonDialog reasonMaxLength={validationConstraints.UpdateModuleOfferHttpRequest.reason.maxLength} title={t("catalog.offer", { module })} description={t("catalog.used", { usage: usage(row.organizationsOn) })}
    checkbox={{ label: t("catalog.offered"), initial: row.offered, help: t("catalog.help"), notice: (checked) =>
      !checked && row.offered ? <Banner tone="warning">
        {t("catalog.retire", { usage: usage(row.organizationsOn) })} {row.pendingRequests ?
          t("catalog.waiting", { count: row.pendingRequests, total: format.formatInteger(row.pendingRequests) }) : null}
      </Banner> : <Banner>{t("catalog.privateReason")}</Banner> }}
    confirmLabel={t("common:actions.save")} pendingLabel={t("common:states.saving")} queryRoot={platformModulesQueryRoot}
    returnFocusTo={trigger} onClose={close} phoneCloseButton
    errorMessage={(error) => isConcurrencyConflict(error) ? t("catalog.changed") : actionErrorMessage(error, t)}
    mutationFn={({ checked, reason }) => updateModuleOffer(row.key, { offered: checked!, reason, version: row.version })}
    onSuccess={async () => {
      toastSuccess(t("catalog.saved", { module }));
      await client.invalidateQueries({ queryKey: platformModulesQueryRoot });
    }} />;
}

const label = (Icon: IconComponent, text: string) =>
  <span className="inline-flex items-center gap-2"><Icon aria-hidden="true" className="size-4 shrink-0" />{text}</span>;

function OfferDetail({ row }: { row: Offer }) {
  const { t } = useTranslation(["modules", "common"]);
  const format = useFormat();
  const usage = useUsage();
  const change = row.lastChange;
  return <>
    <div className="flex items-center gap-3"><ModuleIcon id={row.key} large /><strong className="wrap-anywhere">{row.name}</strong></div>
    <DetailGrid layout="summary" items={[
      { key: "offer", label: label(Library, t("catalog.offered")), value: t(row.offered ? "catalog.yes" : "catalog.no") },
      { key: "usage", label: label(Building2, t("catalog.use")), value: usage(row.organizationsOn) },
      { key: "pending", label: label(Inbox, t("catalog.pending")), value: format.formatInteger(row.pendingRequests) },
      { key: "change", label: label(Clock, t("catalog.last")), value: change ?
        [format.formatDate(change.atUtc), change.by.name].filter(Boolean).join(" · ") : format.formatEmpty() },
      { key: "reason", label: label(FileText, t("common:reasonDialog.reason")), value: change?.reason ?? format.formatEmpty() },
    ]} />
    {!row.offered ? <Banner>{t("catalog.closed")}</Banner> : null}
  </>;
}

export function CatalogPage() {
  const { t } = useTranslation(["modules", "common"]);
  const format = useFormat();
  const usage = useUsage();
  const { canPlatform } = usePermissions();
  const navigate = useNavigate();
  const manage = canPlatform("platform.modules.manage");
  const catalog = useQuery({ queryKey: moduleCatalogQueryKey, queryFn: ({ signal }) => fetchPlatformModules(signal),
    meta: { silent: true, blocksView: true } });
  const { selection, open, close } = useQuickDetail("platform.modules", catalog.isFetching);
  const [edit, setEdit] = useState<Edit>();
  const rows = catalog.isSuccess ? catalog.data : [];
  if (edit && (!manage || !rows.some((row) => row.key === edit.row.key))) setEdit(undefined);
  const identity = (row: Offer) => <CompactIdentity id={row.key} leading={<ModuleIcon id={row.key} />} title={row.name}
    label={t("open", { name: row.name })} onOpen={(trigger) => open(row.key, trigger, rows.indexOf(row))}
    mark={row.offered ? <StatusDot tone="success" label={<span className="sr-only">{t("catalog.offered")}</span>} /> : null}
    status={<>
      {!row.offered ? <StatusDot tone="neutral" label={t("catalog.notOffered")} /> : null}
      {row.pendingRequests ? <StatusDot tone="pending" label={t("catalog.requests", { count: row.pendingRequests,
        total: format.formatInteger(row.pendingRequests) })} /> : null}
    </>} />;
  const actions = (row: Offer) => manage ? <RowActions label={t("actions.menu", { module: row.name })} title={row.name} actions={[
    { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: Contact,
      onSelect: (trigger) => open(row.key, trigger, rows.indexOf(row)) },
    { label: t("inbox.view"), accessibleName: t("inbox.view"), icon: Inbox, hidden: !row.pendingRequests,
      onSelect: () => navigate("/plataforma/modulos/pedidos?status=Pending&key=" + encodeURIComponent(row.key)) },
    { label: t("catalog.edit"), accessibleName: t("catalog.edit"), icon: SlidersHorizontal,
      onSelect: (trigger) => setEdit({ row, trigger }) },
  ]} /> : null;
  const columns: Column<Offer>[] = [
    { id: "module", header: t("module"), type: "custom", mobile: "primary", cell: identity },
    { id: "usage", header: t("catalog.use"), type: "custom", className: "w-[30%] text-right",
      cell: (row) => <div className="text-right">{usage(row.organizationsOn)}</div> },
  ];
  if (manage) columns.push({ id: "actions", header: t("actions.header"), type: "actions", cell: actions });
  const offered = rows.filter((row) => row.offered).length;
  return <>
    <Page title={t("catalog.title")} cover={{ leading: <GridIcon className="size-5" /> }} phoneBody="flush"
      summary={rows.length ? [t("catalog.installed", { count: rows.length, total: format.formatInteger(rows.length) }),
        t("catalog.offers", { count: offered, total: format.formatInteger(offered) })].join(" · ") : undefined}>
      <Surface className="overflow-hidden" phoneFlush>
        <PagedTable columns={columns} rows={rows} rowKey={(row) => row.key} openRowKey={selection?.id}
          mobileRow={(row) => <CompactPhoneRow identity={identity(row)} summary={usage(row.organizationsOn)} trailing={actions(row)} />}
          isLoading={catalog.isPending} isFetching={catalog.isFetching} failure={catalog.error}
          error={catalog.isError ? t("catalog.error") : undefined} onRetry={() => void catalog.refetch()} emptyTitle={t("catalog.empty")} />
      </Surface>
    </Page>
    {selection ? <QuickDetail selection={selection} title={t("detail")} onClose={close}
      queryKey={moduleCatalogQueryKey} load={async (signal) => (await fetchPlatformModules(signal)).find((row) => row.key === selection.id)}
      matches={(row) => row.key === selection.id} onMissing={() => catalog.refetch()}>
      {(row) => <OfferDetail row={row} />}
    </QuickDetail> : null}
    {manage && edit ? <EditOffer {...edit} close={() => setEdit(undefined)} /> : null}
  </>;
}
