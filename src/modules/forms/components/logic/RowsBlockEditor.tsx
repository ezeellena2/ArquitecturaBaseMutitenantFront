import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { FormField } from "@/shared/ui/FormField";
import type { FormRowsRange } from "../../api/types";
import { formLimits } from "../../lib/formLimits";

interface Props {
  readonly rows: FormRowsRange;
  readonly editable: boolean;
  readonly appOnly?: boolean;
  readonly error?: string;
  readonly onChange: (rows: FormRowsRange) => void;
}

export function RowsBlockEditor({ rows, editable, appOnly, error, onChange }: Props) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  return <fieldset className="grid min-w-0 grid-cols-1 gap-3 rounded-[0.5rem] border border-[var(--borde)] p-3 @xs:grid-cols-2">
    <legend className="px-1 text-[0.8125rem] font-semibold">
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
