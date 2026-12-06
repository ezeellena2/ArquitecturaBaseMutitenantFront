import { validationConstraints } from "@/shared/api/generated/validation";
import { pageSizes } from "@/shared/api/pageSizes";
import type { PersonDataValuesQuery } from "../api/personData";
import type { FormPersonDataRow, FormPersonDataType } from "../api/types";

const create = validationConstraints.CreateFormPersonDataHttpRequest;

/**
 * Los topes de un dato de las personas (E16), los mismos que valida el servidor: salen del contrato, nunca de un número escrito
 * en la pantalla. `active` es cuántos datos activos puede tener una organización (42 y 105), los que trae la ficha de una persona.
 */
export const personDataLimits = {
  name: create.name.maxLength,
  key: create.key.maxLength,
  active: validationConstraints.FormMemberPersonDataResponse.definitions.maxItems,
  /**
   * El largo de un valor de texto en la ficha: el de un texto de un campo (270), que el contrato publica en el valor fijo de
   * un filtro; los valores de una persona van en un diccionario, que no lo lleva.
   */
  value: validationConstraints.FormRecipientFilterHttpInput.value.maxLength,
} as const;

/** Los tipos de un dato, en el orden de la pieza (FRM-Datos-Personas, «Elegir el tipo»). */
export const personDataTypes: readonly FormPersonDataType[] = ["Text", "Catalog"];

/** Los datos activos, que nunca pasan del tope, entran en la página más grande: son las columnas de «Personas». */
export const activePersonDataPageSize = pageSizes[pageSizes.length - 1];

/** La columna «Persona» de la tabla de valores, que también es su orden por defecto. */
export const peopleNameSort = "name";

/**
 * El orden de «Personas» (264): la tabla nombra la columna de un dato por su identidad y la dirección la guarda así; la consulta
 * pide `attribute` con `sortAttributeId`. Un dato que ya no es activo (una dirección vieja) vuelve al orden por la persona, para
 * no pedir un `sortAttributeId` que el servidor rechaza.
 */
export function peopleSort(sort: string | undefined, activeIds: readonly string[]): {
  table: string;
  query: Pick<PersonDataValuesQuery, "sort" | "sortAttributeId">;
} {
  const descending = sort?.startsWith("-") ?? false;
  const field = sort?.replace(/^-/, "");
  if (field && activeIds.includes(field)) return { table: `${descending ? "-" : ""}${field}`, query: { sort: descending ? "-attribute" : "attribute", sortAttributeId: field } };
  const table = descending && field === peopleNameSort ? `-${peopleNameSort}` : peopleNameSort;
  return { table, query: { sort: table } };
}

/**
 * «2 sin Zona» (precisión 8): de cada dato activo de un catálogo, cuántas personas de la tabla sin búsqueda no lo tienen. Los
 * datos de texto no se cuentan, como en el resumen del tablero; uno que tienen todas no se nombra.
 */
export function peopleWithoutData(total: number, data: readonly FormPersonDataRow[]): { id: string; name: string; count: number }[] {
  return data
    .filter((item) => item.isActive && item.type === "Catalog")
    .map((item) => ({ id: item.id, name: item.name, count: Math.max(0, total - item.valueCount) }))
    .filter((item) => item.count > 0);
}

/** Cambiar el tipo, o el catálogo de uno de catálogo, borra los valores guardados del dato: se confirma (spec, «El diálogo»). */
export function removesValues(row: Pick<FormPersonDataRow, "type" | "catalogId">, type: FormPersonDataType, catalogId: string | null): boolean {
  return type !== row.type || (type === "Catalog" && catalogId !== (row.catalogId ?? null));
}
