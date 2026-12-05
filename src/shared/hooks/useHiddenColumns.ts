import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";
import { useQueryUpdate } from "./useQueryUpdate";

export interface ColumnChoice {
  readonly id: string;
  readonly label: string;
  /** Si nace visible sin tocar «Columnas» (por defecto `true`; una columna retirada nace en `false`). */
  readonly defaultVisible?: boolean;
}

/** Si una columna se ve dada la lista de diferencias (`diff`) respecto de su `defaultVisible` (`true` por omisión). */
export function isColumnVisible(column: Pick<ColumnChoice, "id" | "defaultVisible">, diff: readonly string[]): boolean {
  const byDefault = column.defaultVisible ?? true;
  return byDefault ? !diff.includes(column.id) : diff.includes(column.id);
}

/// Las columnas cuya visibilidad en «Columnas» (`ColumnsMenu`) difiere del defecto, en la URL: el enlace que se comparte y el
/// botón atrás las conservan. Cuando todas nacen visibles, coincide con las ocultas; sin diferencias, el parámetro no va.
export function useHiddenColumns(param = "hiddenColumns") {
  const [params] = useSearchParams();
  const update = useQueryUpdate();
  const raw = params.get(param) ?? "";
  const hidden = useMemo(() => raw.split(",").filter(Boolean), [raw]);
  const setHidden = useCallback((next: readonly string[]) => update({ [param]: next.join(",") }), [update, param]);
  return { hidden, setHidden } as const;
}
