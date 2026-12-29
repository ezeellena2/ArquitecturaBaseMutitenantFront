import { lazy, Suspense, useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import type { Column } from "@/shared/ui/DataTable";
import { Spinner } from "@/shared/ui/Spinner";
import { StatusDot } from "@/shared/ui/StatusDot";
import { Surface } from "@/shared/ui/Surface";
import { NumberText } from "@/shared/ui/format/NumberText";
import { validationConstraints } from "@/shared/api/generated/validation";
import { ArrowRight } from "lucide-react";
import { pendingTotal, type OpenPending, type PendingRow, type PendingRowGroup } from "./pendingItems";
import { PendingCompactRow, PendingIdentity } from "./PendingIdentity";

// En Inicio sin pendientes no hacen falta la tabla ni sus formateadores.
const PendingTable = lazy(() => import("@/shared/ui/DataTable").then(({ DataTable }) => ({ default: DataTable<PendingRow> })));

/**
 * Lienzo v120: cada tipo tiene su grupo, área y total real; el listado completo se abre sólo si excede la vista previa.
 */
export function ToResolve({ groups, onOpen }: { groups: readonly PendingRowGroup[]; onOpen: OpenPending }) {
  const { t } = useTranslation("home");
  const titleId = useId();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const rows = groups.flatMap((group) => group.rows);
  const columns: Column<PendingRow>[] = [
    { id: "title", header: t("toResolve.pending"), type: "custom", mobile: "primary",
      // Tablero Inicio-Org (base de la 12): un dato por celda, el pendiente entero.
      cell: (row) => <PendingIdentity row={row} onOpen={onOpen} /> },
    { id: "state", header: t("toResolve.state"), type: "custom", className: "w-32", cell: (row) =>
      <StatusDot tone={row.tone} label={row.state} /> },
    { id: "since", header: t("toResolve.since"), type: "date", className: "w-30.5", value: (row) => row.since },
    // Estado reserva el ancho de «Borrador» y el título aprovecha el resto. DataTable fija la de
    // acciones en 50 px; el ! la deja en la del tablero.
    { id: "action", header: t("toResolve.action"), type: "actions", className: "w-29.5!", cell: (row) =>
      <Link to={row.to} className="text-[0.8125rem] font-semibold text-[var(--marca-tx)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]">{row.action}</Link> },
  ];
  return <Surface className="overflow-hidden"><Suspense fallback={<Spinner />}>
    <section aria-labelledby={titleId}>
      {/* Tablero Inicio-Org (.t-cab): 12 arriba y abajo y 16 a los lados. */}
      <div className="flex items-center gap-2 px-4 py-3">
        <h2 id={titleId} className="text-[0.9375rem] font-semibold text-[var(--t1)]">{t("toResolve.title")}</h2>
        <span className="text-[0.8125rem] font-semibold text-[var(--t3)]"><NumberText value={pendingTotal(groups)} /></span>
      </div>
      {rows.length === 0
        ? <div className="border-t border-[var(--borde)] px-4 py-5 text-center"><strong className="text-[0.875rem] font-semibold text-[var(--t1)]">{t("toResolve.empty")}</strong></div>
        : <PendingTable preferList={narrow} columns={columns} rows={rows} rowKey={(row) => row.key}
          mobileRow={(row) => <PendingCompactRow row={row} onOpen={onOpen} />} rowGroups={groups.map((group) => ({
          key: group.key, rows: group.rows,
          header: <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.84375rem]"><strong className="font-semibold text-[var(--t1)]">{group.title}</strong>
            <span className="text-[var(--t3)]">{group.areaLabel}</span><span className="font-semibold text-[var(--t3)]"><NumberText value={group.totalCount} /></span></div>,
          footer: group.totalCount > validationConstraints.PendingGroup.items.maxItems ? <Link to={group.to} className="inline-flex items-center gap-1.5 text-[0.875rem] font-semibold text-[var(--marca-tx)] hover:underline">{t("toResolve.viewAll")}<ArrowRight aria-hidden="true" className="size-3.5" /></Link> : undefined,
        }))} />}
    </section>
  </Suspense></Surface>;
}
