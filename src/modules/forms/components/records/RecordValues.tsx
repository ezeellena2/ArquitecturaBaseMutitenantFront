import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { FormField } from "@/shared/ui/FormField";
import { DateText } from "@/shared/ui/format/DateText";
import { FormatLoading } from "@/shared/ui/format/EmptyValue";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import type { RecordFormItem } from "../../lib/recordForm";
import { formatSealedFieldValues, padCanonicalDecimal } from "../../lib/values";
import { RecordDocuments, RecordPhotos, type RecordFileLocation } from "./RecordFiles";

/**
 * El control de solo lectura de una pregunta, o de un dato sellado de una opción de catálogo (174, 205, 262, 263 y 266):
 * lo respondido adentro, en negro y sin poder tocarlo; el sí o no y elegir son la pieza cerrada (`Picker` en lectura, con
 * varias enteras); el número y la fecha, angostos; el texto largo, entero; y cada dato del catálogo, su campo con el valor
 * en gris, porque sale del catálogo. Una pregunta sin respuesta deja su control vacío.
 */
export function RecordValueField({ item, location }: { readonly item: RecordFormItem; readonly location: RecordFileLocation }) {
  const { t } = useTranslation(["forms", "format"]);
  const format = useFormat();

  if (item.kind === "catalogField") {
    return <ReadOnlyField label={item.label}>{formatSealedFieldValues(item.fields, format)}</ReadOnlyField>;
  }

  const { question, value } = item;
  switch (question.type) {
    case "Photo":
    case "Document": {
      const files = value && "files" in value ? value.files : [];
      return (
        <ReadOnlyField label={item.label}>
          {files.length === 0 ? null : question.type === "Photo"
            ? <RecordPhotos location={location} files={files} />
            : <RecordDocuments location={location} files={files} />}
        </ReadOnlyField>
      );
    }

    case "YesNo":
      return (
        <FormField label={item.label}>
          <Picker readOnly options={[{ value: "true", label: t("format:boolean.true") }, { value: "false", label: t("format:boolean.false") }]}
            value={value != null && "bool" in value ? String(value.bool) : null} />
        </FormField>
      );

    case "Choice":
    case "MultiChoice": {
      const options = value != null && "choices" in value ? value.choices.map((choice) => ({ value: choice.id, label: choice.label })) : [];
      return (
        <FormField label={item.label}>
          {question.type === "MultiChoice"
            ? <Picker readOnly multiple options={options} value={options.map((option) => option.value)} />
            : <Picker readOnly options={options} value={options[0]?.value ?? null} />}
        </FormField>
      );
    }

    case "Number": {
      const number = value != null && "number" in value ? value.number : null;
      return (
        <ReadOnlyField label={item.label} strong narrow>
          {number === null ? null : format.isLoading ? <FormatLoading className="tabular-nums" />
            : <span className="tabular-nums">{format.formatDecimalText(padCanonicalDecimal(number, question.decimals))}</span>}
        </ReadOnlyField>
      );
    }

    case "Date":
      return (
        <ReadOnlyField label={item.label} strong narrow>
          {value != null && "date" in value ? <span className="tabular-nums"><DateText value={value.date} kind="date" /></span> : null}
        </ReadOnlyField>
      );

    case "ShortText":
    case "LongText":
      return (
        <ReadOnlyField label={item.label} strong long={question.type === "LongText"}>
          {value != null && "text" in value ? value.text : null}
        </ReadOnlyField>
      );
  }
}
