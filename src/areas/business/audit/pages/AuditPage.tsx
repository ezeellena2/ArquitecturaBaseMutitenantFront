import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { organizationAuditCategories as auditCategories } from "@/shared/api/generated/validation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCursorList } from "@/shared/hooks/useCursorList";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useFilters } from "@/shared/hooks/useFilters";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import { usePagination } from "@/shared/hooks/usePagination";
import { AuditList } from "@/shared/ui/AuditList";
import { Button } from "@/shared/ui/button";
import { FilterBar } from "@/shared/ui/FilterBar";
import { Page } from "@/shared/ui/Page";
import { FileText } from "lucide-react";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { activeOrganization } from "@/tenancy/access";
import type { OrganizationAuditEntryResponse } from "@/shared/api/types";
import { auditActorKinds, auditChannels, auditQueryRoot, fetchAudit, auditActorOptions } from "../api/audit";

function actorLabel(kind: string, text: string, displayName?: string | null) {
  return kind === "Integration" || kind === "PlatformOperator" ? text : displayName ?? text;
}

/** Quién y, si no fue desde la pantalla, por dónde: «Ana Gómez, por WhatsApp». */
function actorName(row: OrganizationAuditEntryResponse) {
  return [actorLabel(row.actorKind, row.actorText, row.actorDisplayName), row.channelText].filter(Boolean).join(", ");
}

const auditFilterKeys = ["period", "category", "actorId", "actorKind", "channel"] as const;


export function AuditPage() {
  const { data: me } = useCurrentUser();
  const access = JSON.stringify([me?.id, me?.activeTenantId, me?.access]);
  return <AuditHistory key={access} access={access} organization={activeOrganization(me)?.name} />;
}

function AuditHistory({ access, organization }: { access: string; organization?: string }) {
  const { t } = useTranslation(["audit", "common"]);
  const filters = useFilters(auditFilterKeys);
  // Por cursor, sin total: de usePagination usa la búsqueda y el tamaño de página en la URL.
  const pagination = usePagination();
  const search = useDebouncedValue(pagination.search ?? "");
  const period = filters.values.period ?? "30";
  const category = filters.values.category;
  const actorId = filters.values.actorId;
  const actorKind = auditActorKinds.find((kind) => kind === filters.values.actorKind);
  const channel = auditChannels.find((value) => value === filters.values.channel);
  const baseQuery = { period, category, actorId, actorKind, channel, search: search || undefined };
  const updateQuery = useQueryUpdate();

  // Los filtros y el tamaño van en la clave y el cursor, solo en la consulta.
  const audit = useCursorList([...auditQueryRoot, access, baseQuery, pagination.pageSize],
    (after) => fetchAudit({ ...baseQuery, after: after ?? undefined, limit: pagination.pageSize }),
    { meta: { silent: true, blocksView: true } });
  const [actorsOpen, setActorsOpen] = useState(false);
  const actors = useResourceOptions(auditActorOptions(access, { period, category, channel, search: search || undefined }), actorsOpen);
  const selectedActor = actors.knownItems.find((actor) => (actor.actorId ?? actor.actorKind) === (actorKind ?? actorId));
  const periodValue = period;
  // Como el tablero: cualquier filtro distinto de «Últimos 30 días» sin búsqueda ni tema ni persona cuenta.
  const filtered = Boolean(category || actorId || actorKind || channel || pagination.search || filters.values.period && period !== "30");
  return <>
    {/* Tablero M-Auditoria-Org y lienzo v99: en el teléfono, debajo del título va el camino («Administración»), como en
        toda pantalla interna; el período elegido se ve en el filtro. */}
    <Page title={t("audit:title")} phoneBody="flush" cover={{ leading: <FileText className="size-5" /> }}
      summary={[organization, t("audit:periodScope")].filter(Boolean).join(" · ")}>
      <div className="flex flex-col gap-3 md:gap-3.5">
        <FilterBar phoneTools="filter" screen={t("audit:title")}
          label={t("audit:filters.label")}
          searchLabel={t("audit:filters.search")}
          searchValue={pagination.search ?? ""}
          onSearchChange={pagination.setSearch}
          filters={[
            {
              key: "period", label: t("audit:filters.period"), menuLabel: t("audit:filters.periodMenu"),
              value: periodValue, active: filters.values.period !== undefined && periodValue !== "30",
              onChange: (value) => filters.setFilter("period", value === "30" ? undefined : value),
              options: [
                { value: "0", label: t("audit:period.today") },
                { value: "7", label: t("audit:period.days7") },
                { value: "30", label: t("audit:period.days30") },
                { value: "all", label: t("audit:period.all") },
              ],
            },
            {
              key: "category", label: t("audit:filters.category"), menuLabel: t("audit:filters.categoryMenu"),
              // Sin filtro el botón dice «Tema: todos» y el menú ofrece «Todos», como el tablero.
              value: category ?? "", active: category !== undefined,
              onChange: (value) => filters.setFilter("category", value === "all" ? undefined : value),
              options: [{ value: "all", label: t("audit:filters.allCategories") }, ...auditCategories.map((value) => ({ value, label: t(`audit:categories.${value}`) }))],
            },
            {
              // Las personas y credenciales se eligen por id. Los actores sin id se eligen por tipo. Los dos filtros
              // viajan en un solo cambio de la URL.
              key: "actor", label: t("audit:filters.actor"), menuLabel: t("audit:filters.actorMenu"), remote: actors.remote, onOpenChange: setActorsOpen, selectedLabel: selectedActor
                ? actorLabel(selectedActor.actorKind, selectedActor.actorText, selectedActor.displayName)
                : actorKind ? t(`audit:actorKinds.${actorKind}`) : undefined,
              value: actorKind ?? actorId ?? "", active: actorId !== undefined || actorKind !== undefined,
              onChange: (value) => {
                const kind = auditActorKinds.find((item) => item === value);
                updateQuery({ actorId: value === "all" || kind ? undefined : value, actorKind: kind, page: undefined });
              },
              options: [{ value: "all", label: t("audit:filters.allActors") }, ...actors.items.flatMap((actor) => {
                const value = actor.actorId ?? auditActorKinds.find((kind) => kind === actor.actorKind);
                return value ? [{ value, label: actorLabel(actor.actorKind, actor.actorText, actor.displayName) }] : [];
              })],
            },
            {
              key: "channel", label: t("audit:filters.channel"), menuLabel: t("audit:filters.channelMenu"),
              value: channel ?? "", active: channel !== undefined,
              onChange: (value) => filters.setFilter("channel", value === "all" ? undefined : value),
              options: [{ value: "all", label: t("audit:filters.allChannels") }, ...auditChannels.map((value) => ({ value, label: t(`audit:channels.${value}`) }))],
            },
          ]}
          clearLabel={t("common:actions.clear")}
          onClear={filters.clear}
        />
        <AuditList<OrganizationAuditEntryResponse> list={audit} scope={JSON.stringify({ ...baseQuery, search: pagination.search })}
          heading={t("audit:movement")} when={t("audit:columns.when")} icon={<FileText className="size-4" />}
          title={(row) => row.actionText}
          pageSize={pagination.pageSize} onPageSizeChange={pagination.setPageSize}
          columns={[
            { id: "where", header: t("audit:columns.where"), type: "text", className: "w-[21%]", value: (row) => row.whereText },
            { id: "actor", header: t("audit:columns.who"), type: "text", className: "w-[19%]", value: actorName },
          ]}
          openLabel={(row, phone) => phone ? row.actionText : t("audit:openDetails", { action: row.actionText })}
          details={(row, phone) => {
            const email = row.actorKind === "User" ? row.actorEmail : null;
            return [
              { key: "who", label: t("audit:columns.who"), value: phone
                ? <>{actorName(row)}{email && <span className="block break-words text-sm font-normal text-[var(--t2)]">{email}</span>}</>
                : [actorName(row), email].filter(Boolean).join(" · ") },
              { key: "where", label: t("audit:columns.where"), value: row.whereText },
              ...row.changes.map((change) => ({ key: `change:${change.field}`, label: change.field,
                value: <>{change.oldValue ? <><span className="text-[var(--t3)] line-through">{change.oldValue}</span>{" → "}</> : null}{change.newValue ?? t("audit:noValue")}</> })),
            ];
          }}
          emptyTitle={filtered ? t("audit:emptyFiltered") : t("audit:empty")}
          emptyAction={filtered ? <Button type="button" variant="outline" onClick={filters.clear}>{t("common:actions.clearFilters")}</Button> : undefined} />
      </div>
    </Page>
  </>;
}
