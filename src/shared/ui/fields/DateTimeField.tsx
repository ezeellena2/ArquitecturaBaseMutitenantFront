import { ParsedTextField, type ParsedTextFieldProps, type TextReading } from "./ParsedTextField";

const dateTimeReading: TextReading = {
  display: (format, value) => format.formatDateTime(value),
  parse: (format, input) => format.parseDateTime(input),
  invalidKey: "fields.invalidDateTime",
};

/** El reloj escrito corresponde a la zona efectiva; el valor emitido es UTC. */
export function DateTimeField(props: ParsedTextFieldProps & { inputMode?: "text" | "numeric" }) {
  return <ParsedTextField {...props} reading={dateTimeReading} />;
}
