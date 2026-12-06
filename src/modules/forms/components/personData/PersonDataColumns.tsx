import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { countOf } from "@/shared/format/countOf";
import type { StatusTones } from "@/shared/format/statusTones";
import type { FormatState } from "@/shared/format/useFormat";
import { ListCard } from "@/shared/ui/app/ListRow";
import type { Column } from "@/shared/ui/DataTable";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { EnumText } from "@/shared/ui/format/EnumText";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import type { FormPersonDataRow, FormPersonDataValuesRow } from "../../api/types";
import { peopleNameSort } from "../../lib/personData";

/** «Activo» o «De baja», con su punto, en su columna y nunca debajo del nombre (206): las palabras de siempre. */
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

/**
 * «Datos» (FRM-Datos-Personas): cada dato en su columna, el tipo y el catálogo separados, nunca «De un catálogo · Zonas» (263).
 * Ordenan todas en el servidor salvo «Lo usan», que tiene varios valores (264); el ⋮ de la fila en lugar del ✎ (261).
 */
export function createPersonDataColumns(t: TFunction, format: FormatState, actions: (item: FormPersonDataRow) => ReactNode): Column<FormPersonDataRow>[] {
  return [
    { id: "name", header: t("forms:personData.columns.name"), type: "text", mobile: "primary", sortable: true, value: (item) => item.name },
    { id: "key", header: t("forms:personData.columns.key"), type: "custom", sortable: true, cell: (item) => <span className="font-mono">{item.key}</span> },
    { id: "type", header: t("forms:personData.columns.type"), type: "enum", enum: "FormPersonDataType", sortable: true, value: (item) => item.type },
    { id: "catalogName", header: t("forms:personData.columns.catalog"), type: "text", sortable: true, value: (item) => (item.type === "Catalog" ? item.catalogName : null) },
    { id: "usedBy", header: t("forms:personData.columns.usedBy"), type: "custom", cell: (item) => usedByText(item, t, format) },
    { id: "status", header: t("forms:personData.columns.status"), type: "status", tones: personDataStatusTones, sortable: true, value: statusOf },
    { id: "actions", header: t("forms:personData.columns.actions"), type: "actions", cell: actions },
  ];
}

/** M-FRM-Datos-Personas: en el teléfono, cada dato es una tarjeta con su clave, su tipo, su catálogo y su estado nombrados (263). */
export function personDataPhoneRow(item: FormPersonDataRow, t: TFunction, actions: ReactNode): ReactNode {
  return <ListCard key={item.id} title={item.name} trailing={actions} fields={[
    { label: t("forms:personData.columns.key"), value: <span className="font-mono">{item.key}</span> },
    { label: t("forms:personData.columns.type"), value: <EnumText enum="FormPersonDataType" value={item.type} /> },
    { label: t("forms:personData.columns.catalog"), value: item.type === "Catalog" && item.catalogName ? item.catalogName : <EmptyValue /> },
    { label: t("forms:personData.columns.status"), value: <StatusBadge tones={personDataStatusTones} value={statusOf(item)} /> },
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
