import { Building2, Calendar, Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { AssistantUsageRowResponse } from "@/modules/assistant/api/types";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { ListCard, type ListCardField } from "@/shared/ui/app/ListRow";
import type { Column } from "@/shared/ui/DataTable";
import { DataTable } from "@/shared/ui/DataTable";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { MoneyText } from "@/shared/ui/format/MoneyText";
import { NumberText } from "@/shared/ui/format/NumberText";
import { Section } from "@/shared/ui/Section";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { BudgetStatus, UsageRatio } from "./AssistantUsageSummary";
import { UsageRowDialog } from "./UsageRowDialog";

export type UsageView = "day" | "person" | "organization";

function TodayUsage({ row }: { row: AssistantUsageRowResponse }) {
  const { t } = useTranslation("assistant"); const daily = row.dailyUsage;
  return daily ? <span><UsageRatio value={<NumberText value={daily.queries} />} limit={<NumberText value={daily.limit} />} />{daily.limitReached ? <>{" · "}{t("usage.limitReached")}</> : null}</span> : <EmptyValue />;
}

/** El tope de la fila; solo la excepción suma su estado, y la barra está en la ficha. */
function RowBudget({ row }: { row: AssistantUsageRowResponse }) {
  return <span className="inline-flex flex-col items-end"><MoneyText value={row.monthlyBudget} /><BudgetStatus progress={row.budgetProgress} /></span>;
}

/** Dos filas de una organización con distintas claves son dos filas históricas, sin sumar ni fusionar. */
function usageRowKey(row: AssistantUsageRowResponse): string {
  return JSON.stringify([row.kind, row.organizationId, row.personId, row.day, row.fundingMode]);
}

const titles = { day: "usage.dayTitle", person: "usage.personTitle", organization: "usage.organizationTitle" } as const;
const icons = { day: Calendar, person: Users, organization: Building2 } as const;
const openClass = "text-left font-semibold wrap-anywhere focus-visible:outline-2 focus-visible:outline-[var(--foco)]";

export function AssistantUsageRows({ rows, view, onViewChange, loading, fetching, error, failure, retry, footer }: {
  rows: readonly AssistantUsageRowResponse[]; view: UsageView; onViewChange: (view: "day" | "person") => void;
  /** La primera lectura de la otra vista: el selector y el resumen quedan. */
  loading: boolean; fetching: boolean; error?: string; failure: unknown; retry: () => void; footer?: ReactNode;
}) {
  const { t } = useTranslation("assistant"); const { phone } = useAppChrome();
  // Con el menú y su panel al lado, en una tableta la tabla no entra: van las mismas tarjetas del teléfono.
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true }); const cards = phone || narrow;
  const [openKey, setOpenKey] = useState<string | null>(null);
  const opened = openKey === null ? undefined : rows.find((row) => usageRowKey(row) === openKey);
  const keyName = (row: AssistantUsageRowResponse) => row.fundingMode ? t(`usage.keys.${row.fundingMode}`) : null;
  // En la tabla se abre desde el nombre, como toda lista; en una tarjeta el nombre extiende su área a toda ella.
  const name = (row: AssistantUsageRowResponse) => view === "organization"
    ? <button type="button" aria-haspopup="dialog" onClick={() => setOpenKey(usageRowKey(row))}
      className={cards ? `${openClass} after:absolute after:inset-0` : `${openClass} flex min-h-10 w-full items-center hover:underline`}>
      <span>{row.displayName}</span>{" "}<span className="sr-only">{keyName(row)}</span></button>
    : view === "day" ? <DateText value={row.day} kind="date" /> : row.displayName;

  const columns: Column<AssistantUsageRowResponse>[] = view === "organization" ? [
    { id: "displayName", header: t("usage.organization"), type: "custom", cell: name, mobile: "primary" },
    { id: "fundingMode", header: t("usage.key"), type: "text", value: keyName },
    { id: "queries", header: t("usage.queries"), type: "integer", value: (row) => row.queries },
    { id: "cost", header: t("usage.cost"), type: "money", value: (row) => row.cost },
    { id: "monthlyBudget", header: t("usage.budget"), type: "custom", className: "text-right tabular-nums", cell: (row) => <RowBudget row={row} /> },
  ] : view === "day" ? [
    { id: "day", header: t("usage.day"), type: "date", value: (row) => row.day, mobile: "primary", className: "font-semibold" },
    { id: "queries", header: t("usage.queries"), type: "integer", value: (row) => row.queries },
    { id: "peopleCount", header: t("usage.people"), type: "integer", value: (row) => row.peopleCount },
    { id: "cost", header: t("usage.cost"), type: "money", value: (row) => row.cost },
  ] : [
    { id: "displayName", header: t("usage.person"), type: "text", value: (row) => row.displayName, mobile: "primary", className: "font-semibold" },
    { id: "dailyUsage", header: t("usage.today"), type: "custom", cell: (row) => <TodayUsage row={row} /> },
    { id: "queries", header: t("usage.monthColumn"), type: "integer", value: (row) => row.queries },
    { id: "cost", header: t("usage.cost"), type: "money", value: (row) => row.cost },
  ];
  const cost = (row: AssistantUsageRowResponse): ListCardField => ({ label: t("usage.cost"), value: <MoneyText value={row.cost} /> });
  const queries = (row: AssistantUsageRowResponse, label = t("usage.queries")): ListCardField => ({ label, value: <NumberText value={row.queries} /> });
  const fields = (row: AssistantUsageRowResponse): ListCardField[] => view === "organization"
    ? [{ label: t("usage.key"), value: keyName(row) ?? <EmptyValue /> }, queries(row), cost(row), { label: t("usage.budget"), value: <RowBudget row={row} /> }]
    : view === "day" ? [queries(row), { label: t("usage.people"), value: <NumberText value={row.peopleCount} /> }, cost(row)]
      : [{ label: t("usage.today"), value: <TodayUsage row={row} /> }, queries(row, t("usage.monthColumn")), cost(row)];

  // «Criterio · Menús»: dos vistas de la misma lista, en el encabezado de su caja.
  const selector = view === "organization" ? null : <SegmentedControl aria-label={t("usage.grouping")} options={(["day", "person"] as const).map((key) => ({
    key, label: t(key === "day" ? "usage.byDay" : "usage.byPerson"), pressed: view === key, onSelect: () => onViewChange(key),
  }))} />;
  const Icon = icons[view];
  return <Section headingIcon={<Icon className="size-4" />} title={t(titles[view])} phone="inset" tools={cards ? undefined : selector}>
    {cards && selector ? <div className="border-b border-[var(--borde)] p-3">{selector}</div> : null}
    <div className="[&_tbody_tr]:h-16 [&_tr:not([data-open])_td]:shadow-none! [&_th]:shadow-none! [&_th]:bg-[var(--s2)]!">
      <DataTable columns={columns} rows={loading ? [] : rows} rowKey={usageRowKey} isLoading={loading} isFetching={fetching && !loading} openRowKey={openKey} preferList={narrow}
        emptyTitle={t(view === "person" ? "usage.noPeople" : "usage.empty")} error={error} failure={failure} onRetry={retry}
        mobileRow={(row) => <ListCard title={name(row)} layout="stacked" fields={fields(row)}
          className={`last:border-none [&_dl>div:nth-child(even)]:text-right ${view === "organization" ? "" : "min-[22.5rem]:[&_dl]:grid-cols-3 min-[22.5rem]:[&_dl>div:nth-child(3)]:text-right"}`} />} />
    </div>
    {footer}
    {opened ? <UsageRowDialog row={opened} onClose={() => setOpenKey(null)} /> : null}
  </Section>;
}
