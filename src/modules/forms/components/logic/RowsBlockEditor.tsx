import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { FormField } from "@/shared/ui/FormField";
import type { FormRowsRange } from "../../api/types";
import { formLimits } from "../../lib/formLimits";

interface Props {
  readonly rows: FormRowsRange;
  readonly editable: boolean;
  readonly inSheet?: boolean;
  readonly appOnly?: boolean;
  readonly error?: string;
  readonly onChange: (rows: FormRowsRange) => void;
}

export function RowsBlockEditor({ rows, editable, inSheet = false, appOnly, error, onChange }: Props) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  return <fieldset className={cn("grid min-w-0 gap-3", inSheet ? "grid-cols-2" :
    "grid-cols-1 rounded-[0.5rem] border border-[var(--borde)] p-3 sm:grid-cols-2")}>
    <legend className={inSheet ? "mb-3 text-[0.8125rem] font-semibold" : "px-1 text-[0.8125rem] font-semibold"}>
      {t("formEditor.rows.items")}
    </legend>
    <FormField label={t("formEditor.rows.minimum")} error={error}>
      <NumberField value={rows.minRows < 0 ? null : rows.minRows} disabled={!editable} digits={0}
        onChange={(value) => onChange({ ...rows, minRows: value ?? -1 })} />
    </FormField>
    <FormField label={t("formEditor.rows.maximum")}
      help={appOnly ? t("formEditor.rows.appHelp") : t("formEditor.rows.channelHelp", { n: format.formatInteger(formLimits.whatsappRows) })}>
      <NumberField value={rows.maxRows < 0 ? null : rows.maxRows} disabled={!editable} digits={0}
        onChange={(value) => onChange({ ...rows, maxRows: value ?? -1 })} />
    </FormField>
  </fieldset>;
}
