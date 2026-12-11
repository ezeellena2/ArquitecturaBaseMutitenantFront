import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import type { FormRecordRowItem, FormRecordVersionQuestionResponse } from "../../api/types";
import { recordRowColumns } from "../../lib/recordForm";
import { formatRecordValue } from "../../lib/values";
import { RecordCalculationHelp } from "./RecordValues";

interface ReadRows {
  readonly mode?: "read";
  readonly label: string;
  readonly rows: readonly FormRecordRowItem[];
  readonly questions: readonly FormRecordVersionQuestionResponse[];
  readonly definition: readonly FormRecordVersionQuestionResponse[];
}

export interface EntryRowColumn {
  readonly key: string;
  readonly label: string;
  readonly numeric: boolean;
  readonly calculated: boolean;
}

export interface EntryRowView {
  readonly id: string;
  readonly position: number;
  readonly cells: readonly ReactNode[];
  readonly actions?: ReactNode;
  readonly errors?: ReactNode;
}

interface DraftRows {
  readonly mode: "entry";
  readonly readOnly?: boolean;
  readonly label: string;
  readonly columns: readonly EntryRowColumn[];
  readonly rows: readonly EntryRowView[];
}

export type RecordRowsViewProps = ReadRows | DraftRows;
type RowColumn = EntryRowColumn & { readonly help?: ReactNode };

export function useRecordRowsView(props: RecordRowsViewProps): { columns: readonly RowColumn[]; rows: readonly EntryRowView[] } {
  const { t } = useTranslation("forms");
  const format = useFormat();
  if (props.mode === "entry") return props;
  const columns = recordRowColumns(props.questions);
  return {
    columns: columns.map((column) => ({
      key: column.key,
      label: column.label,
      numeric: !column.catalogField && (column.type === "Calculation" || column.type === "Number"),
      calculated: column.type === "Calculation",
      help: column.type === "Calculation" && !column.catalogField
        ? <RecordCalculationHelp question={column.question} definition={props.definition} /> : undefined,
    })),
    rows: props.rows.map((row) => ({
      id: String(row.position),
      position: row.position,
      cells: columns.map((column) => formatRecordValue(row.values[column.question.fieldId] ?? null, column, format, t)),
    })),
  };
}
