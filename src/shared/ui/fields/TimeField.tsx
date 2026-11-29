import { ParsedTextField, type ParsedTextFieldProps, type TextReading } from "./ParsedTextField";

const timeReading: TextReading = {
  display: (format, value) => format.formatTime(value),
  parse: (format, input) => format.parseTime(input),
  invalidKey: "fields.invalidTime",
};

/** TimeOnly representa una hora civil y no se convierte a UTC. */
export function TimeField(props: ParsedTextFieldProps) {
  return <ParsedTextField {...props} reading={timeReading} />;
}
