import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat, type FormatState } from "@/shared/format/useFormat";
import { Input } from "../input";

/** Las props públicas de DateTimeField y TimeField; DateField suma su mensaje. */
export interface ParsedTextFieldProps {
  value: string | null;
  onChange: (value: string | null) => void;
  onValidityChange?: (isValid: boolean) => void;
  id?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

/** Cómo muestra y lee su texto cada campo, con la cultura y la zona de useFormat, y la clave de su aviso común. */
export interface TextReading {
  display: (format: FormatState, value: string) => string;
  parse: (format: FormatState, input: string) => string | null;
  invalidKey: string;
  /** Un código de color no depende de la cultura ni de la zona horaria. */
  invariant?: boolean;
}

/**
 * Lo común de DateField, DateTimeField y TimeField: lo escrito queda como borrador mientras no se lee, el valor sale
 * leído o null, y el aviso aparece al salir del campo.
 */
export function ParsedTextField({ reading, value, onChange, onValidityChange, id, name, disabled, required, placeholder,
  invalidMessage, className, inputMode = "numeric", "aria-label": label, "aria-invalid": externalInvalid, "aria-describedby": externalDescription }: ParsedTextFieldProps & {
  reading: TextReading;
  className?: string;
  inputMode?: "numeric" | "text";
  "aria-label"?: string;
  /** undefined conserva el mensaje común; null deja la alerta y su descripción a FormField. */
  invalidMessage?: string | null;
}) {
  const format = useFormat();
  const { t } = useTranslation();
  const messageId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [touched, setTouched] = useState(false);
  const message = invalidMessage === undefined ? t(reading.invalidKey) : invalidMessage;
  const waiting = format.isLoading && !reading.invariant;
  const displayed = !waiting && value !== null ? reading.display(format, value) : "";
  const inputValue = draft ?? displayed;

  function change(input: string) {
    setDraft(input);
    try {
      const parsed = reading.parse(format, input);
      inputRef.current?.setCustomValidity("");
      setInvalid(false);
      onValidityChange?.(true);
      onChange(parsed);
    } catch {
      inputRef.current?.setCustomValidity(message ?? t(reading.invalidKey));
      setInvalid(true);
      onValidityChange?.(false);
      onChange(null);
    }
  }

  const showError = invalid && touched;
  // Un solo dueño por error (como MonthField): si el campo de afuera ya lo marca y lo dice, el aviso propio se calla.
  const showMessage = showError && message !== null && !(externalInvalid && externalDescription);
  const description = [externalDescription, showMessage ? messageId : undefined].filter(Boolean).join(" ") || undefined;
  return <>
    <Input ref={inputRef} id={id} name={name} className={className} type="text" inputMode={inputMode} aria-label={label} value={inputValue}
      onBlur={() => { if (invalid) setTouched(true); else setDraft(null); }}
      onChange={(event) => change(event.target.value)} disabled={disabled || waiting}
      required={required} placeholder={placeholder} aria-busy={waiting}
      aria-invalid={externalInvalid || showError} aria-describedby={description} />
    {showMessage ? <p id={messageId} role="alert" className="text-[0.8125rem] text-[var(--peligro)]">{message}</p> : null}
  </>;
}
