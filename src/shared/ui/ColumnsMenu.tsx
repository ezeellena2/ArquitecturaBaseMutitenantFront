import { useTranslation } from "react-i18next";
import { isColumnVisible, type ColumnChoice } from "@/shared/hooks/useHiddenColumns";
import { Picker } from "./Picker";

export type { ColumnChoice } from "@/shared/hooks/useHiddenColumns";

/**
 * «Columnas» (FRM-Catalogo-13 y FRM-Respuestas, estado «Columnas»): el botón de la barra de una tabla que abre la pieza
 * múltiple (`Picker`, 262) con una casilla por columna que se puede ocultar o prender; marcar no cierra. En el teléfono la
 * lista ocupa la pantalla y se aplica con «Listo (N)». Las columnas fijas que no se ocultan (`N°`) no van acá: siempre se
 * ven. Lo guardado (`hidden`) contiene solo lo que difiere de `defaultVisible` (`true` por omisión), así la URL lleva
 * únicamente las diferencias contra el defecto de cada columna.
 */
export function ColumnsMenu({ columns, hidden, onHiddenChange, className }: {
  columns: readonly ColumnChoice[];
  /** Ids cuya visibilidad difiere de `defaultVisible` (cuando todas son `true`, coincide con las ocultas). */
  hidden: readonly string[];
  onHiddenChange: (hidden: string[]) => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const visible = columns.filter((column) => isColumnVisible(column, hidden)).map((column) => column.id);
  return <Picker multiple trigger="button" label={t("columnsMenu.title")} triggerLabel={t("columnsMenu.title")} className={className}
    options={columns.map((column) => ({ value: column.id, label: column.label }))}
    value={visible}
    onChange={(next) => onHiddenChange([
      // Las diferencias que no son de esta lista (una columna que ya no está) se conservan: el enlace no cambia solo.
      ...hidden.filter((id) => !columns.some((column) => column.id === id)),
      ...columns
        .filter((column) => next.includes(column.id) !== (column.defaultVisible ?? true))
        .map((column) => column.id),
    ])} />;
}
