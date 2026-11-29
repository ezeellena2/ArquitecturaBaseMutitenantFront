import { ParsedTextField, type ParsedTextFieldProps, type TextReading } from "./ParsedTextField";

interface DateFieldProps extends ParsedTextFieldProps {
  /** undefined conserva el mensaje común; null deja la alerta y su descripción a FormField. */
  invalidMessage?: string | null;
}

const dateReading: TextReading = {
  display: (format, value) => format.formatDate(value),
  parse: (format, input) => format.parseDate(input),
  invalidKey: "fields.invalidDate",
};

/** Fecha civil DateOnly: el día escrito no pasa por la zona horaria. */
export function DateField(props: DateFieldProps) {
  return <ParsedTextField {...props} reading={dateReading} />;
}
