import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { editableValue, readValue } from "../../lib/catalogValues";

interface Props {
  readonly label: string;
  readonly value: string | null;
  readonly decimals: number;
  readonly disabled?: boolean;
  readonly onChange: (value: string | null) => void;
}

/** Los decimales de la lógica viajan como texto canónico, sin pasar por Number. */
export function LogicNumberInput({ label, value, decimals, disabled, onChange }: Props) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const [written, setWritten] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();

  const change = (text: string) => {
    setWritten(text);
    if (!text.trim()) {
      setError(undefined);
      onChange(null);
      return;
    }
    const result = readValue(text, "DecimalNumber", format, t);
    const tooMany = (result.canonical?.split(".")[1]?.length ?? 0) > decimals;
    setError(tooMany ? t("forms:formEditor.logic.decimals", { count: decimals, n: format.formatInteger(decimals) }) : result.error);
    onChange(tooMany ? null : result.canonical);
  };

  return <FormField label={label} error={error}>
    <Input
      value={written ?? editableValue(value, "DecimalNumber", format)}
      inputMode="decimal"
      disabled={disabled || format.isLoading}
      onBlur={() => { if (!error) setWritten(null); }}
      onChange={(event) => change(event.target.value)}
    />
  </FormField>;
}
