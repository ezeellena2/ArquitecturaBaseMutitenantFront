import type { TFunction } from "i18next";
import { User } from "lucide-react";
import type { ReactNode } from "react";
import { countOf } from "@/shared/format/countOf";
import type { StatusTones } from "@/shared/format/statusTones";
import type { FormatState } from "@/shared/format/useFormat";
import { Avatar } from "@/shared/ui/Avatar";
import { CompactIdentity, CompactPhoneRow, ListCard } from "@/shared/ui/app/ListRow";
import type { Column } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { EnumText } from "@/shared/ui/format/EnumText";
import { StatusBadge, StatusMark } from "@/shared/ui/format/StatusBadge";
import type { SortableColumn } from "@/shared/ui/tableSort";
import type { FormPersonDataRow, FormPersonDataValuesRow } from "../../api/types";
import { peopleNameSort } from "../../lib/personData";

/** «Activo» o «De baja»: las palabras de siempre. */
const personDataStatusTones: StatusTones<"Active" | "Inactive"> = { enum: "FormCatalogStatus", tones: { Active: "success", Inactive: "neutral" } };
const statusOf = (item: FormPersonDataRow) => (item.isActive ? "Active" : "Inactive");

/** «Lo usan»: los formularios que lo nombran en un filtro, hasta cinco; sin `forms.read` (`usedBy` nulo), cuántos son. */
function usedByText(item: FormPersonDataRow, t: TFunction, format: FormatState): ReactNode {
  if (item.usedByCount === 0) return <EmptyValue />;
  if (!item.usedBy?.length) return t("forms:personData.usedByCount", countOf(format, item.usedByCount));
  const names = item.usedBy.join(", ");
  const more = item.usedByCount - item.usedBy.length;
  return more > 0 ? t("forms:personData.usedByMore", { names, ...countOf(format, more) }) : names;
}

type OpenDetail = (item: FormPersonDataRow, trigger: HTMLElement) => void;

/** El estado habitual es un punto que el lector nombra; «De baja» se escribe. */
function dataIdentity(item: FormPersonDataRow, format: FormatState, open: OpenDetail): ReactNode {
  return <CompactIdentity id={item.id} title={item.name} onOpen={(trigger) => open(item, trigger)}
    leading={<Avatar initials="" className="bg-[var(--marca-t)] text-[var(--marca-tx)]" icon={<User className="size-4" aria-hidden="true" />} />}
    mark={item.isActive ? <StatusMark tones={personDataStatusTones} value="Active" /> : undefined}
    status={item.isActive
      ? <span className="sr-only">{format.formatEnum(personDataStatusTones.enum, "Active")}</span>
      : <StatusBadge tones={personDataStatusTones} value="Inactive" />} />;
}

/** «Datos» (LC4-V4A-Datos): el dato y su tipo; la clave, el catálogo y quién lo usa quedan en la ficha. */
export function createPersonDataColumns(t: TFunction, format: FormatState, open: OpenDetail, actions: (item: FormPersonDataRow) => ReactNode): Column<FormPersonDataRow>[] {
  return [
    { id: "name", header: t("forms:personData.columns.name"), type: "custom", mobile: "primary", sortable: true, cell: (item) => dataIdentity(item, format, open) },
    { id: "type", header: t("forms:personData.columns.type"), type: "enum", enum: "FormPersonDataType", sortable: true, className: "w-[30%]", value: (item) => item.type },
    { id: "actions", header: t("forms:personData.columns.actions"), type: "actions", cell: actions },
  ];
}

/** Lo que el servidor ordena aunque se lea en la ficha (264), para «Ordenar por». */
export function personDataSortColumns(t: TFunction): SortableColumn[] {
  return [
    { id: "name", header: t("forms:personData.columns.name"), type: "text", sortable: true },
    { id: "key", header: t("forms:personData.columns.key"), type: "custom", sortable: true },
    { id: "type", header: t("forms:personData.columns.type"), type: "enum", sortable: true },
    { id: "catalogName", header: t("forms:personData.columns.catalog"), type: "text", sortable: true },
    { id: "status", header: t("forms:personData.columns.status"), type: "status", sortable: true },
  ];
}

export function personDataPhoneRow(item: FormPersonDataRow, format: FormatState, open: OpenDetail, actions: ReactNode): ReactNode {
  return <CompactPhoneRow identity={dataIdentity(item, format, open)} summary={<EnumText enum="FormPersonDataType" value={item.type} />} trailing={actions} />;
}

/** La ficha breve de un dato: todo lo que la lista ya no muestra. */
export function personDataDetail(item: FormPersonDataRow, t: TFunction, format: FormatState): ReactNode {
  return <DetailGrid layout="summary" items={[
    { key: "name", label: t("forms:personData.columns.name"), value: item.name },
    { key: "key", label: t("forms:personData.columns.key"), value: <span className="font-mono">{item.key}</span> },
    { key: "type", label: t("forms:personData.columns.type"), value: <EnumText enum="FormPersonDataType" value={item.type} /> },
    ...(item.type === "Catalog" ? [{ key: "catalog", label: t("forms:personData.columns.catalog"), value: item.catalogName || <EmptyValue /> }] : []),
    { key: "usedBy", label: t("forms:personData.columns.usedBy"), value: usedByText(item, t, format) },
    { key: "status", label: t("forms:personData.columns.status"), value: <StatusBadge tones={personDataStatusTones} value={statusOf(item)} /> },
  ]} />;
}

/** Lo que tiene una persona en un dato: el texto, o el de su opción en uno de catálogo; «—» si no lo tiene. */
function valueOf(person: FormPersonDataValuesRow, item: FormPersonDataRow): ReactNode {
  const label = person.values[item.id]?.label;
  return label ? label : <EmptyValue />;
}

/**
 * «Personas»: la persona y una columna por dato activo, que ordena por su valor (264). Con muchos datos la tabla se desplaza a
 * lo ancho dentro de su caja, con «Persona» y el ⋮ fijos (286). El ⋮ va solo con `users.manage`.
 */
export function createPeopleColumns(t: TFunction, data: readonly FormPersonDataRow[],
  actions: ((person: FormPersonDataValuesRow) => ReactNode) | null): Column<FormPersonDataValuesRow>[] {
  return [
    { id: peopleNameSort, header: t("forms:personData.columns.person"), type: "text", mobile: "primary", sortable: true, pinned: "left", width: "13rem",
      value: (person) => person.name },
    ...data.map((item): Column<FormPersonDataValuesRow> => ({ id: item.id, header: item.name, type: "custom", sortable: true, minWidth: "8.5rem",
      cell: (person) => valueOf(person, item) })),
    ...(actions ? [{ id: "actions", header: t("forms:personData.columns.actions"), type: "actions" as const, pinned: "right" as const, width: "3.125rem", cell: actions }] : []),
  ];
}

/**
 * M-FRM-Datos-Personas: una tarjeta con cada dato nombrado, nunca los datos juntos con «·» debajo del nombre (263). Con
 * `users.manage`, tocarla abre la ficha de la persona.
 */
export function personPhoneRow(person: FormPersonDataValuesRow, data: readonly FormPersonDataRow[], to: string | undefined): ReactNode {
  return <ListCard key={person.memberId} title={person.name} to={to}
    fields={data.map((item) => ({ label: item.name, value: valueOf(person, item) }))} />;
}
