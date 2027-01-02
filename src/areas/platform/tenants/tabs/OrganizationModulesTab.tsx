import { featureOn } from "@/shared/modules/featureOn";
import { focusIdentity } from "@/shared/hooks/useListReturn";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toastSuccess } from "@/shared/ui/sonner";
import { usePermissions } from "@/auth/usePermissions";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { PlatformFeatureResponse, PlatformTenantDetailResponse } from "@/shared/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagination } from "@/shared/hooks/usePagination";
import { ReasonDialog } from "@/shared/platform/ReasonDialog";
import { ModuleOrganizationUi } from "@/shared/modules/ModuleRegistry";
import type { ModuleOrganizationUi as OrganizationUi } from "@/shared/modules/types";
import { useModuleRegistry } from "@/shared/modules/useModules";
import type { Column } from "@/shared/ui/DataTable";
import { PagedTable } from "@/shared/ui/PagedTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { EnumText } from "@/shared/ui/format/EnumText";
import { BanIcon, CalendarIcon, PowerIcon } from "@/shared/ui/icons";
import { RowActions } from "@/shared/ui/RowActions";
import { StatusDot } from "@/shared/ui/StatusDot";
import { Surface } from "@/shared/ui/Surface";
import { sortRows } from "@/shared/ui/tableSort";
import { Folders, Info } from "lucide-react";
import { Avatar } from "@/shared/ui/Avatar";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { CompactPhoneRow, CompactIdentity } from "@/shared/ui/app/ListRow";
import { fetchTenantFeatures, tenantFeaturesQueryKey, tenantQueryKey, tenantsQueryRoot, updateTenantFeature } from "../api/tenants";
import { tenantReasonCodeFields } from "../errors";

export type OwnFeatureWrite = Pick<PlatformFeatureResponse, "version" | "enabled" | "source" | "expiresOn">;
type ModuleAction = "enable" | "changeDate" | "disable";
interface Confirmation { feature: PlatformFeatureResponse; action: ModuleAction; trigger: HTMLElement | null }

/// El circuito del estado de un módulo (264), en el orden de su enum.
const moduleStates = ["On", "Trial", "Off"] as const;

/**
 * «Módulos» de una organización: prender, dar una prueba o apagar cada uno, con motivo. Lo escrito acá manda sobre una relectura que
 * llega tarde (`writes`), y cada módulo puede sumar su detalle y sus acciones.
 */
export function OrganizationModulesTab({ organization, query, writes, onWrite, onConflict, moduleWrites, onModuleWrite, onModuleConflict }: {
  organization: PlatformTenantDetailResponse; query: UseQueryResult<PlatformFeatureResponse[]>; writes: ReadonlyMap<string, OwnFeatureWrite>;
  onWrite: (key: string, write: OwnFeatureWrite) => void; onConflict: (key: string) => void;
  moduleWrites: ReadonlyMap<string, unknown>; onModuleWrite: (key: string, write: unknown) => void; onModuleConflict: (key: string) => void;
}) {
  const { t } = useTranslation(["platformTenants", "common", "modules"]);
  const { canPlatform } = usePermissions(); const client = useQueryClient(); const format = useFormat();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  // Los módulos llegan enteros: ordenan en el navegador, con el orden en la dirección (264).
  const pagination = usePagination({ prefix: "modulos." });
  const { sort, setSort } = pagination;
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [dialogOwner, setDialogOwner] = useState<string | null>(null);
  const [contributions, setContributions] = useState<ReadonlyMap<string, OrganizationUi>>(() => new Map());
  const registry = useModuleRegistry();
  const { data: me } = useCurrentUser();
  const moduleWriteKey = useCallback((key: string) => JSON.stringify([me?.access, me?.id, me?.activeTenantId ?? null, key]), [me?.access, me?.id, me?.activeTenantId]);
  const editable = canPlatform("platform.tenants.manage");
  function allowed(feature: PlatformFeatureResponse, action: ModuleAction) {
    if (!editable) return false;
    if (feature.can) return feature.can.includes(action) && (action === "disable" || organization.status === "Active");
    // Mientras convivan versiones, la API anterior solo admite las acciones que ya tenía.
    if (organization.status === "Closed") return false;
    if (action === "disable") return feature.enabled;
    return organization.status === "Active" && (action === "changeDate"
      ? feature.enabled && feature.source === "Trial" : !feature.enabled || feature.source === "Trial");
  }
  const confirmingKey = useRef<string | undefined>(undefined);
  if (confirmation && !allowed(confirmation.feature, confirmation.action)) setConfirmation(null);
  useEffect(() => {
    if (!editable && confirmingKey.current && document.activeElement === document.body) {
      focusIdentity(confirmingKey.current);
    }
    confirmingKey.current = confirmation?.feature.key;
  }, [editable, confirmation]);
  const rows = useMemo(() => (query.data ?? []).map((feature) => feature.can ? feature : { ...feature, ...writes.get(feature.key) }), [query.data, writes]);
  const onContribution = useCallback((key: string, ui: OrganizationUi | null) => {
    setContributions((current) => {
      if (ui ? current.get(key) === ui : !current.has(key)) return current;
      const next = new Map(current); if (ui) next.set(key, ui); else next.delete(key); return next;
    });
  }, []);
  // Publicar UI no vuelve a renderizar sus owners. Cada fila conserva su propio lifetime.
  const moduleUi = useMemo(() => rows.map((feature) => <ModuleOrganizationUi key={feature.key} moduleId={feature.key} organization={organization} feature={feature}
    isCurrent={() => {
      const currentOrganization = client.getQueryData<PlatformTenantDetailResponse>(tenantQueryKey(organization.id));
      const currentFeature = client.getQueryData<PlatformFeatureResponse[]>(tenantFeaturesQueryKey(organization.id))?.find((row) => row.key === feature.key);
      return currentOrganization?.id === organization.id && currentOrganization.status !== "Closed" && organization.status !== "Closed"
        && !!currentFeature && (currentFeature.can ? featureOn(currentFeature) : writes.get(feature.key)?.enabled ?? featureOn(currentFeature));
    }}
    ownWrite={moduleWrites.get(moduleWriteKey(feature.key))} onWrite={(write) => { onModuleWrite(moduleWriteKey(feature.key), write); void client.invalidateQueries({ queryKey: tenantsQueryRoot }); }} onConflict={() => onModuleConflict(moduleWriteKey(feature.key))}
    dialogOpen={dialogOwner === feature.key} onOpenDialog={() => { setConfirmation(null); setDialogOwner(feature.key); }} onCloseDialog={() => setDialogOwner((owner) => owner === feature.key ? null : owner)}>
    {(ui) => <ModuleUiContribution moduleId={feature.key} ui={ui} onChange={onContribution} />}
  </ModuleOrganizationUi>), [rows, organization, client, writes, moduleWrites, moduleWriteKey, onModuleWrite, onModuleConflict, dialogOwner, onContribution]);
  const state = (feature: PlatformFeatureResponse) => !featureOn(feature) ? "Off" : !feature.rows && feature.source === "Trial" ? "Trial" : "On";
  const moduleName = (key: string) => {
    const name = rows.find((row) => row.key === key)?.name;
    if (name) return name;
    const registered = registry.find((module) => module.id === key);
    const nameKey = registered?.organizationUi?.nameKey ?? registered?.nameKey;
    return nameKey ? t(nameKey, { defaultValue: key }) : t(`platformTenants:modules.${key}`, { defaultValue: key });
  };
  const end = (row: PlatformFeatureResponse) => row.on === undefined ? row.expiresOn : row.endsOn;
  const status = (row: PlatformFeatureResponse) => {
    const until = end(row);
    const value = state(row);
    return <StatusDot tone={value === "Trial" ? "pending" : value === "On" ? "success" : "neutral"}
      label={value === "Trial" ? t("platformTenants:modules.trialUntil", { date: until ? format.formatDate(until) : format.formatEmpty() })
        : value === "On" && until ? t("modules:untilDate", { date: format.formatDate(until) }) : <EnumText enum="PlatformModuleState" value={value} />} />;
  };
  const sourceName = (row: PlatformFeatureResponse) => row.rows
    ? row.rows.map((item) => format.formatEnum("ModuleSource", item.source)).join(" · ")
    : format.formatEnum("TenantFeatureSource", row.source);
  function sources(row: PlatformFeatureResponse) {
    if (!row.rows) return <EnumText enum="TenantFeatureSource" value={row.source} />;
    if (!row.rows.length) return <EmptyValue />;
    return <div className="grid gap-1.5">{row.rows.map((item) =>
      <div key={item.source} className="grid gap-0.5">
        <span>{format.formatEnum("ModuleSource", item.source)}</span>
        <span className="text-xs text-[var(--t2)]">{[
          item.since && t("modules:since", { date: format.formatDate(item.since) }),
          item.endsOn ? t(item.active ? "modules:untilDate" : "modules:ended", { date: format.formatDate(item.endsOn) })
            : item.active ? t("modules:noEnd") : format.formatEnum("PlatformModuleState", "Off"),
        ].filter(Boolean).join(" · ")}</span>
      </div>)}</div>;
  }
  const canRead = canPlatform("platform.tenants.read");
  const { selection, open, close } = useQuickDetail(JSON.stringify([organization.id, canRead, editable]), query.isFetching);
  const show = (feature: PlatformFeatureResponse, trigger: HTMLElement | null) => open(feature.key, trigger, visibleRows.indexOf(feature));
  const identity = (feature: PlatformFeatureResponse) => <CompactIdentity id={feature.key} title={moduleName(feature.key)}
    leading={<Avatar initials="" icon={<Folders className="size-4" />} className="rounded-full bg-[var(--marca-t)] text-[var(--marca-tx)]" />}
    onOpen={(trigger) => show(feature, trigger)} />;
  function openGeneric(value: Confirmation) { setDialogOwner(null); setConfirmation(value); }
  const rowActions = (feature: PlatformFeatureResponse) => <RowActions label={t("platformTenants:rowActions", { name: moduleName(feature.key) })} title={moduleName(feature.key)} actions={[
    { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: Info,
      hidden: !(feature.can ? editable && feature.can.length : editable && organization.status !== "Closed") && !contributions.get(feature.key)?.actions?.some((item) => !item.hidden), onSelect: (trigger) => show(feature, trigger) },
    { label: t("platformTenants:modules.actions.enable"), accessibleName: t("platformTenants:modules.actions.enable"), icon: PowerIcon, hidden: !allowed(feature, "enable"), onSelect: (trigger) => openGeneric({ feature, action: "enable", trigger }) },
    { label: t("platformTenants:modules.actions.changeDate"), accessibleName: t("platformTenants:modules.actions.changeDate"), icon: CalendarIcon, hidden: !allowed(feature, "changeDate"), onSelect: (trigger) => openGeneric({ feature, action: "changeDate", trigger }) },
    ...(contributions.get(feature.key)?.actions ?? []),
    { label: t("platformTenants:modules.actions.disable"), accessibleName: t("platformTenants:modules.actions.disable"), icon: BanIcon, destructive: true, hidden: !allowed(feature, "disable"), onSelect: (trigger) => openGeneric({ feature, action: "disable", trigger }) },
  ]} />;
  const columns: Column<PlatformFeatureResponse>[] = [
    // Tablero Organizacion (Módulos, base de la 12): lo que aporta cada módulo va en su columna, «Detalle».
    { id: "key", sortable: true, header: t("platformTenants:modules.module"), type: "custom", mobile: "primary", sortValue: (row) => moduleName(row.key), cell: identity },
    { id: "detail", header: t("platformTenants:modules.detail"), type: "custom", cell: (row) => contributions.get(row.key)?.description ?? <EmptyValue /> },
    { id: "state", sortable: true, sortAs: "status", sortValue: (row) => moduleStates.indexOf(state(row)), header: t("platformTenants:columns.status"), type: "custom", mobile: "status", cell: status },
    { id: "source", sortable: true, header: t("platformTenants:modules.source"), type: "custom", sortValue: sourceName, cell: sources },
    { id: "actions", header: t("platformTenants:columns.actions"), type: "actions", cell: rowActions },
  ];
  const visibleRows = sortRows(rows, columns, sort);
  return <>
    <Surface className="overflow-hidden" phoneFlush>
      {narrow && rows.length > 1 ? <FilterBar label={t("platformTenants:modules.title")} filters={[]} phoneTools="none" onClear={() => setSort("")}
        className="rounded-none border-0 md:p-4" sort={{ columns, value: sort, onChange: setSort }} /> : null}
      <PagedTable page={pagination} preferList={narrow} columns={columns} rows={visibleRows} rowKey={(row) => row.key} isLoading={query.isPending} isFetching={query.isFetching}
      sort={sort} onSortChange={setSort}
      mobileRow={(row) => <CompactPhoneRow identity={identity(row)}
        summary={<span className="flex flex-wrap items-center gap-x-2">{status(row)}{contributions.get(row.key)?.description}</span>} trailing={rowActions(row)} />}
      failure={query.error} error={query.error ? apiErrorMessage(query.error, t) : undefined} onRetry={() => { void query.refetch(); }} /></Surface>
    {moduleUi}
    {selection && canRead && !dialogOwner && !confirmation && rows.some((row) => row.key === selection.id)
      ? <QuickDetail selection={selection} onClose={close} title={t("platformTenants:quick.module")}
        queryKey={tenantFeaturesQueryKey(organization.id)}
        load={async (signal) => (await fetchTenantFeatures(organization.id, signal)).find((row) => row.key === selection.id)}
        matches={(row) => row.key === selection.id} onMissing={() => query.refetch()}>
        {(feature) => <>
          <DetailGrid layout="summary" items={[
            { key: "name", label: t("platformTenants:modules.module"), value: moduleName(feature.key) },
            { key: "organization", label: t("platformTenants:columns.organization"), value: organization.name },
            { key: "state", label: t("platformTenants:columns.status"), value: status(feature) },
            { key: "source", label: t("platformTenants:modules.source"), value: sources(feature) },
            { key: "validity", label: t("platformTenants:quick.validity"), value: !featureOn(feature) ? t("platformTenants:quick.disabled")
              : end(feature) ? format.formatDate(end(feature)!) : t("platformTenants:quick.unlimited") },
          ]} />
          <p className="text-sm text-[var(--t2)]">{t("platformTenants:quick.scope")}</p>
        </>}
      </QuickDetail> : null}
    {confirmation && editable ? <ModuleReasonDialog organization={organization} moduleLabel={moduleName(confirmation.feature.key)} confirmation={confirmation} onClose={(conflicted) => {
      if (conflicted) onConflict(confirmation.feature.key); setConfirmation((current) => current === confirmation ? null : current);
    }} onSuccess={(write) => {
      // P20 devuelve solo la versión de Plataforma. P12 vuelve a calcular las vías, la aprobación vigente y las acciones.
      if (!confirmation.feature.can) onWrite(confirmation.feature.key, write);
      client.setQueryData<PlatformFeatureResponse[]>(tenantFeaturesQueryKey(organization.id), (data) => data?.map((row) => row.key === confirmation.feature.key ? { ...row, ...write,
        ...(row.can ? { can: [], on: write.enabled, endsOn: write.expiresOn, rows: [] } : {}) } : row));
      toastSuccess(t(`platformTenants:modules.messages.${confirmation.action}`, { module: moduleName(confirmation.feature.key) })); void client.invalidateQueries({ queryKey: tenantsQueryRoot });
    }} /> : null}
  </>;
}

function ModuleUiContribution({ moduleId, ui, onChange }: { moduleId: string; ui: OrganizationUi; onChange: (key: string, ui: OrganizationUi | null) => void }) {
  useLayoutEffect(() => { onChange(moduleId, ui); return () => onChange(moduleId, null); }, [moduleId, ui, onChange]);
  return ui.dialog ?? null;
}

function ModuleReasonDialog({ organization, moduleLabel, confirmation, onClose, onSuccess }: {
  organization: PlatformTenantDetailResponse; moduleLabel: string; confirmation: Confirmation; onClose: (conflicted: boolean) => void; onSuccess: (write: OwnFeatureWrite) => void;
}) {
  const { t } = useTranslation("platformTenants");
  const active = useMountedRef();
  const { feature, action } = confirmation;
  return <ReasonDialog title={t(`modules.confirm.${action}.title`, { module: moduleLabel })} description={t(`modules.confirm.${action}.description`, { name: organization.name })}
    confirmLabel={t(`modules.actions.${action}`)} pendingLabel={t(`modules.confirm.${action}.pending`)} destructive={action === "disable"}
    date={action === "changeDate" ? { initialValue: feature.on === undefined ? feature.expiresOn : feature.endsOn, optional: !!feature.can } : undefined} returnFocusTo={confirmation.trigger} queryRoot={tenantsQueryRoot}
    codeFieldMap={{ ...tenantReasonCodeFields, "Features.Module.InvalidExpiry": "expiresOn", "Features.Request.ExpiryInPast": "expiresOn" }}
    onClose={onClose}
    mutationFn={async (values) => {
      if (!active.current) throw new DOMException("", "AbortError");
      const expiresOn = action === "changeDate" ? values.expiresOn ?? null : null;
      const change: OwnFeatureWrite = { version: feature.version, enabled: action !== "disable", source: expiresOn ? "Trial" : "Manual", expiresOn };
      const approvedVersion = action === "disable" || expiresOn ? feature.approvedVersion ?? undefined : undefined;
      try {
        const response = await updateTenantFeature(organization.id, feature.key, { ...change, approvedVersion, reason: values.reason });
        if (!active.current) throw new DOMException("", "AbortError");
        return { ...change, version: response.version };
      }
      catch (error) { if (!active.current) throw new DOMException("", "AbortError"); throw error; }
    }} onSuccess={onSuccess} />;
}
