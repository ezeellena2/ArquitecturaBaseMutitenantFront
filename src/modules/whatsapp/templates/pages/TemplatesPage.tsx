import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, FileText, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toastSuccess } from "@/shared/ui/sonner";
import { apiErrorMessage, toastActionError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import type { ModuleContentProps } from "@/shared/modules/types";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { ImportantNotice } from "@/shared/ui/ImportantNotice";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions, type RowAction } from "@/shared/ui/RowActions";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { FilterBar } from "@/shared/ui/FilterBar";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { Surface } from "@/shared/ui/Surface";
import type { WhatsAppTemplateGroup, WhatsAppTemplateResponse } from "../../api/types";
import { deleteTemplate, fetchTemplate, fetchTemplatePage, templatesQueryKey, templatesQueryRoot, type TemplateScope, type TemplatesQuery } from "../api/templates";
import { createTemplateColumns, renderTemplateDetail, templatePhoneRow, templateTitle } from "../columns";
import { TemplateDialog } from "../components/TemplateDialog";

type Group = NonNullable<WhatsAppTemplateGroup>;

/// «Para consultas | Del sistema» vive en la URL (`?grupo=sistema`); sin nada, las de consultas.
const groupKeys = ["grupo"] as const;
const systemValue = "sistema";
const groups: readonly Group[] = ["Consultations", "System"];
const groupFrom = (value: string | undefined): Group => value === systemValue ? "System" : "Consultations";

// F026, F032 y F106. El grupo determina qué se puede hacer desde la banda y cada fila.
function TemplatesPage({ scope }: { scope: TemplateScope }) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const format = useFormat();
  const queryClient = useQueryClient();
  const platform = scope === "platform";
  const [creating, setCreating] = useState<{ original?: WhatsAppTemplateResponse; returnFocusTo?: HTMLElement | null } | null>(null);
  const [rejected, setRejected] = useState<WhatsAppTemplateResponse | null>(null);
  const [deleting, setDeleting] = useState<{ template: WhatsAppTemplateResponse; returnFocusTo: HTMLElement | null } | null>(null);
  const { filters, query, pagination, result: list, paginationProps: listPagination } = usePagedQuery({ defaultSort: "name",
    filterKeys: groupKeys,
    toQuery: ({ page, pageSize, sort, search }, values): TemplatesQuery => ({ page, pageSize, sort, search, group: platform ? groupFrom(values.grupo) : undefined }),
    queryKey: (query) => templatesQueryKey(scope, query), queryFn: (query) => fetchTemplatePage(scope, query),
    meta: { silent: true, blocksView: true },
  });
  const group = platform ? groupFrom(filters.values.grupo) : "Consultations";
  const system = group === "System";
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const { selection, open, close } = useQuickDetail(JSON.stringify(["templates", scope, query]), list.isFetching);
  // El resumen de la banda lo trae la lista (CC07 y CC19); en Plataforma, de los dos grupos.
  const shown = list.isPlaceholderData ? undefined : list.data;
  const total = platform && shown?.consultations != null && shown.system != null ? shown.consultations + shown.system : shown?.totalCount;
  const summary = shown && total !== undefined
    ? `${t("whatsapp:templates.summary", { count: total })} · ${t("whatsapp:templates.approved", { count: shown.approved })}`
    : undefined;

  const remove = useMutation({
    mutationFn: (template: WhatsAppTemplateResponse) => deleteTemplate(scope, template.id, template.version),
    onSuccess: async (_result, template) => {
      setDeleting(null);
      toastSuccess(t("whatsapp:templates.messages.deleted", { name: template.name }));
      await queryClient.invalidateQueries({ queryKey: templatesQueryRoot(scope) });
    },
    // La confirmación espera la respuesta y se cierra con ella, sea cual sea («Criterio · Diálogos»).
    onError: (error) => { setDeleting(null); toastActionError(error, t); },
  });

  // Una del sistema no tiene ⋮: es de solo lectura. Las demás se duplican (salvo en revisión) y se borran.
  const actions = (template: WhatsAppTemplateResponse): RowAction[] => template.isSystem ? [] : [
    { label: t("whatsapp:templates.duplicate"), accessibleName: t("whatsapp:templates.duplicate"), icon: Copy, hidden: template.status === "Pending", onSelect: (trigger) => setCreating({ original: template, returnFocusTo: trigger }) },
    { label: t("whatsapp:templates.delete"), accessibleName: t("whatsapp:templates.delete"), icon: Trash2, destructive: true, onSelect: (trigger) => setDeleting({ template, returnFocusTo: trigger }) },
  ];
  const rowActions = (template: WhatsAppTemplateResponse) => system || template.isSystem ? null : <RowActions label={t("whatsapp:templates.rowActions", { name: templateTitle(template) })} title={templateTitle(template)} actions={actions(template)} />;
  const inspect = (template: WhatsAppTemplateResponse, trigger: HTMLElement) => open(template.id, trigger, shown?.items.indexOf(template));
  const columns: Column<WhatsAppTemplateResponse>[] = createTemplateColumns(t, inspect, setRejected, system);
  if (!system) columns.push({ id: "actions", header: t("whatsapp:templates.columns.actions"), type: "actions", cell: rowActions });
  const create = system ? null : <Button type="button" variant="outline"
    className="min-h-11 shrink-0 bg-[var(--superficie)] px-3 text-[var(--marca-tx)] max-md:px-2 max-md:text-xs"
    onClick={() => setCreating({})}>
    {!phone ? <Plus aria-hidden="true" className="size-3.5" /> : null}{t("whatsapp:templates.create")}
  </Button>;
  const Icon = system ? ShieldCheck : FileText;
  const visible = shown?.items.find((template) => template.id === selection?.id);
  if (selection && !visible) close();
  // El estado vigente decide si se puede duplicar. Releer además los totales y el orden en el servidor.
  const reconcile = (template: WhatsAppTemplateResponse, updatedAt: number) => {
    if (!visible || !shown || (template.version === visible.version && template.status === visible.status)) return;
    const key = templatesQueryKey(scope, query);
    const page = queryClient.getQueryState(key);
    if (page?.data !== shown || page.dataUpdatedAt > updatedAt) return;
    queryClient.setQueryData(key, { ...shown, items: shown.items.map((item) => item.id === template.id ? template : item) }, { updatedAt });
    void queryClient.invalidateQueries({ queryKey: key, exact: true });
  };

  return <>
    <Page title={t("whatsapp:templates.title")} phoneBody="gray" summary={system ? t("whatsapp:templates.protected") : summary}
      cover={{ leading: <Icon className="size-5" />, phoneAction: create }} actions={phone ? undefined : create}>
      <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
        <FilterBar phoneTools="compact" className="rounded-none border-0 md:p-4" screen={t("whatsapp:templates.title")}
          searchLabel={t("whatsapp:templates.search")} searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
          label={t("common:filters.title")} clearLabel={t("common:actions.clear")} onClear={filters.clear}
          filters={platform ? [{
            key: "grupo", label: t("whatsapp:templates.view"), menuLabel: t("whatsapp:templates.view"), value: group, active: system,
            options: groups.map((value) => ({ value, label: t(`enums:WhatsAppTemplateGroup.${value}`) })),
            onChange: (value) => { if (value !== group) filters.setFilter("grupo", value === "System" ? systemValue : undefined); },
          }] : []}
          sort={{ columns: [...columns,
            ...(!system ? [{ id: "category", header: t("whatsapp:templates.columns.category"), type: "enum", sortable: true }] : []),
            { id: "updatedAtUtc", header: t("whatsapp:templates.columns.updated"), type: "date", sortable: true }],
            value: pagination.sort, onChange: pagination.setSort }} />
        <DataTable preferList={narrow} columns={columns} rows={shown?.items ?? []} rowKey={(template) => template.id} sort={pagination.sort} onSortChange={pagination.setSort}
          mobileRow={(template) => templatePhoneRow(template, t, setRejected, rowActions(template), inspect)}
          isLoading={list.isPending || list.isPlaceholderData} isFetching={list.isFetching}
          error={list.error ? apiErrorMessage(list.error, t) : undefined} failure={list.error} onRetry={() => { void list.refetch(); }}
          emptyTitle={t(pagination.search ? "whatsapp:templates.noMatches" : "whatsapp:templates.empty")} />
        {listPagination ? <Pagination {...listPagination} /> : null}
      </Surface>
    </Page>
    {selection && visible ? <QuickDetail selection={selection} onClose={close} title={t("whatsapp:templates.detail")}
      queryKey={[...templatesQueryRoot(scope), "detail", selection.id]} load={(signal) => fetchTemplate(scope, selection.id, signal)}
      matches={(item) => item.id === selection.id && item.isSystem === visible.isSystem} onRead={reconcile}
      onMissing={() => queryClient.invalidateQueries({ queryKey: templatesQueryRoot(scope) })}>
      {(template) => renderTemplateDetail({ template, t })}
    </QuickDetail> : null}
    {creating && !system ? <TemplateDialog scope={scope} original={creating.original} returnFocusTo={creating.returnFocusTo} onClose={() => setCreating(null)} /> : null}
    <ImportantNotice open={rejected !== null} onOpenChange={(open) => { if (!open) setRejected(null); }}
      title={t("whatsapp:templates.rejected.title", { name: rejected ? templateTitle(rejected) : "" })}
      reason={rejected?.rejectionReason ?? t("whatsapp:templates.rejected.noReason")}
      detail={rejected ? t("whatsapp:templates.rejected.reviewed", { date: format.formatDate(rejected.updatedAtUtc) }) : undefined}
      steps={rejected?.isSystem ? [t("whatsapp:templates.protected")] : [t("whatsapp:templates.rejected.duplicate"), t("whatsapp:templates.rejected.resend")]} />
    <ConfirmDialog open={!system && deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}
      title={t("whatsapp:templates.confirmDelete", { name: deleting?.template.name ?? "" })} confirmLabel={t("whatsapp:templates.delete")} destructive
      returnFocusTo={deleting?.returnFocusTo} pending={remove.isPending} pendingLabel={t("whatsapp:templates.deleting")}
      onConfirm={() => { if (deleting && !system && !deleting.template.isSystem) remove.mutate(deleting.template); }} />
  </>;
}

export function OrganizationTemplatesPage({ me }: ModuleContentProps) {
  return <TemplatesPage key={`${me.id}:${me.activeTenantId}`} scope="organization" />;
}

export function PlatformTemplatesPage({ me }: ModuleContentProps) {
  return <TemplatesPage key={me.id} scope="platform" />;
}
