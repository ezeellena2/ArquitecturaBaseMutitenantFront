import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { FormField } from "@/shared/ui/FormField";
import { DateText } from "@/shared/ui/format/DateText";
import { FormatLoading } from "@/shared/ui/format/EmptyValue";
import { InfoTip } from "@/shared/ui/InfoTip";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import type { RecordFormItem } from "../../lib/recordForm";
import type { FormRecordVersionQuestionResponse } from "../../api/types";
import { operatorSymbols } from "../../lib/formula";
import { formatRecordValue, formatSealedFieldValues, padCanonicalDecimal } from "../../lib/values";
import { RecordDocuments, RecordPhotos, type RecordFileLocation } from "./RecordFiles";
import { ReadLocation } from "../entry/EntryLocation";

/**
 * El control de solo lectura de una pregunta, o de un dato sellado de una opción de catálogo (174, 205, 262, 263 y 266):
 * lo respondido adentro, en negro y sin poder tocarlo; el sí o no y elegir son la pieza cerrada (`Picker` en lectura, con
 * varias enteras); el número y la fecha, angostos; el texto largo, entero; y cada dato del catálogo, su campo con el valor
 * en gris, porque sale del catálogo. Una pregunta sin respuesta deja su control vacío.
 */
export function RecordValueField({ item, location, definition }: {
  readonly item: Exclude<RecordFormItem, { kind: "rows" }>;
  readonly location: RecordFileLocation;
  readonly definition: readonly FormRecordVersionQuestionResponse[];
}) {
  const { t } = useTranslation(["forms", "format"]);
  const format = useFormat();

  if (item.kind === "catalogField") {
    return <ReadOnlyField label={item.label}>{formatSealedFieldValues(item.fields, format)}</ReadOnlyField>;
  }

  const { question, value } = item;
  switch (question.type) {
    case "Calculation":
      return (
        <ReadOnlyField label={item.label} narrow info={<RecordCalculationHelp question={question} definition={definition} />}>
          {formatRecordValue(value, { type: "Calculation", decimals: question.calculation?.decimals ?? question.decimals }, format, t)}
        </ReadOnlyField>
      );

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

    case "Location":
      return <ReadLocation label={item.label} point={value?.kind === "location" ? value : undefined} />;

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
    case "Email":
    case "LongText":
      return (
        <ReadOnlyField label={item.label} strong long={question.type === "LongText"}>
          {value != null && "text" in value ? value.text : null}
        </ReadOnlyField>
      );
  }
}

/** La fórmula de la versión guardada, expresada con los nombres sellados de sus datos. */
export function RecordCalculationHelp({ question, definition }: {
  question: FormRecordVersionQuestionResponse;
  definition: readonly FormRecordVersionQuestionResponse[];
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  if (!question.calculation?.tokens.length) return null;
  const missing = t("forms:formEditor.calculation.missingDatum");
  const tokens = question.calculation.tokens.map((token) => {
    if (token.kind === "op") return operatorSymbols[token.op];
    if (token.kind === "open") return "(";
    if (token.kind === "close") return ")";
    if (token.kind === "number") return format.formatDecimalText(token.value);
    const source = definition.find((item) => item.fieldId === token.fieldId);
    if (!source) return missing;
    if (token.kind === "catalogField") {
      const field = source.catalogFields?.find((candidate) => candidate.id === token.catalogFieldId);
      return `${source.label} · ${field?.name ?? missing}`;
    }
    if (token.kind === "rowSum") {
      const block = definition.find((item) => item.fieldId === source.rowsOf);
      return t("forms:formEditor.calculation.sumOf", { block: block?.label ?? missing, question: source.label });
    }
    return source.label;
  });
  return <InfoTip text={tokens.join(" ")} title={t("forms:formEditor.calculation.formula")} />;
}
