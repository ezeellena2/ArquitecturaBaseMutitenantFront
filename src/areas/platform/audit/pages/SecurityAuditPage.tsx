import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PlatformAuditEventResponse } from "@/shared/api/types";
import { useCursorList } from "@/shared/hooks/useCursorList";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useFilters } from "@/shared/hooks/useFilters";
import { usePagination } from "@/shared/hooks/usePagination";
import { AuditList } from "@/shared/ui/AuditList";
import { Button } from "@/shared/ui/button";
import { FilterBar } from "@/shared/ui/FilterBar";
import { Page } from "@/shared/ui/Page";
import { Shield, X } from "lucide-react";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { auditOrganizationOptions, fetchSecurityEvents, securityEventsQueryRoot } from "../api/securityEvents";

const auditFilterKeys = ["period", "type", "tenantId", "accountId"] as const;
const eventTypes = ["signins", "organizations", "accounts", "operators", "settings"] as const;

// Un ingreso no lleva motivo ni IP: es de la misma persona que figura en «Sobre».
const isSignIn = (row: PlatformAuditEventResponse) => row.action === "SignIn" || row.action === "SignInFailed";

export function SecurityAuditPage() {
  const { data: me } = useCurrentUser();
  const access = JSON.stringify([me?.id, me?.activeTenantId, me?.access]);
  return <AuditHistory key={access} access={access} />;
}

function AuditHistory({ access }: { access: string }) {
  const { t } = useTranslation(["platformAudit", "common"]);
  const filters = useFilters(auditFilterKeys);
  // El listado es por cursor; usePagination aporta la búsqueda y el tamaño de página en la URL.
  const pagination = usePagination();
  const search = useDebouncedValue(pagination.search ?? "");
  const period = filters.values.period ?? "30";
  const type = filters.values.type;
  const tenantId = filters.values.tenantId;
  const accountId = filters.values.accountId;
  const baseQuery = { period, type, tenantId, accountId, search: search || undefined };
  const audit = useCursorList([...securityEventsQueryRoot, access, baseQuery, pagination.pageSize],
    (after) => fetchSecurityEvents({ ...baseQuery, after: after ?? undefined, limit: pagination.pageSize }),
    { meta: { silent: true, blocksView: true } });
  // Las opciones cruzan los otros filtros y nunca su propio tenantId, cursor o límite.
  const organizationQuery = { period, type, accountId, search: search || undefined };
  const [organizationsOpen, setOrganizationsOpen] = useState(false);
  const organizations = useResourceOptions(auditOrganizationOptions(access, organizationQuery), organizationsOpen);
  const scope = JSON.stringify({ period, type, tenantId, accountId, search: pagination.search });
  const accountName = accountId && !audit.isPlaceholderData && !audit.error
    ? audit.items.find((row) => row.targetAccountId === accountId && !row.targetTenantId)?.target : undefined;
  const accountLabel = accountName ? t("accountFilter", { name: accountName }) : t("filteredAccount");
  const filtered = Boolean(type || tenantId || accountId || pagination.search || period !== "30");
  // Tablero Auditoria-Plat-Base2 (272): la (i) del título dice cuánto se guardan los ingresos, con los meses de la
  // configuración de Plataforma que manda cada tanda.
  const months = audit.data?.pages[0]?.loginAuditRetentionMonths;

  return <>
    <Page title={t("title")} cover={{ leading: <Shield className="size-5" /> }} summary={t("securityScope")} help={months ? t("retention", { count: months }) : undefined} phoneBody="flush">
      <div className="flex flex-col gap-3 md:gap-3.5">
        <FilterBar hasExtraFilters={Boolean(accountId)} phoneTools="filter" screen={t("title")} label={t("filters.label")} searchLabel={t("filters.search")}
          searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
          filters={[
            { key: "period", label: t("filters.period"), menuLabel: t("filters.periodMenu"), value: period,
              active: period !== "30", onChange: (value) => filters.setFilter("period", value === "30" ? undefined : value),
              options: [{ value: "0", label: t("period.today") }, { value: "7", label: t("period.days7") },
                { value: "30", label: t("period.days30") }, { value: "all", label: t("period.all") }] },
            { key: "type", label: t("filters.type"), menuLabel: t("filters.typeMenu"), value: type ?? "", active: type !== undefined,
              onChange: (value) => filters.setFilter("type", value === "all" ? undefined : value),
              options: [{ value: "all", label: t("filters.allTypes") }, ...eventTypes.map((value) => ({ value, label: t(`types.${value}`) }))] },
            { key: "organization", label: t("filters.organization"), menuLabel: t("filters.organizationMenu"), remote: organizations.remote, onOpenChange: setOrganizationsOpen, selectedLabel: organizations.knownItems.find((item) => item.id === tenantId)?.name, value: tenantId ?? "", active: tenantId !== undefined,
              onChange: (value) => filters.setFilter("tenantId", value === "all" ? undefined : value),
              options: [{ value: "all", label: t("filters.allOrganizations") }, ...organizations.items.map((organization) => ({ value: organization.id, label: organization.name }))] },
          ]} clearLabel={t("common:actions.clear")} onClear={filters.clear} />
        {accountId && <div className="min-w-0 px-4 md:px-0">
          <Button type="button" variant="outline" className="h-auto min-h-11 max-w-full whitespace-normal text-left"
            aria-label={t("common:filters.remove", { filter: accountLabel })} onClick={() => filters.setFilter("accountId", undefined)}>
            <span className="min-w-0 wrap-anywhere">{accountLabel}</span><X aria-hidden="true" />
          </Button>
        </div>}
        <AuditList<PlatformAuditEventResponse> list={audit} scope={scope} heading={t("event")} when={t("columns.when")}
          icon={<Shield className="size-4" />} title={(row) => row.summary}
          pageSize={pagination.pageSize} onPageSizeChange={pagination.setPageSize}
          columns={[
            { id: "target", header: t("columns.target"), type: "text", className: "w-[17%]", value: (row) => row.target },
            { id: "actor", header: t("columns.actor"), type: "text", className: "w-[15%]", value: (row) => row.actor },
            { id: "reason", header: t("columns.reason"), type: "text", className: "w-[20%]", value: (row) => isSignIn(row) ? null : row.reason },
          ]}
          openLabel={(row) => t("openDetails", { summary: row.summary })}
          details={(row) => {
            if (isSignIn(row)) {
              return [{ key: "account", label: t("account"), value: row.target }];
            }
            return [
              { key: "target", label: t("columns.target"), value: row.target },
              { key: "actor", label: t("columns.actor"), value: [row.actor, row.actorRole].filter(Boolean).join(" · ") },
              { key: "reason", label: t("columns.reason"), value: row.reason ?? <EmptyValue /> },
              { key: "ip", label: t("columns.ip"), value: row.ipAddress ?? <EmptyValue /> },
            ];
          }}
          emptyTitle={filtered ? t("emptyFiltered") : t("empty")}
          emptyAction={filtered ? <Button type="button" variant="outline" onClick={filters.clear}>{t("common:actions.clearFilters")}</Button> : undefined} />
      </div>
    </Page>
  </>;
}
