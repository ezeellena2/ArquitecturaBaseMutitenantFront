import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { organizationAuditCategories as auditCategories } from "@/shared/api/generated/validation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCursorList } from "@/shared/hooks/useCursorList";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useFilters } from "@/shared/hooks/useFilters";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import { usePagination } from "@/shared/hooks/usePagination";
import { CursorTable } from "@/shared/ui/CursorTable";
import type { Column } from "@/shared/ui/DataTable";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { FilterBar } from "@/shared/ui/FilterBar";
import { Page } from "@/shared/ui/Page";
import { ListCard } from "@/shared/ui/app/ListRow";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { DateText } from "@/shared/ui/format/DateText";
import type { OrganizationAuditEntryResponse } from "@/shared/api/types";
import { auditActorKinds, auditQueryRoot, fetchAudit, auditActorOptions } from "../api/audit";

function actorLabel(kind: string, text: string, displayName?: string | null) {
  return kind === "Integration" ? text : displayName ?? text;
}

const auditFilterKeys = ["period", "category", "actorId", "actorKind"] as const;


export function AuditPage() {
  const { t } = useTranslation(["audit", "common"]);
  const filters = useFilters(auditFilterKeys);
  // Por cursor («Cargar más», sin páginas ni total): de usePagination solo usa la búsqueda en la URL.
  const pagination = usePagination();
  const search = useDebouncedValue(pagination.search ?? "");
  const period = filters.values.period ?? "30";
  const category = filters.values.category;
  const actorId = filters.values.actorId;
  const actorKind = auditActorKinds.find((kind) => kind === filters.values.actorKind);
  const baseQuery = { period, category, actorId, actorKind, search: search || undefined };
  const updateQuery = useQueryUpdate();

  // De a 25, con «Cargar más»; los filtros van en la clave y el cursor, solo en la consulta.
  const audit = useCursorList([...auditQueryRoot, baseQuery],
    (after) => fetchAudit({ ...baseQuery, after: after ?? undefined, limit: 25 }),
    { meta: { silent: true, blocksView: true } });
  const [actorsOpen, setActorsOpen] = useState(false);
  const actors = useResourceOptions(auditActorOptions({ period, category, search: search || undefined }), actorsOpen);
  const [selected, setSelected] = useState<OrganizationAuditEntryResponse | null>(null);
  const { phone } = useAppChrome();

  const selectedActor = actors.knownItems.find((actor) => (actor.actorId ?? actor.actorKind) === (actorId ?? actorKind));
  const columns: Column<OrganizationAuditEntryResponse>[] = [
    { id: "occurredAtUtc", header: t("audit:columns.when"), type: "custom", mobile: "status", className: "w-40.5 max-md:w-[25%]", cell: (row) => <div className="whitespace-normal text-left"><DateText value={row.occurredAtUtc} kind="dateTime" className="whitespace-normal" /></div> },
    {
      id: "action", header: t("audit:columns.action"), type: "custom", mobile: "primary",
      // Tablero Auditoria-Org: tocar «Qué pasó» abre el detalle; sin el ojo.
      cell: (row) => <button type="button" aria-label={t("audit:openDetails", { action: row.actionText })}
        className="block w-full text-left wrap-break-word text-[var(--t1)] hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]"
        onClick={() => setSelected(row)}>{row.actionText}</button>,
    },
    // Columnas del tablero: 140px, 2.4fr, 1.4fr y 1.2fr, más los márgenes de cada celda; «Qué pasó» se lleva el resto. Con
    // «Quién» en el 21 %, «Dónde» y «Quién» arrancan donde el tablero (1013 y 1227 a 1440).
    { id: "where", header: t("audit:columns.where"), type: "text", className: "w-[23%]", value: (row) => row.whereText },
    { id: "actor", header: t("audit:columns.who"), type: "text", className: "w-[21%]", value: (row) => actorLabel(row.actorKind, row.actorText, row.actorDisplayName) },
  ];
  const periodValue = period;
  // Como el tablero: cualquier filtro distinto de «Últimos 30 días» sin búsqueda ni tema ni persona cuenta.
  const filtered = Boolean(category || actorId || actorKind || pagination.search || filters.values.period && period !== "30");
  return <>
    {/* Tablero M-Auditoria-Org y lienzo v99: en el teléfono, debajo del título va el camino («Administración»), como en
        toda pantalla interna; el período elegido se ve en el filtro. */}
    <Page title={t("audit:title")} phoneBody="flush">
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
                ? actorLabel(selectedActor.actorKind, selectedActor.actorText, selectedActor.displayName) : undefined,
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
          ]}
          clearLabel={t("common:actions.clear")}
          onClear={filters.clear}
        />
        <CursorTable
          columns={columns}
          // Tablero M-Filas-Base2 (M-Auditoria-Org, 263): qué pasó y, cada uno con su nombre, la fecha y hora, dónde y quién.
          mobileRow={(row) => <ListCard key={row.id} title={row.actionText} onClick={() => setSelected(row)} fields={[
            { label: t("audit:columns.when"), value: <DateText value={row.occurredAtUtc} kind="dateTime" />, wide: true },
            { label: t("audit:columns.where"), value: row.whereText || <EmptyValue /> },
            { label: t("audit:columns.who"), value: actorLabel(row.actorKind, row.actorText, row.actorDisplayName) },
          ]} />}
          list={audit}
          openRowKey={selected?.id ?? null}
          rowKey={(row) => row.id}
          emptyTitle={filtered ? t("audit:emptyFiltered") : t("audit:empty")}
          emptyAction={filtered ? <Button type="button" variant="outline" onClick={filters.clear}>{t("common:actions.clearFilters")}</Button> : undefined}
        />
      </div>
    </Page>
    <Dialog open={selected !== null} onOpenChange={(open) => { if (!open) setSelected(null); }}>
      {/* «Criterio · Diálogos»: el diálogo normal, de 560, como Auditoria-Org. Qué pasó; Quién (nombre · correo), Dónde y
          cada cambio «antes → después». En el teléfono, la hoja de M-Auditoria-Org (`DetailGrid`). */}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{selected?.actionText ?? t("audit:details")}</DialogTitle>
        </DialogHeader>
        {selected ? <DialogBody><DetailGrid phone={phone} items={[
          ...(phone ? [{ key: "when", label: t("audit:columns.when"), value: <DateText value={selected.occurredAtUtc} kind="dateTime" /> }] : []),
          { key: "who", label: t("audit:columns.who"), value: phone
            ? <>{actorLabel(selected.actorKind, selected.actorText, selected.actorDisplayName)}{selected.actorEmail ? <span className="block break-words text-[0.875rem] font-normal text-[var(--t2)]">{selected.actorEmail}</span> : null}</>
            : [actorLabel(selected.actorKind, selected.actorText, selected.actorDisplayName), selected.actorEmail].filter(Boolean).join(" · ") },
          { key: "where", label: t("audit:columns.where"), value: selected.whereText },
          ...selected.changes.map((change) => ({ key: `change:${change.field}`, label: change.field,
            value: <>{change.oldValue ? <><span className="text-[var(--t3)] line-through">{change.oldValue}</span>{" → "}</> : null}{change.newValue ?? t("audit:noValue")}</> })),
        ]} /></DialogBody> : null}
        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  </>;
}
